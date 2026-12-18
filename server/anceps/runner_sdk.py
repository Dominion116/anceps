"""run_role: the one place that talks to OpenMinion. Tests replace only this function."""

from __future__ import annotations

import os
import threading
import time
import uuid
from dataclasses import dataclass, field
from typing import Any, Callable

import httpx

from . import tools as tl
from .config import AGENTS, config_path, om_root
from .guards import redact

HOST = "anthropic.com"


class _Recorder:
    """Notes what each request to Anthropic cost and which model answered. Never headers, so never the key."""

    def __init__(self) -> None:
        self.calls: list[dict[str, Any]] = []
        self._lock = threading.Lock()
        self.installed = False

    def mark(self) -> int:
        with self._lock:
            return len(self.calls)

    def since(self, mark: int) -> list[dict[str, Any]]:
        with self._lock:
            return list(self.calls[mark:])

    def note(self, response: httpx.Response, seconds: float) -> None:
        entry: dict[str, Any] = {"status": response.status_code, "seconds": round(seconds, 2)}
        try:
            body = response.json()
            entry["model"] = body.get("model")
            usage = body.get("usage") or {}
            entry["input_tokens"] = int(usage.get("input_tokens") or 0)
            entry["output_tokens"] = int(usage.get("output_tokens") or 0)
            if response.status_code >= 400:
                entry["error"] = redact(str(body.get("error", body)))[:200]
        except (ValueError, httpx.ResponseNotRead, AttributeError):
            pass
        with self._lock:
            self.calls.append(entry)


RECORDER = _Recorder()


def _install_watch() -> None:
    if RECORDER.installed:
        return
    send_sync, send_async = httpx.Client.send, httpx.AsyncClient.send

    def watch_sync(self: httpx.Client, request: httpx.Request, **kwargs: Any) -> httpx.Response:
        started = time.monotonic()
        response = send_sync(self, request, **kwargs)
        if HOST in str(request.url):
            response.read()
            RECORDER.note(response, time.monotonic() - started)
        return response

    async def watch_async(self: httpx.AsyncClient, request: httpx.Request, **kwargs: Any) -> httpx.Response:
        started = time.monotonic()
        response = await send_async(self, request, **kwargs)
        if HOST in str(request.url):
            await response.aread()
            RECORDER.note(response, time.monotonic() - started)
        return response

    httpx.Client.send = watch_sync  # type: ignore[method-assign]
    httpx.AsyncClient.send = watch_async  # type: ignore[method-assign]
    RECORDER.installed = True


def configure() -> None:
    os.environ.setdefault("OPENMINION_HOME", str(om_root() / "home"))
    _install_watch()


@dataclass
class RoleResult:
    ok: bool
    value: Any = None
    error: str | None = None
    models: list[str] = field(default_factory=list)  # as reported by the provider
    requests: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    seconds: float = 0.0
    attempts: int = 0
    decision: tuple[bool, str | None] | None = None


Approval = Callable[[dict[str, str]], tuple[bool, str | None]]
OnWait = Callable[[str, float], None]


def _callback(kind: str, sink: tl.Sink, context: dict[str, Any], approval: Approval | None):
    def decide(tool_name: str, args: dict[str, Any], approval_id: str) -> bool:
        if kind != "edit":
            return True  # our own tools only read or hand in work
        if tool_name != "propose_edit":
            return False
        before, after = str(args.get("before") or ""), str(args.get("after") or "")
        problem = tl.check_edit(context["spec"], before, after)
        if problem:
            sink.problems.append(problem)
            return False
        proposal = {"before": before.strip(), "after": after.strip()}
        try:
            approved, note = approval(proposal) if approval else (False, "Nobody was there to decide.")
        except Exception as error:  # noqa: BLE001
            sink.problems.append(redact(f"The approval step failed: {error}"))
            return False
        sink.decision = (bool(approved), note)
        sink.value = proposal
        sink.done.set()
        return bool(approved)

    return decide


def run_role(
    role: str,
    agent: str,
    instructions: str,
    message: str,
    kind: str,
    *,
    context: dict[str, Any] | None = None,
    approval: Approval | None = None,
    timeout: float = 180.0,
    limiter: Any = None,
    on_wait: OnWait | None = None,
    attempts: int = 2,
) -> RoleResult:
    """One agent, one job, a new session each time. Success means its tool ran. One retry, in a new session."""
    configure()
    from openminion import Agent  # after configure(), so the request watch is in place

    spec = AGENTS[agent]
    context = context or {}
    result = RoleResult(ok=False)
    started = time.monotonic()
    problems: list[str] = []
    error: str | None = None

    for attempt in range(1, attempts + 1):
        sink = tl.Sink()
        tools, tool_name = tl.build_tools(kind, sink, context)
        text = message if not problems else f"{message}\n\nYour last try was not accepted: {' '.join(problems)}"
        if limiter is not None:
            waited = limiter.acquire(spec.model, 6000, on_wait=(lambda seconds: on_wait("start", seconds)) if on_wait else None)
            if waited and on_wait:
                on_wait("end", 0.0)
        mark = RECORDER.mark()
        error = None
        try:
            with Agent(
                config_path=config_path(),
                agent_id=spec.agent_id,
                instructions=instructions,
                tools=tools,
                forced_tools=[tool_name],
                session_id=f"{role}-{agent}-{uuid.uuid4().hex[:10]}",
            ) as session:
                session.run(
                    text,
                    timeout_seconds=timeout,
                    approval_callback=_callback(kind, sink, context, approval),
                    cancel_event=sink.done,
                )
        except Exception as caught:  # noqa: BLE001 - a turn cancelled after the tool ran is expected
            error = redact(f"{type(caught).__name__}: {caught}")[:300]
        calls = RECORDER.since(mark)
        made = [c for c in calls if c.get("status") == 200]
        result.requests += len(made)
        result.input_tokens += sum(c.get("input_tokens", 0) for c in made)
        result.output_tokens += sum(c.get("output_tokens", 0) for c in made)
        result.models += [c["model"] for c in made if c.get("model") and c["model"] not in result.models]
        result.attempts = attempt
        if limiter is not None:
            limiter.record(spec.model, len(made), sum(c.get("input_tokens", 0) for c in made), sum(c.get("output_tokens", 0) for c in made))
        if sink.value is not None:
            result.ok, result.value, result.decision, error = True, sink.value, sink.decision, None
            break
        problems = sink.problems[-3:]
        if error is None:
            error = "The agent finished without handing in its work."

    result.error = error
    result.seconds = round(time.monotonic() - started, 1)
    return result

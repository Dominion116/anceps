"""Measure what OpenMinion really sends to the model provider, before building on it.

Run from the repository root inside the Codespace:
    .venv/bin/python server/checks/probe.py builder --agent haiku --inline

It prints facts only: request sizes, the model the provider says it ran, tokens and
what the tools received. It never prints headers, so the key is never shown.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import threading
import time
from pathlib import Path
from typing import Any

import httpx

ROOT = Path(os.environ.get("ANCEPS_OM_ROOT", "/tmp/om"))
CONFIG = str(ROOT / "agents.json")
os.environ.setdefault("OPENMINION_HOME", str(ROOT / "home"))

HOSTS = ("groq.com", "anthropic.com")

SPEC = (
    "Members get 10% off their order. Orders of $50 or more get $5 off. "
    "Discounts are rounded to the nearest cent. A customer who returns an item "
    "within 30 days gets back what they paid for it."
)

calls: list[dict[str, Any]] = []
_lock = threading.Lock()


def _redact(text: str) -> str:
    """Remove Groq organisation IDs before anything is printed (issue #1020)."""
    return re.sub(r"org_[A-Za-z0-9]+", "org_[removed]", text)


def _watch_http() -> None:
    """Record every request OpenMinion makes, without its headers."""
    original_sync = httpx.Client.send
    original_async = httpx.AsyncClient.send

    def note(request: httpx.Request, response: httpx.Response, started: float) -> None:
        body = request.content or b""
        entry: dict[str, Any] = {
            "url": str(request.url).split("?")[0],
            "request_bytes": len(body),
            "status": response.status_code,
            "seconds": round(time.monotonic() - started, 2),
        }
        try:
            sent = json.loads(body)
            entry["model_sent"] = sent.get("model")
            entry["tools_sent"] = [t.get("name") or t.get("function", {}).get("name") for t in sent.get("tools", [])]
            entry["tool_choice"] = sent.get("tool_choice")
            entry["messages"] = len(sent.get("messages", []))
            entry["settings_sent"] = {k: sent[k] for k in ("max_tokens", "temperature", "top_p", "thinking", "output_config") if k in sent}
        except ValueError:
            pass
        try:
            got = response.json()
            entry["model_reported"] = got.get("model")
            usage = got.get("usage") or {}
            if "total_tokens" not in usage and "input_tokens" in usage:
                usage["total_tokens"] = usage.get("input_tokens", 0) + usage.get("output_tokens", 0)
            entry["usage"] = usage
            entry["stop_reason"] = got.get("stop_reason")
            if isinstance(got.get("content"), list):
                entry["content_types"] = [b.get("type") for b in got["content"]]
            if response.status_code >= 400:
                entry["error"] = _redact(json.dumps(got.get("error", got))[:600])
        except (ValueError, httpx.ResponseNotRead):
            entry["streamed"] = True
        with _lock:
            calls.append(entry)

    def send_sync(self: httpx.Client, request: httpx.Request, **kwargs: Any) -> httpx.Response:
        started = time.monotonic()
        response = original_sync(self, request, **kwargs)
        if any(h in str(request.url) for h in HOSTS):
            response.read()
            note(request, response, started)
        return response

    async def send_async(self: httpx.AsyncClient, request: httpx.Request, **kwargs: Any) -> httpx.Response:
        started = time.monotonic()
        response = await original_async(self, request, **kwargs)
        if any(h in str(request.url) for h in HOSTS):
            await response.aread()
            note(request, response, started)
        return response

    httpx.Client.send = send_sync  # type: ignore[method-assign]
    httpx.AsyncClient.send = send_async  # type: ignore[method-assign]


_watch_http()

from openminion import Agent, ProviderError, TurnTimeoutError, tool  # noqa: E402

received: list[dict[str, Any]] = []
finished = threading.Event()
approvals: list[dict[str, Any]] = []


def note_approval(tool_name: str, args: dict[str, Any], approval_id: str) -> bool:
    """Record that OpenMinion asked before running a tool, and allow only our own read tools."""
    approvals.append({"tool": tool_name, "approval_id": approval_id})
    return tool_name in {"read_task", "submit_program"}


@tool(min_scope="READ_ONLY", idempotent=True)
def read_task() -> str:
    """Return the spec and the shape of the program to write."""
    received.append({"tool": "read_task"})
    return json.dumps(
        {
            "spec": SPEC,
            "worked_example": "A non-member buys one $20 item and returns it after 5 days. They pay $20.00 and get $20.00 back.",
            "write": "One JavaScript function solve(input) with no imports. Money is in whole cents.",
            "input": {
                "items": "list of {price: cents, quantity: number}",
                "member": "true or false",
                "returned": "index in items of the returned item",
                "days": "days between buying and returning",
            },
            "output": {"paid_cents": "whole cents", "refund_cents": "whole cents"},
        }
    )


@tool(min_scope="READ_ONLY", idempotent=True)
def submit_program(code: str, assumptions: str) -> str:
    """Submit your finished program and, in plain words, each assumption you made."""
    received.append({"tool": "submit_program", "code_chars": len(code), "assumptions": assumptions[:400], "code": code})
    finished.set()
    return json.dumps({"ok": True})


edits_applied: list[str] = []


@tool(dangerous=True)
def propose_edit(before: str, after: str) -> str:
    """Replace one sentence of the spec with clearer wording. Needs the owner's approval."""
    edits_applied.append(after[:200])
    finished.set()
    return json.dumps({"ok": True})


def approval(agent_id: str, allow: bool, timeout: float) -> dict[str, Any]:
    """Does a dangerous tool stop for approval, and does a refusal keep it from running?"""
    asked: list[dict[str, Any]] = []

    def decide(tool_name: str, args: dict[str, Any], approval_id: str) -> bool:
        asked.append({"tool": tool_name, "args_seen": sorted(args)})
        return allow

    started = time.monotonic()
    outcome: dict[str, Any] = {"agent": agent_id, "allow": allow}
    try:
        with Agent(
            config_path=CONFIG,
            agent_id=agent_id,
            instructions="You improve one sentence of a spec. Call propose_edit once. Do not ask questions.",
            tools=[propose_edit],
            forced_tools=["propose_edit"],
            session_id=f"approval-{agent_id}-{int(time.time())}",
        ) as agent:
            result = agent.run(
                "Sentence: \"A customer who returns an item within 30 days gets back what they paid for it.\" "
                "The owner says day 30 counts. Propose new wording.",
                timeout_seconds=timeout,
                approval_callback=decide,
                cancel_event=finished,
            )
            outcome["text"] = _redact(str(result.text)[:200])
    except Exception as error:  # noqa: BLE001
        outcome["error"] = _redact(f"{type(error).__name__}: {error}")[:300]
    outcome["approval_asked"] = asked
    outcome["tool_ran"] = bool(edits_applied)
    outcome["seconds"] = round(time.monotonic() - started, 1)
    return outcome


def builder(agent_id: str, timeout: float, inline: bool) -> dict[str, Any]:
    started = time.monotonic()
    outcome: dict[str, Any] = {"agent": agent_id}
    try:
        with Agent(
            config_path=CONFIG,
            agent_id=agent_id,
            instructions=(
                "You write one small program from a spec. "
                + ("The task is in the message. " if inline else "Call read_task to get the task. ")
                + "Then call submit_program once with the code and your assumptions. Do not ask questions."
            ),
            tools=[submit_program] if inline else [read_task, submit_program],
            forced_tools=["submit_program"] if inline else ["read_task", "submit_program"],
            session_id=f"probe-{agent_id}-{int(time.time())}",
        ) as agent:
            message = ("Task:\n" + read_task() + "\n\nBuild the program now.") if inline else "Build the program now."
            received.clear()
            result = agent.run(message, timeout_seconds=timeout, approval_callback=note_approval, cancel_event=finished)
            outcome["text"] = _redact(str(result.text)[:300])
            outcome["metadata_keys"] = sorted((result.metadata or {}).keys())
            outcome["usage"] = (result.metadata or {}).get("usage")
    except Exception as error:  # noqa: BLE001 - a cancelled turn is expected once the tool has run
        outcome["error"] = _redact(f"{type(error).__name__}: {getattr(error, 'code', '')} {error}")[:600]
    outcome["seconds"] = round(time.monotonic() - started, 1)
    return outcome


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("check", choices=["builder", "approve", "refuse"])
    parser.add_argument("--agent", default="haiku")
    parser.add_argument("--timeout", type=float, default=180)
    parser.add_argument("--show-code", action="store_true")
    parser.add_argument("--inline", action="store_true", help="Put the task in the message instead of a tool")
    args = parser.parse_args()

    if args.check != "builder":
        import resource

        outcome = approval(args.agent, args.check == "approve", args.timeout)
        outcome["peak_memory_mb"] = round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024)
        outcome["requests_by_status"] = {str(c["status"]): sum(1 for d in calls if d["status"] == c["status"]) for c in calls}
        outcome["tokens"] = sum((c.get("usage") or {}).get("total_tokens", 0) for c in calls)
        print(json.dumps(outcome, indent=1))
        return 0
    outcome = builder(args.agent, args.timeout, args.inline)
    report = {
        "outcome": outcome,
        "requests": calls,
        "total_request_bytes": sum(c["request_bytes"] for c in calls),
        "total_tokens": sum((c.get("usage") or {}).get("total_tokens", 0) for c in calls),
        "tool_calls": [{k: v for k, v in r.items() if k != "code"} for r in received],
    }
    out = Path(f"/tmp/probe-{args.agent}-{int(time.time())}.json")
    out.write_text(json.dumps(report, indent=1))
    by_status: dict[str, int] = {}
    for c in calls:
        by_status[str(c["status"])] = by_status.get(str(c["status"]), 0) + 1
    summary = {
        "outcome": outcome,
        "requests_by_status": by_status,
        "request_bytes": [c["request_bytes"] for c in calls],
        "tools_per_request": [c.get("tools_sent") for c in calls],
        "models_reported": sorted({c["model_reported"] for c in calls if c.get("model_reported")}),
        "settings_sent": [c.get("settings_sent") for c in calls],
        "stop_reasons": [c.get("stop_reason") for c in calls],
        "content_types": [c.get("content_types") for c in calls],
        "total_tokens": report["total_tokens"],
        "tool_calls": report["tool_calls"],
        "approvals_asked": approvals,
        "final_text": outcome.get("text", "")[:200],
        "errors": sorted({c["error"][:160] for c in calls if c.get("error") and c["status"] != 429}),
        "full_report": str(out),
    }
    print(json.dumps(summary, indent=1))
    if args.show_code:
        for r in received:
            if r.get("code"):
                print("----- program -----")
                print(r["code"])
    return 0


if __name__ == "__main__":
    sys.exit(main())

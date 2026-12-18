from __future__ import annotations

import re
import time
from dataclasses import dataclass
from typing import Any, Callable

from openminion import Agent, ProviderError, TurnTimeoutError, tool


ORG_ID = re.compile(r"org_[A-Za-z0-9]+")


@dataclass
class RoleResult:
    text: str
    usage: dict[str, Any] | None
    seconds: float


def redact(text: str) -> str:
    return ORG_ID.sub("org_[removed]", text)


def run_role(
    role: str,
    prompt: str,
    tools: list[Callable[..., Any]],
    session_id: str,
    timeout_seconds: float = 180.0,
    approval_callback: Callable[[str, dict[str, Any], str], bool] | None = None,
) -> RoleResult:
    """Run one agent turn through OpenMinion, with one retry on failure."""

    def internal_approval(tool_name: str, args: dict[str, Any], approval_id: str) -> bool:
        if approval_callback is None:
            return True
        return approval_callback(tool_name, args, approval_id)

    last_error: str | None = None
    for attempt in range(2):
        try:
            agent = Agent(
                instructions=role,
                tools=list(tools),
                session_id=session_id,
            )
            result = agent.run(
                prompt,
                timeout_seconds=timeout_seconds,
                approval_callback=internal_approval,
            )
            usage = (result.metadata or {}).get("usage") if result.metadata else None
            return RoleResult(
                text=redact(result.text or ""),
                usage=usage,
                seconds=0.0,
            )
        except TurnTimeoutError as error:
            last_error = f"turn timed out: {error}"
            continue
        except ProviderError as error:
            last_error = f"provider error: {redact(str(error))}"
            continue
        except Exception as error:  # noqa: BLE001
            last_error = f"{type(error).__name__}: {redact(str(error))}"
            continue
    raise RuntimeError(last_error or "role run failed without a usable result")

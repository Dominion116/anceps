from __future__ import annotations

import time
from collections import defaultdict
from dataclasses import dataclass, field


@dataclass
class ModelBudget:
    requests_per_minute: int
    tokens_per_minute: int
    requests_per_day: int
    tokens_per_day: int


# Anthropic plan estimates (replaces the Groq Free plan in PRD section 9).
MODEL_BUDGETS: dict[str, ModelBudget] = {
    "claude-haiku-5-5": ModelBudget(10, 8000, 100, 200000),
    "claude-haiku-4-5": ModelBudget(10, 8000, 100, 200000),
    "claude-sonnet-5-5": ModelBudget(10, 8000, 100, 200000),
}


@dataclass
class _Window:
    requests: int = 0
    tokens: int = 0
    reset: float = 0.0


def _next_day() -> float:
    import datetime

    now = datetime.datetime.now(datetime.timezone.utc)
    tomorrow = (now + datetime.timedelta(days=1)).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    return tomorrow.timestamp()


def _window_day() -> _Window:
    return _Window(reset=_next_day())


@dataclass
class _Usage:
    minute: _Window = field(default_factory=_Window)
    day: _Window = field(default_factory=_window_day)


class Limiter:
    """Tracks usage per model and waits before a provider refuses."""

    def __init__(self, budgets: dict[str, ModelBudget] | None = None) -> None:
        self.budgets = budgets or MODEL_BUDGETS
        self.usage: dict[str, _Usage] = defaultdict(_Usage)

    def _windows(self, model: str) -> tuple[_Window, _Window]:
        now = time.time()
        u = self.usage[model]
        if now >= u.minute.reset:
            u.minute = _Window(reset=now + 60.0)
        if now >= u.day.reset:
            u.day = _window_day()
        return u.minute, u.day

    def can_proceed(self, model: str, tokens: int) -> bool:
        minute, day = self._windows(model)
        budget = self.budgets.get(model)
        if budget is None:
            return True
        return (
            minute.requests + 1 <= budget.requests_per_minute
            and minute.tokens + tokens <= budget.tokens_per_minute
            and day.requests + 1 <= budget.requests_per_day
            and day.tokens + tokens <= budget.tokens_per_day
        )

    def wait_seconds(self, model: str, tokens: int) -> float | None:
        if self.can_proceed(model, tokens):
            return None
        minute, day = self._windows(model)
        waits = [minute.reset - time.time(), day.reset - time.time()]
        return max(0.0, min(w for w in waits if w > 0)) if any(w > 0 for w in waits) else None

    def record(self, model: str, requests: int, tokens: int) -> None:
        minute, day = self._windows(model)
        minute.requests += requests
        minute.tokens += tokens
        day.requests += requests
        day.tokens += tokens

"""Waits before a provider would refuse us, and stops a run that has spent too much."""

from __future__ import annotations

import time
from collections import defaultdict, deque
from dataclasses import dataclass
from typing import Callable


@dataclass(frozen=True)
class Budget:
    requests_per_minute: int
    tokens_per_minute: int


# On 18 December 2026 the account's response headers said, for each of our three models, 5,000,000 input tokens,
# 1,000,000 output tokens and 5,000 to 10,000 requests a minute. We use a tenth of that, so one run never
# crowds out anything else that shares the key.
DEFAULT_BUDGET = Budget(requests_per_minute=500, tokens_per_minute=500_000)

# List prices in dollars per million tokens: (input, output). Checked on 18 December 2026.
PRICES: dict[str, tuple[float, float]] = {
    "claude-haiku-5-5": (0.10, 0.50),
    "claude-haiku-4-5": (1.00, 5.00),
    "claude-sonnet-5-5": (2.00, 10.00),
}


class SpendCapReached(RuntimeError):
    pass


class Limiter:
    def __init__(
        self,
        budgets: dict[str, Budget] | None = None,
        *,
        spend_cap_usd: float | None = None,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self.budgets = budgets or {}
        self.spend_cap_usd = spend_cap_usd
        self._clock = clock
        self._sleep = sleep
        self._window: dict[str, deque[tuple[float, int]]] = defaultdict(deque)
        self.spent_usd = 0.0
        self.requests = 0
        self.tokens = 0

    def _budget(self, model: str) -> Budget:
        return self.budgets.get(model, DEFAULT_BUDGET)

    def _trim(self, model: str, now: float) -> deque[tuple[float, int]]:
        window = self._window[model]
        while window and window[0][0] <= now - 60.0:
            window.popleft()
        return window

    def wait_needed(self, model: str, tokens: int) -> float:
        """Seconds to wait before one more request of about this size would fit in the last minute."""
        budget = self._budget(model)
        now = self._clock()
        window = list(self._trim(model, now))
        tokens = min(tokens, budget.tokens_per_minute)
        for dropped in range(len(window) + 1):
            kept = window[dropped:]
            if len(kept) + 1 <= budget.requests_per_minute and sum(t for _, t in kept) + tokens <= budget.tokens_per_minute:
                return 0.0 if dropped == 0 else max(0.0, window[dropped - 1][0] + 60.0 - now)
        return 60.0

    def acquire(self, model: str, tokens: int, on_wait: Callable[[float], None] | None = None) -> float:
        """Block until a request fits. Returns the seconds waited."""
        if self.spend_cap_usd is not None and self.spent_usd >= self.spend_cap_usd:
            raise SpendCapReached(f"This run has spent its ${self.spend_cap_usd:.2f} limit.")
        waited = 0.0
        while (need := self.wait_needed(model, tokens)) > 0:
            if waited == 0.0 and on_wait is not None:
                on_wait(need)
            self._sleep(need)
            waited += need
        return waited

    def record(self, model: str, requests: int, input_tokens: int, output_tokens: int) -> None:
        self._window[model].append((self._clock(), input_tokens + output_tokens))
        price_in, price_out = PRICES.get(model, (0.0, 0.0))
        self.spent_usd += input_tokens / 1e6 * price_in + output_tokens / 1e6 * price_out
        self.requests += requests
        self.tokens += input_tokens + output_tokens

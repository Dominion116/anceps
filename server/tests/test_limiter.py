from __future__ import annotations

from anceps.limiter import Limiter, ModelBudget


def test_can_proceed_and_wait():
    budgets = {"m": ModelBudget(2, 1000, 10, 10000)}
    lim = Limiter(budgets)
    assert lim.can_proceed("m", 100) is True
    lim.record("m", 1, 100)
    lim.record("m", 1, 100)
    assert lim.can_proceed("m", 100) is False
    wait = lim.wait_seconds("m", 100)
    assert wait is not None and wait > 0


def test_unknown_model_passes():
    lim = Limiter()
    assert lim.can_proceed("no-such-model", 999999) is True
    assert lim.wait_seconds("no-such-model", 999999) is None

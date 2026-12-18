from __future__ import annotations

import json
import sqlite3
import tempfile
from pathlib import Path

from anceps import bridge, guards
from anceps.limiter import Limiter, SpendCapReached, Budget
from anceps.store import Store

import pytest


def test_quotes_must_be_word_for_word():
    spec = "Members get 10% off their order.\nOrders of $50 or more get $5 off."
    assert guards.check_quote(spec, "Members get 10% off their order.")
    assert guards.check_quote(spec, "Members  get 10% off\ntheir order.")  # spacing is not wording
    assert guards.check_quote(spec, "Orders of $50 or more get $5 off.")
    assert not guards.check_quote(spec, "Members get 20% off their order.")
    assert not guards.check_quote(spec, "")
    assert not guards.check_quote(spec, None)


def test_replace_once_changes_only_one_sentence():
    spec = "Members get 10% off. Orders of $50 get $5 off. Members get 10% off."
    assert guards.replace_once(spec, "Orders of $50 get $5 off.", "Orders of $60 get $5 off.") == "Members get 10% off. Orders of $60 get $5 off. Members get 10% off."
    assert guards.replace_once(spec, "Members get 10% off.", "x") is None  # appears twice
    assert guards.replace_once(spec, "Nothing like this.", "x") is None
    assert guards.replace_once(spec, "", "A new sentence.").endswith("A new sentence.")


def test_limits_and_program_problems():
    assert guards.spec_within_limit("word " * 400) and not guards.spec_within_limit("word " * 401)
    assert guards.program_problem("function solve(i){return {}}") is None
    assert "empty" in guards.program_problem("  ")
    assert "solve" in guards.program_problem("const x = 1")
    assert "lines" in guards.program_problem("function solve(){\n" + "x\n" * 90 + "}")
    assert guards.parse_json('```json\n{"a": 1}\n```') == {"a": 1}


def test_secrets_never_reach_the_database_or_the_events(monkeypatch, tmp_path):
    key = "sk-ant-api03-THISISAFAKEKEYFORTESTS123456"
    monkeypatch.setenv("ANTHROPIC_API_KEY", key)
    path = tmp_path / "run.sqlite"
    store = Store(path)
    store.create_run("r1", "token", {"note": f"the key is {key} and org_abc123XYZ and gsk_FAKEFAKEFAKE1234"})
    event = store.event("r1", 5, "run_failed", {"what": f"failed with {key}", "next": "org_Zz9Yy8Xx7"})
    store.save_state("r1", {"again": key})
    store.close()
    raw = sqlite3.connect(path)
    everything = "\n".join(str(row) for table in ("runs", "events") for row in raw.execute(f"SELECT * FROM {table}"))
    for secret in (key, "org_abc123XYZ", "org_Zz9Yy8Xx7", "gsk_FAKEFAKEFAKE1234", "THISISAFAKEKEY"):
        assert secret not in everything
    assert key not in json.dumps(event)


def test_a_run_cannot_be_read_without_its_token():
    store = Store()
    store.create_run("r1", "the-right-token", {"a": 1})
    assert store.check_token("r1", "the-right-token")
    assert not store.check_token("r1", "a-guess")
    assert not store.check_token("nope", "the-right-token")


def test_the_limiter_waits_for_the_minute_and_stops_at_the_spend_cap():
    now = [0.0]
    slept: list[float] = []

    def sleep(seconds: float) -> None:
        slept.append(seconds)
        now[0] += seconds

    limiter = Limiter({"m": Budget(2, 1000)}, spend_cap_usd=1.0, clock=lambda: now[0], sleep=sleep)
    assert limiter.acquire("m", 100) == 0
    limiter.record("m", 1, 80, 20)
    now[0] += 10
    assert limiter.acquire("m", 100) == 0
    limiter.record("m", 1, 80, 20)
    now[0] += 10
    waited = limiter.acquire("m", 100)  # a third request inside one minute has to wait for the first to age out
    assert waited == pytest.approx(40, abs=0.01) and slept == [pytest.approx(40, abs=0.01)]
    seen: list[float] = []
    limiter.record("m", 1, 100, 0)
    now[0] += 1
    limiter.acquire("m", 900, on_wait=seen.append)  # too many tokens: waits, and tells the screen
    assert seen and seen[0] > 0
    limiter.spent_usd = 1.0
    with pytest.raises(SpendCapReached):
        limiter.acquire("m", 1)


def test_the_limiter_prices_each_model():
    limiter = Limiter()
    limiter.record("claude-sonnet-5-5", 1, 1_000_000, 100_000)
    limiter.record("claude-haiku-5-5", 1, 1_000_000, 100_000)
    assert limiter.spent_usd == pytest.approx(2.0 + 1.0 + 0.1 + 0.05)


def test_only_one_shared_run_a_day():
    store = Store()
    assert store.claim_shared_run("2026-12-18", "a") is True
    assert store.claim_shared_run("2026-12-18", "b") is False
    assert store.claim_shared_run("2026-12-19", "c") is True


def test_the_runner_runs_programs_in_the_sandbox():
    from .helpers import CONTRACT

    out = bridge.evaluate(
        contract=CONTRACT,
        programs=[{"id": "X", "code": "function solve(){ while(true){} }"}, {"id": "Y", "code": "function solve(){return {paid_cents:1,refund_cents:2}}"}],
        inputs=[CONTRACT["examples"][0]["input"]],
    )
    assert out["X"][0] == {"ok": False, "error": "timeout"}
    assert out["Y"][0] == {"ok": True, "value": {"paid_cents": 1, "refund_cents": 2}}
    assert bridge.check_contract(CONTRACT) is None
    assert bridge.check_inputs(CONTRACT, [CONTRACT["examples"][0]["input"], {"nope": 1}])[1] is not None

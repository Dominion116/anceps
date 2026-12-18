from __future__ import annotations

import json

import pytest

from anceps.decisions import ScriptedDecisions
from anceps.limiter import Limiter
from anceps.loop import Engine
from anceps.store import Store

from .helpers import CONTRACT, DAY_FIX, EXAMPLE, ORDER_FIX, SPEC, FakeModels


def make(models: FakeModels, decisions: ScriptedDecisions | None = None, store: Store | None = None, contract=CONTRACT, **kw):
    store = store or Store()
    engine, run_id, token = Engine.create(store, SPEC, [EXAMPLE], decisions or ScriptedDecisions(), contract=contract, run_role_fn=models, **kw)
    return engine, store, run_id, token


def kinds(store: Store, run_id: str) -> list[str]:
    return [e["type"] for e in store.events(run_id)]


def test_a_full_two_round_run_with_stand_in_models():
    models = FakeModels()
    engine, store, run_id, _ = make(models)
    state = engine.run()

    assert state["failed"] is None
    assert (state["step"], state["round"]) == ("done", 2)
    ready1 = [p for p in state["programs"] if p["round"] == 1 and p["status"] == "ready"]
    assert [p["builder"] for p in ready1] == ["A", "B", "C", "D"]

    round1 = [s for s in state["splits"] if s["round"] == 1]
    assert {s["quote"] for s in round1 if s["quote"]} >= {"Members get 10% off their order.", SPEC.split(". ")[-1]}
    assert all(s["inputsAffected"] >= 1 for s in round1)

    # Both fixes were approved and applied, and the spec changed only for them.
    assert ORDER_FIX in state["spec"] and DAY_FIX in state["spec"]
    assert state["original_spec"] == SPEC
    approved = [e for e in state["edits"] if e["approved"]]
    assert len(approved) >= 2

    # In round 2 every program agrees, and the fixes held.
    assert [s for s in state["splits"] if s["round"] == 2] == []
    held = {split_id: value for split_id, value in state["checks"].items()}
    assert held and all(value is True for value in held.values())

    types = kinds(store, run_id)
    for needed in ("run_created", "contract_proposed", "contract_confirmed", "builder_started", "program_submitted", "inputs_ready",
                   "execution_finished", "split_found", "choice_made", "edit_proposed", "edit_decided", "split_checked", "usage_reported"):
        assert needed in types
    assert types.index("choice_made") < types.index("edit_proposed") < types.index("edit_decided") < types.index("split_checked")
    assert state["decided_by"] == "script"
    # Every input is listed once, however many rounds used it.
    keys = [json.dumps(i["value"], sort_keys=True) for i in state["inputs"]]
    assert len(keys) == len(set(keys)) == 60


def test_events_match_the_web_format():
    models = FakeModels()
    engine, store, run_id, _ = make(models)
    engine.run()
    numbers = [e["number"] for e in store.events(run_id)]
    assert numbers == list(range(1, len(numbers) + 1))
    ready = next(e for e in store.events(run_id) if e["type"] == "inputs_ready")
    assert set(ready["data"]) == {"round", "fromProber", "fromCode", "carriedOver"}
    assert ready["data"]["fromProber"] == 4 and ready["data"]["fromCode"] == 56 and ready["data"]["carriedOver"] == 0
    second = [e for e in store.events(run_id) if e["type"] == "inputs_ready"][1]
    assert second["data"]["fromCode"] == 0
    # The prober repeated its four inputs, so they count once, as new; the rest carry over.
    assert second["data"]["fromProber"] + second["data"]["carriedOver"] == 60
    split = next(e for e in store.events(run_id) if e["type"] == "split_found")["data"]["split"]
    assert {"id", "round", "kind", "quote", "question", "input", "inputsAffected", "groups"} <= set(split)
    assert {"letter", "builders", "answer", "reading"} == set(split["groups"][0])


def test_each_builder_ran_on_its_assigned_model():
    models = FakeModels()
    engine, store, run_id, _ = make(models)
    engine.run()
    builders = [c for c in models.calls if c["kind"] == "program"]
    assert [(c["role"], c["agent"]) for c in builders[:4]] == [
        ("builder-A", "sonnet"), ("builder-B", "haiku"), ("builder-C", "haiku45"), ("builder-D", "haiku"),
    ]
    started = [e["data"]["model"] for e in store.events(run_id) if e["type"] == "builder_started"][:4]
    assert started == ["Sonnet 5.5", "Haiku 5.5", "Haiku 4.5", "Haiku 5.5"]


def test_a_different_model_answering_stops_the_run():
    engine, store, run_id, _ = make(FakeModels(wrong_model_for="C"))
    state = engine.run()
    assert state["failed"] and "Builder" not in state["failed"]["what"] or "builder-C" in state["failed"]["what"] or "was meant to run on" in state["failed"]["what"]
    assert "meant to run on Haiku 4.5" in state["failed"]["what"]
    assert "run_failed" in kinds(store, run_id)
    assert state["step"] != "done"


def test_builders_never_see_inputs_findings_or_each_other():
    models = FakeModels()
    engine, *_ = make(models)
    engine.run()
    builder_messages = [c["message"] for c in models.calls if c["kind"] == "program"]
    assert len(builder_messages) == 8
    for message in builder_messages:
        assert "function solve" not in message  # no other program
        assert "Which one?" not in message and "Answer A" not in message  # no finding
        assert "assumption of" not in message  # no assumptions of others
        assert '"days":30' not in message.replace(" ", "")  # no test inputs (the example's days is 5)
    # Round 2 builders see only the corrected spec, and are not told what changed.
    for message in builder_messages[4:]:
        assert ORDER_FIX in message and DAY_FIX in message
        for word in ("changed", "corrected", "edit", "split", "round 2"):
            assert word not in message.lower()
    prober_messages = [c["message"] for c in models.calls if c["kind"] == "inputs"]
    assert all("Which one?" not in m for m in prober_messages)


def test_a_rejected_edit_never_changes_the_spec():
    models = FakeModels()
    engine, store, run_id, _ = make(models, ScriptedDecisions(approvals=[False] * 10))
    state = engine.run()
    assert state["spec"] == SPEC
    assert all(not e["approved"] for e in state["edits"])
    assert (state["step"], state["round"]) == ("done", 1)  # nothing changed, so no round 2
    decided = [e["data"] for e in store.events(run_id) if e["type"] == "edit_decided"]
    assert decided and all(d["approved"] is False for d in decided)
    # The editor was told why, and tried once more.
    edit_messages = [c["message"] for c in models.calls if c["kind"] == "edit"]
    assert any("turned down your last wording" in m for m in edit_messages)


def test_fewer_than_three_working_programs_stops_the_run():
    engine, store, run_id, _ = make(FakeModels(broken=("B", "C")))
    state = engine.run()
    assert state["failed"] and "Only 2 of 4 programs worked" in state["failed"]["what"]
    aside = [e["data"] for e in store.events(run_id) if e["type"] == "program_set_aside"]
    assert {a["builder"] for a in aside} == {"B", "C"}
    assert all("worked example" in a["reason"] for a in aside)


def test_a_false_quote_from_the_reader_is_rejected():
    engine, *_ = make(FakeModels(bad_quote=True))
    state = engine.run()
    round1 = [s for s in state["splits"] if s["round"] == 1]
    assert round1 and all(s["quote"] is None and s["explained"] is False for s in round1)
    assert all("99%" not in str(s) for s in round1)


def test_a_run_carries_on_after_it_stops_and_does_not_repeat_work():
    store = Store()
    first = FakeModels(fail_after=2)
    engine, store, run_id, _ = make(first, store=store)
    with pytest.raises(KeyboardInterrupt):
        engine.run()
    saved = store.load_state(run_id)
    assert saved["step"] == "building" and "build:1:A" in saved["done"]

    second = FakeModels()
    resumed = Engine.open(store, run_id, ScriptedDecisions(), run_role_fn=second)
    state = resumed.run()
    assert state["failed"] is None and state["step"] == "done"
    redone = [c["role"] for c in second.calls if c["kind"] == "program" and c["role"] in {"builder-A"}]
    assert redone == ["builder-A"]  # only round 2: round 1's builder A was not run again
    assert len([c for c in first.calls + second.calls if c["role"] == "builder-A"]) == 2
    assert "run_resumed" in kinds(store, run_id)


def test_the_framer_is_used_when_no_contract_is_given():
    models = FakeModels()
    engine, *_ = make(models, contract=None)
    state = engine.run()
    assert models.calls[0]["kind"] == "contract"
    assert state["failed"] is None and state["fields"][0]["name"] == "items"


def test_a_spend_limit_stops_the_run_and_keeps_what_was_done():
    limiter = Limiter(spend_cap_usd=0.0)
    limiter.spent_usd = 0.01
    engine, store, run_id, _ = make(FakeModels(), limiter=limiter)
    state = engine.run()
    assert state["failed"] and "limit" in state["failed"]["what"]
    assert store.load_state(run_id) is not None


def test_a_prober_that_hands_in_nothing_does_not_leave_a_run_with_no_inputs():
    models = FakeModels(prober_fails=True)
    engine, store, run_id, _ = make(models)
    state = engine.run()
    assert state["failed"] is None
    ready = next(e for e in store.events(run_id) if e["type"] == "inputs_ready")["data"]
    assert ready["fromProber"] == 0 and ready["fromCode"] >= 10  # built from the worked example
    finished = next(e for e in store.events(run_id) if e["type"] == "execution_finished")["data"]
    assert finished["inputs"] >= 10 and finished["splits"] >= 1


def test_a_run_with_nothing_to_compare_stops_and_says_so_instead_of_reporting_no_splits():
    without_examples = {k: v for k, v in CONTRACT.items() if k != "examples"}
    engine, store, run_id, _ = make(FakeModels(prober_fails=True), contract=without_examples)
    state = engine.run()
    assert state["failed"] and "Only 0 test inputs" in state["failed"]["what"]
    assert "not reported as agreeing" in state["failed"]["next"]
    assert "execution_finished" not in kinds(store, run_id)
    assert not state["splits"]

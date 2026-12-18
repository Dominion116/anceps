from __future__ import annotations

import json
import sys
import types

import pytest

from anceps import runner_sdk, tools
from anceps.config import AGENTS

from .helpers import CONTRACT, SPEC


def call(tool, **kw):
    """Run a tool as OpenMinion would, and read its answer."""
    return json.loads(tool(**kw))


def test_tools_refuse_bad_work_without_raising_and_without_finishing():
    sink = tools.Sink()
    program, name = tools.build_tools("program", sink, {})
    assert name == "submit_program"
    answer = call(program[0], code="  ", assumptions="")
    assert answer["ok"] is False and not sink.done.is_set()
    answer = call(program[0], code="function solve(i){return {}}", assumptions="- one\n- two")
    assert answer["ok"] is True and sink.done.is_set()
    assert sink.value["assumptions"] == ["one", "two"]
    assert call(program[0], code="something else", assumptions="")["ok"] is True  # a repeat is ignored, not run twice
    assert sink.value["code"].startswith("function solve")


def test_a_false_quote_is_refused_inside_the_tool():
    sink = tools.Sink()
    (finding,), _ = tools.build_tools("finding", sink, {"spec": SPEC, "letters": ["A", "B"]})
    groups = json.dumps([{"letter": "A", "answer": "x", "reading": "y"}, {"letter": "B", "answer": "x2", "reading": "y2"}])
    base = dict(kind="unclear", question="Which?", input_words="An input.", groups_json=groups)
    bad = call(finding, quote="Members get 99% off.", **base)
    assert bad["ok"] is False and "word for word" in bad["error"] and sink.value is None
    assert call(finding, quote="", **base)["ok"] is False  # unclear needs its sentence
    assert call(finding, quote="Members get 10% off their order.", **{**base, "groups_json": json.dumps([{"letter": "A", "answer": "x", "reading": "y"}])})["ok"] is False
    good = call(finding, quote="Members get 10% off their order.", **base)
    assert good["ok"] is True and sink.value["quote"] == "Members get 10% off their order."
    silent = tools.Sink()
    (finding2,), _ = tools.build_tools("finding", silent, {"spec": SPEC, "letters": ["A", "B"]})
    assert call(finding2, **{**base, "kind": "silent", "quote": ""})["ok"] is True and silent.value["quote"] is None


def test_inputs_and_contracts_are_checked_by_the_runner():
    sink = tools.Sink()
    (inputs,), _ = tools.build_tools("inputs", sink, {"contract": CONTRACT})
    good = CONTRACT["examples"][0]["input"]
    answer = call(inputs, inputs_json=json.dumps([{"input": good, "reason": "plain"}, {"input": {"bad": 1}, "reason": "no"}]))
    assert answer == {"ok": True, "accepted": 1, "rejected": 1}
    sink2 = tools.Sink()
    (inputs2,), _ = tools.build_tools("inputs", sink2, {"contract": CONTRACT})
    assert call(inputs2, inputs_json=json.dumps([{"input": {"bad": 1}, "reason": "no"}]))["ok"] is False and sink2.value is None
    sink3 = tools.Sink()
    (contract,), _ = tools.build_tools("contract", sink3, {})
    assert call(contract, contract_json=json.dumps(CONTRACT))["ok"] is True
    fresh = tools.Sink()
    (contract2,), _ = tools.build_tools("contract", fresh, {})
    assert call(contract2, contract_json="not json")["ok"] is False and fresh.value is None


def test_edit_wording_is_checked_before_the_owner_is_asked():
    assert tools.check_edit(SPEC, "Members get 10% off their order.", "Members get 10% off, taken first.") is None
    assert tools.check_edit(SPEC, "", "A new sentence.") is None
    assert "exactly" in tools.check_edit(SPEC, "Not a sentence of the spec.", "x")
    assert "empty" in tools.check_edit(SPEC, "Members get 10% off their order.", " ")
    assert "same" in tools.check_edit(SPEC, "Members get 10% off their order.", "Members get 10% off their order.")


class StubAgent:
    """Stands in for openminion.Agent so we can see exactly how run_role uses it."""

    instances: list["StubAgent"] = []
    script: list = []

    def __init__(self, **kw):
        self.kw = kw
        StubAgent.instances.append(self)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def run(self, message, **kw):
        self.message, self.run_kw = message, kw
        step = StubAgent.script.pop(0) if StubAgent.script else None
        if step:
            step(self)
        return types.SimpleNamespace(text="", metadata={})


@pytest.fixture
def stub(monkeypatch):
    import openminion

    StubAgent.instances, StubAgent.script = [], []
    monkeypatch.setattr(openminion, "Agent", StubAgent)
    monkeypatch.setattr(runner_sdk.RECORDER, "installed", True)  # no real HTTP in these tests
    return StubAgent


def hand_in(code):
    return lambda agent: agent.kw["tools"][0](code=code, assumptions="one")


def test_run_role_uses_a_new_session_and_the_assigned_agent_each_time(stub):
    stub.script = [hand_in("function solve(i){return {}}"), hand_in("function solve(i){return {}}")]
    first = runner_sdk.run_role("builder-A", "sonnet", "ins", "msg", "program")
    second = runner_sdk.run_role("builder-B", "haiku45", "ins", "msg", "program")
    assert first.ok and second.ok
    a, b = stub.instances
    assert a.kw["session_id"] != b.kw["session_id"]
    assert (a.kw["agent_id"], b.kw["agent_id"]) == ("sonnet", "haiku45")
    assert a.kw["forced_tools"] == ["submit_program"] and a.run_kw["cancel_event"].is_set()
    assert AGENTS["sonnet"].model == "claude-sonnet-5-5"


def test_run_role_retries_once_in_a_new_session_and_says_what_was_wrong(stub):
    stub.script = [hand_in("   "), hand_in("function solve(i){return {}}")]
    result = runner_sdk.run_role("builder-A", "haiku", "ins", "msg", "program")
    assert result.ok and result.attempts == 2
    first, second = stub.instances
    assert first.kw["session_id"] != second.kw["session_id"]
    assert "Your last try was not accepted" in second.message and "empty" in second.message


def test_run_role_gives_up_after_one_retry_with_a_plain_error(stub):
    stub.script = [None, None]
    result = runner_sdk.run_role("builder-A", "haiku", "ins", "msg", "program")
    assert not result.ok and result.attempts == 2 and "without handing in its work" in result.error
    assert len(stub.instances) == 2


def test_the_approval_step_asks_before_a_dangerous_tool_and_obeys_a_no(stub):
    asked = []

    def propose(agent):
        callback = agent.run_kw["approval_callback"]
        agent.allowed = callback("propose_edit", {"before": "Members get 10% off their order.", "after": "Members get 10% off, first."}, "id1")

    stub.script = [propose]

    def approval(proposal):
        asked.append(proposal)
        return False, "Not that."

    result = runner_sdk.run_role("editor", "sonnet", "ins", "msg", "edit", context={"spec": SPEC}, approval=approval)
    assert asked and result.ok and result.decision == (False, "Not that.")
    assert stub.instances[0].allowed is False


def test_a_proposal_with_a_bad_before_never_reaches_the_owner(stub):
    stub.script = [lambda agent: agent.run_kw["approval_callback"]("propose_edit", {"before": "Invented sentence.", "after": "x"}, "id"), None]
    asked = []
    result = runner_sdk.run_role("editor", "sonnet", "ins", "msg", "edit", context={"spec": SPEC}, approval=lambda p: asked.append(p) or (True, None))
    assert asked == [] and not result.ok
    assert "copied exactly" in stub.instances[1].message

from __future__ import annotations

from anceps.loop import RunEngine
from anceps.runner_sdk import RoleResult


class FakeRunRole:
    """Deterministic stand-in for the real OpenMinion-backed run_role."""

    def __init__(self, programs: dict[str, str]) -> None:
        self.programs = programs
        self.calls: list[dict[str, object]] = []

    def __call__(self, role, prompt, tools, session_id, **kwargs) -> RoleResult:
        self.calls.append({"role": role, "session_id": session_id})
        if role == "builder":
            builder = session_id.split("-")[-2]
            code = self.programs.get(builder, "")
            return RoleResult(
                text=f"```javascript\n{code}\n```\n- assumption one\n- assumption two",
                usage={"total_tokens": 1000},
                seconds=1.0,
            )
        return RoleResult(text="", usage={"total_tokens": 500}, seconds=1.0)


def test_full_loop_finishes():
    programs = {
        "A": "function solve(input){return {paid_cents:0, refund_cents:0}}",
        "B": "function solve(input){return {paid_cents:0, refund_cents:0}}",
        "C": "function solve(input){return {paid_cents:0, refund_cents:0}}",
        "D": "function solve(input){return {paid_cents:0, refund_cents:0}}",
    }
    fake = FakeRunRole(programs)
    engine = RunEngine("t1", run_role_fn=fake)
    outcome = engine.run()

    assert outcome.step == "done"
    assert outcome.round == 1
    assert len(outcome.programs) == 4
    assert all(p.status == "ready" for p in outcome.programs)
    assert len(outcome.results[1].programs) == 4
    # One call per builder plus one prober call.
    builder_calls = [c for c in fake.calls if c["role"] == "builder"]
    assert len(builder_calls) == 4
    assert any(c["role"] == "prober" for c in fake.calls)


def test_events_recorded():
    fake = FakeRunRole({"A": "function solve(input){return {}}"})
    engine = RunEngine("t2", run_role_fn=fake)
    engine.run()
    types = [e["type"] for e in outcome_events(engine)]
    assert "step_changed" in types
    assert "builder_started" in types
    assert "program_submitted" in types
    assert "inputs_ready" in types
    assert "execution_finished" in types


def outcome_events(engine):
    return engine.outcome.events

from __future__ import annotations

from typing import Any, Callable

from openminion import tool

ROLE_INSTRUCTIONS: dict[str, str] = {
    "framer": (
        "You name the input and output fields of a spec. "
        "You do not settle any unclear rule. Return the fields with types and meanings."
    ),
    "builder": (
        "You write one small JavaScript function solve(input) with no imports from a spec. "
        "Money is in whole cents. Return the program and each assumption you made."
    ),
    "prober": (
        "You write test inputs that probe the edges of the rules in a spec. "
        "Return up to 12 inputs, each with a reason."
    ),
    "reader": (
        "You find the sentence responsible for a split and explain each reading. "
        "Quote the sentence word for word from the spec. "
        "Give the kind (unclear, silent, mistake), the readings, and one question."
    ),
    "editor": (
        "You propose clearer replacement wording for one sentence of a spec. "
        "The change needs approval before it takes effect."
    ),
}


@tool(min_scope="READ_ONLY", idempotent=True)
def read_spec() -> str:
    """Return the current spec text."""
    raise NotImplementedError("read_spec must be supplied by the caller")


@tool(min_scope="READ_ONLY", idempotent=True)
def read_task() -> str:
    """Return the task: spec, worked example, and the shape of the program to write."""
    raise NotImplementedError("read_task must be supplied by the caller")


@tool(min_scope="READ_ONLY", idempotent=True)
def read_split() -> str:
    """Return one split: the input, the different answers, and the question."""
    raise NotImplementedError("read_split must be supplied by the caller")


@tool(min_scope="READ_ONLY", idempotent=True)
def read_choices() -> str:
    """Return the readings chosen for the open splits."""
    raise NotImplementedError("read_choices must be supplied by the caller")


@tool(dangerous=True)
def submit_contract(fields: list[dict[str, str]]) -> str:
    """Confirm the input and output fields of a spec."""
    raise NotImplementedError("submit_contract must be supplied by the caller")


@tool(dangerous=True)
def submit_program(code: str, assumptions: str) -> str:
    """Submit a finished program and the assumptions it made."""
    raise NotImplementedError("submit_program must be supplied by the caller")


@tool(dangerous=True)
def submit_inputs(inputs: list[dict[str, str]]) -> str:
    """Submit test inputs, each with a reason."""
    raise NotImplementedError("submit_inputs must be supplied by the caller")


@tool(dangerous=True)
def submit_finding(quote: str, kind: str, readings: list[str], question: str) -> str:
    """Submit a finding about a split: quote, kind, readings, question."""
    raise NotImplementedError("submit_finding must be supplied by the caller")


@tool(dangerous=True)
def propose_edit(before: str, after: str) -> str:
    """Replace one sentence of the spec with clearer wording. Needs approval."""
    raise NotImplementedError("propose_edit must be supplied by the caller")


def role_tools(role: str) -> list[Callable[..., Any]]:
    """The tools available to each role."""
    if role == "framer":
        return [read_spec, submit_contract]
    if role == "builder":
        return [read_task, submit_program]
    if role == "prober":
        return [read_task, submit_inputs]
    if role == "reader":
        return [read_spec, read_split, submit_finding]
    if role == "editor":
        return [read_spec, read_choices, propose_edit]
    return []

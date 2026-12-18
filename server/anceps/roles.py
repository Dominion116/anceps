"""What each agent is told, and what we ask of it. Builders see the spec and nothing else."""

from __future__ import annotations

import json
from typing import Any, Callable

from .config import BUILDERS, MAX_PROBER_INPUTS, ROLE_AGENT
from .runner_sdk import Approval, RoleResult

RunRole = Callable[..., RoleResult]

FRAMER = (
    "You prepare a spec for testing. You name its input and output fields as a contract. "
    "You do not settle any rule the spec leaves open, and you do not add rules. "
    "Hand in the contract once, with the submit_contract tool."
)

BUILDER = (
    "You write one JavaScript function, solve(input), that does what the spec says. "
    "No imports, no network, no clock and no randomness. "
    "`input` and the returned answer are plain JSON objects with exactly the fields you are given. "
    "Money is in whole cents, so every amount in the answer is a whole number. "
    "Where the spec leaves a rule open, take the reading you think most natural and write down what you assumed, one line each. "
    "You work alone and cannot ask questions. Hand in your program once, with the submit_program tool."
)

PROBER = (
    f"You write test inputs that probe the rules of a spec. Write up to {MAX_PROBER_INPUTS}. "
    "Cover the edges: values just under, exactly on and just over every number in the spec, "
    "and cases where a rule could apply in more than one way. Give each a short reason. "
    "Write inputs only, never the answers. Hand them in once, with the submit_inputs tool."
)

READER = (
    "You explain why programs written from the same spec gave different answers. "
    "You are given one input, the different answers, and what each program said it assumed. "
    "Find the one sentence of the spec that decides the case and quote it word for word. "
    "Choose the kind: `unclear` if the sentence allows both readings; `silent` if no sentence covers the case "
    "(leave the quote empty); `mistake` if the spec is clear and a program simply got it wrong. "
    "For each reading give the answer in plain words with dollar amounts, and how those programs read the spec. "
    "Ask one plain question the owner can answer. Do not take sides. Hand it in once, with the submit_finding tool."
)

EDITOR = (
    "You change one sentence of a spec so that only the chosen reading is possible. "
    "Change as little as you can and keep the spec's voice. "
    "`before` is one sentence copied exactly from the spec. If no sentence covers the case, leave `before` empty "
    "and write the new sentence as `after`. Propose the change once, with the propose_edit tool. "
    "The owner decides whether it is used."
)


def _fields(fields: list[dict[str, str]]) -> str:
    return "\n".join(f"- {f['name']} ({f['side']}, {f['type']}): {f['meaning']}" for f in fields)


def _compact(value: Any) -> str:
    return json.dumps(value, separators=(",", ":"), sort_keys=True)


def _examples(texts: list[str], contract: dict[str, Any] | None) -> str:
    lines = [f"- {text}" for text in texts]
    for example in (contract or {}).get("examples", []):
        lines.append(f"  As JSON: input {_compact(example['input'])} gives {_compact(example['output'])}")
    return "\n".join(lines) or "- none"


def frame(run: RunRole, spec: str, example_texts: list[str]) -> RoleResult:
    message = (
        f"Spec:\n{spec}\n\nWorked examples:\n" + "\n".join(f"- {t}" for t in example_texts) + "\n\n"
        "Hand in a JSON contract with four parts:\n"
        '1. "fields": a list of {"name", "side": "input" or "output", "type", "meaning"} in plain words. '
        "Say in the meaning how positions are counted, and that money is in cents.\n"
        '2. "input": the shape of the input. Each part is one of: {"type":"integer","min":n,"max":n}, {"type":"boolean"}, '
        '{"type":"array","of":<part>,"min_items":n,"max_items":n}, {"type":"object","fields":{name:<part>}}, '
        '{"type":"index","into":"<name of a list next to it>"} for a position in that list. '
        "Choose limits that are sensible but wide.\n"
        '3. "output": an object naming each answer field, each with the value "integer".\n'
        '4. "examples": each worked example as {"input": ..., "output": ...} in that shape.\n'
        "Do not decide anything the spec leaves open."
    )
    return run(role="framer", agent=ROLE_AGENT["framer"], instructions=FRAMER, message=message, kind="contract", context={})


def build(run: RunRole, builder: str, spec: str, fields: list[dict[str, str]], contract: dict[str, Any], example_texts: list[str]) -> RoleResult:
    """A builder gets the corrected spec and the shape of the data. Never other programs, test inputs or findings."""
    message = (
        f"Spec:\n{spec}\n\n"
        f"Fields:\n{_fields(fields)}\n\n"
        f"Input shape (JSON): {_compact(contract['input'])}\n"
        f"The answer is an object with exactly these whole-number fields: {', '.join(contract['output'])}.\n\n"
        f"Worked examples your program must get right:\n{_examples(example_texts, contract)}\n\n"
        "Write solve(input) now."
    )
    return run(
        role=f"builder-{builder}", agent=BUILDERS[builder], instructions=BUILDER, message=message, kind="program", context={}
    )


def probe(run: RunRole, spec: str, fields: list[dict[str, str]], contract: dict[str, Any], example_texts: list[str]) -> RoleResult:
    message = (
        f"Spec:\n{spec}\n\nFields:\n{_fields(fields)}\n\n"
        f"Input shape (JSON): {_compact(contract['input'])}\n\n"
        f"Worked examples:\n{_examples(example_texts, contract)}\n\n"
        'Hand in `inputs_json`: a JSON list of {"input": {...}, "reason": "..."}.'
    )
    return run(
        role="prober", agent=ROLE_AGENT["prober"], instructions=PROBER, message=message, kind="inputs", context={"contract": contract}
    )


def read(run: RunRole, spec: str, split: dict[str, Any], assumptions: dict[str, list[str]]) -> RoleResult:
    """split: {input, field, groups: [{letter, builders, outcome}]}. Amounts are in cents."""
    lines = [f"Spec:\n{spec}\n", f"One input (JSON, amounts in cents): {_compact(split['input'])}\n", "The programs gave different answers:"]
    for group in split["groups"]:
        outcome = group["outcome"]
        said = _compact(outcome["value"]) if outcome["ok"] else f"it failed ({outcome['error']})"
        lines.append(f"\nReading {group['letter']}: programs {', '.join(group['builders'])} answered {said}.")
        for builder in group["builders"]:
            for line in assumptions.get(builder, []):
                lines.append(f"  Program {builder} assumed: {line}")
    letters = [g["letter"] for g in split["groups"]]
    lines.append(
        f"\nHand in `groups_json` with one entry for each of {', '.join(letters)}: "
        '{"letter", "answer", "reading"}. `input_words` describes the input in plain words, for example "A member buys one $60 item."'
    )
    return run(
        role="reader",
        agent=ROLE_AGENT["reader"],
        instructions=READER,
        message="\n".join(lines),
        kind="finding",
        context={"spec": spec, "letters": letters},
    )


def edit(run: RunRole, spec: str, split: dict[str, Any], chosen: str, note: str | None, approval: Approval) -> RoleResult:
    quote = split.get("quote")
    lines = [
        f"Spec:\n{spec}\n",
        f"The question: {split['question']}",
        f"The sentence behind it: {quote}" if quote else "No sentence in the spec covers this case.",
        f"The owner chose this reading: {chosen}",
    ]
    if note:
        lines.append(f"The owner turned down your last wording and said: {note}\nPropose different wording.")
    lines.append("Propose the change now.")
    return run(
        role="editor",
        agent=ROLE_AGENT["editor"],
        instructions=EDITOR,
        message="\n".join(lines),
        kind="edit",
        context={"spec": spec},
        approval=approval,
    )

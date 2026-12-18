# No "from __future__ import annotations" here: OpenMinion reads these type hints to build each tool's schema.
import json
import threading
from typing import Any

from openminion import tool

from . import bridge, guards
from .config import MAX_PROBER_INPUTS

KINDS = ("unclear", "silent", "mistake")


class Sink:
    """Where a tool leaves what the agent handed in. Success means the tool ran, not that the agent said so."""

    def __init__(self) -> None:
        self.value: Any = None
        self.done = threading.Event()
        self.problems: list[str] = []
        self.decision: tuple[bool, str | None] | None = None


def _ok(**more: Any) -> str:
    return json.dumps({"ok": True, **more})


def _refuse(sink: Sink, message: str) -> str:
    """Tools never raise: a raised error makes OpenMinion run the tool a second time."""
    sink.problems.append(message)
    return json.dumps({"ok": False, "error": message})


def check_edit(spec: str, before: str, after: str) -> str | None:
    if not isinstance(after, str) or not after.strip():
        return "The new wording is empty."
    if len(after.split()) > 80:
        return "The new wording is too long. Change one sentence, in at most 80 words."
    if isinstance(before, str) and before.strip():
        if guards.replace_once(spec, before, after) is None:
            return "`before` must be one sentence copied exactly from the spec, and it must appear once."
        if guards.normalize(before) == guards.normalize(after):
            return "The new wording is the same as the old."
    return None


def _program_tool(sink: Sink):
    @tool(min_scope="READ_ONLY", idempotent=True)
    def submit_program(code: str, assumptions: str) -> str:
        """Submit your finished JavaScript program, and in plain words each assumption you made, one per line."""
        try:
            if sink.done.is_set():
                return _ok(note="already received")
            problem = guards.program_problem(code)
            if problem:
                return _refuse(sink, problem)
            lines = [line.strip(" -*\t") for line in str(assumptions).splitlines()]
            sink.value = {"code": code.strip(), "assumptions": [line for line in lines if line][:8]}
            sink.done.set()
            return _ok()
        except Exception:  # noqa: BLE001
            return _refuse(sink, "The program could not be read.")

    return submit_program


def _contract_tool(sink: Sink):
    @tool(min_scope="READ_ONLY", idempotent=True)
    def submit_contract(contract_json: str) -> str:
        """Submit the contract as JSON text: fields, input, output and examples."""
        try:
            if sink.done.is_set():
                return _ok(note="already received")
            contract = guards.parse_json(contract_json)
            if not isinstance(contract, dict):
                return _refuse(sink, "The contract must be a JSON object.")
            fields = contract.get("fields")
            if not isinstance(fields, list) or not fields:
                return _refuse(sink, "`fields` must be a list of name, side, type and meaning.")
            for item in fields:
                if not isinstance(item, dict) or item.get("side") not in ("input", "output"):
                    return _refuse(sink, "Each field needs a name, a side (input or output), a type and a meaning.")
                if not all(isinstance(item.get(key), str) and item[key].strip() for key in ("name", "type", "meaning")):
                    return _refuse(sink, "Each field needs a name, a side (input or output), a type and a meaning.")
            problem = bridge.check_contract(contract)
            if problem:
                return _refuse(sink, problem)
            sink.value = contract
            sink.done.set()
            return _ok()
        except Exception:  # noqa: BLE001
            return _refuse(sink, "The contract could not be read as JSON.")

    return submit_contract


def _inputs_tool(sink: Sink, contract: dict[str, Any]):
    @tool(min_scope="READ_ONLY", idempotent=True)
    def submit_inputs(inputs_json: str) -> str:
        """Submit test inputs as JSON text: a list of objects with `input` and `reason`."""
        try:
            if sink.done.is_set():
                return _ok(note="already received")
            items = guards.parse_json(inputs_json)
            if not isinstance(items, list) or not items:
                return _refuse(sink, "Send a list of objects, each with `input` and `reason`.")
            items = [item for item in items if isinstance(item, dict) and "input" in item][: MAX_PROBER_INPUTS * 2]
            if not items:
                return _refuse(sink, "Each item needs an `input` and a `reason`.")
            problems = bridge.check_inputs(contract, [item["input"] for item in items])
            good = [
                {"input": item["input"], "reason": str(item.get("reason", "")).strip()[:200]}
                for item, problem in zip(items, problems)
                if problem is None
            ][:MAX_PROBER_INPUTS]
            if not good:
                return _refuse(sink, f"None of the inputs fit the shape. First problem: {next(p for p in problems if p)}")
            sink.value = {"inputs": good, "rejected": len(items) - len(good)}
            sink.done.set()
            return _ok(accepted=len(good), rejected=len(items) - len(good))
        except Exception:  # noqa: BLE001
            return _refuse(sink, "The inputs could not be read as JSON.")

    return submit_inputs


def _finding_tool(sink: Sink, spec: str, letters: list[str]):
    @tool(min_scope="READ_ONLY", idempotent=True)
    def submit_finding(kind: str, quote: str, question: str, input_words: str, groups_json: str) -> str:
        """Submit your finding. `quote` is one sentence copied word for word from the spec, or empty if none covers the case. `groups_json` is a JSON list of {letter, answer, reading}."""
        try:
            if sink.done.is_set():
                return _ok(note="already received")
            kind = str(kind).strip().lower()
            if kind not in KINDS:
                return _refuse(sink, "`kind` must be unclear, silent or mistake.")
            quote = str(quote or "").strip()
            if quote and not guards.check_quote(spec, quote):
                return _refuse(sink, "That quote is not in the spec word for word. Copy the sentence exactly, or leave `quote` empty.")
            if kind == "unclear" and not quote:
                return _refuse(sink, "An unclear split needs the sentence that is unclear, quoted word for word.")
            if not str(question).strip() or not str(input_words).strip():
                return _refuse(sink, "`question` and `input_words` cannot be empty.")
            groups = guards.parse_json(groups_json)
            if not isinstance(groups, list):
                return _refuse(sink, "`groups_json` must be a list.")
            seen = [str(g.get("letter", "")).strip().upper() for g in groups if isinstance(g, dict)]
            if sorted(seen) != sorted(letters):
                return _refuse(sink, f"`groups_json` needs exactly one entry for each of these readings: {', '.join(letters)}.")
            clean = []
            for g in groups:
                answer, reading = str(g.get("answer", "")).strip(), str(g.get("reading", "")).strip()
                if not answer or not reading:
                    return _refuse(sink, "Each reading needs an `answer` and a `reading` in plain words.")
                clean.append({"letter": str(g["letter"]).strip().upper(), "answer": answer, "reading": reading})
            clean.sort(key=lambda g: letters.index(g["letter"]))
            sink.value = {
                "kind": kind,
                "quote": quote or None,
                "question": str(question).strip(),
                "input": str(input_words).strip(),
                "groups": clean,
            }
            sink.done.set()
            return _ok()
        except Exception:  # noqa: BLE001
            return _refuse(sink, "The finding could not be read.")

    return submit_finding


def _edit_tool():
    @tool(dangerous=True)
    def propose_edit(before: str, after: str) -> str:
        """Replace one sentence of the spec with clearer wording. `before` is the sentence, copied exactly, or empty to add a new sentence. The owner must approve it."""
        return _ok(note="approved")

    return propose_edit


def build_tools(kind: str, sink: Sink, context: dict[str, Any]) -> tuple[list[Any], str]:
    """The one tool each kind of job gets. Giving every agent a tool avoids OpenMinion's large no-tool request."""
    if kind == "program":
        return [_program_tool(sink)], "submit_program"
    if kind == "contract":
        return [_contract_tool(sink)], "submit_contract"
    if kind == "inputs":
        return [_inputs_tool(sink, context["contract"])], "submit_inputs"
    if kind == "finding":
        return [_finding_tool(sink, context["spec"], context["letters"])], "submit_finding"
    if kind == "edit":
        return [_edit_tool()], "propose_edit"
    raise ValueError(f"unknown kind {kind}")

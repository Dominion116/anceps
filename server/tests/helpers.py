"""Stand-ins for the models. Nothing here calls a model, and none of it is a result."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from anceps.config import AGENTS, ROOT
from anceps.guards import check_quote
from anceps.runner_sdk import RoleResult

CONTRACT = json.loads((ROOT / "specs" / "checkout" / "contract.json").read_text(encoding="utf-8"))
SPEC = (ROOT / "specs" / "checkout" / "spec.txt").read_text(encoding="utf-8").strip()
EXAMPLE = (ROOT / "specs" / "checkout" / "example.txt").read_text(encoding="utf-8").strip()

ORDER_FIX = "Members get 10% off their order, taken off first, before any other discount."
DAY_FIX = "A customer who returns an item up to and including day 30 gets back what they paid for it."


def write_program(percent_first: bool, day30: bool, broken: bool = False) -> str:
    compare = ">=" if broken else ("<=" if day30 else "<")
    percent = "  if (input.member) paid -= Math.round(paid * 0.1)"
    five = "  if (full >= 5000) paid -= 500"
    return "\n".join(
        [
            "function solve(input) {",
            "  const full = input.items.reduce((sum, item) => sum + item.price * item.quantity, 0)",
            "  let paid = full",
            *([percent, five] if percent_first else [five, percent]),
            "  const item = input.items[input.returned]",
            "  const value = item.price",
            f"  const inTime = input.days {compare} 30",
            "  const refund = inTime ? Math.round((value / full) * paid) : 0",
            "  return { paid_cents: paid, refund_cents: refund }",
            "}",
        ]
    )


ROUND_ONE = {"A": (True, True), "B": (True, False), "C": (False, True), "D": (False, False)}

PROBES = [
    {"input": {"items": [{"price": 6000, "quantity": 1}], "member": True, "returned": 0, "days": 5}, "reason": "member over $50"},
    {"input": {"items": [{"price": 2000, "quantity": 1}], "member": False, "returned": 0, "days": 30}, "reason": "day 30"},
    {"input": {"items": [{"price": 2000, "quantity": 1}], "member": False, "returned": 0, "days": 5}, "reason": "plain"},
    {"input": {"items": [{"price": 6000, "quantity": 1}], "member": False, "returned": 0, "days": 5}, "reason": "over $50, not a member"},
]


class FakeModels:
    """Answers every agent job the way a careful model would. Records what each one was sent."""

    def __init__(self, *, wrong_model_for: str | None = None, broken: tuple[str, ...] = (), fail_after: int | None = None, bad_quote: bool = False, prober_fails: bool = False) -> None:
        self.calls: list[dict[str, Any]] = []
        self.wrong_model_for = wrong_model_for
        self.broken = broken
        self.fail_after = fail_after
        self.bad_quote = bad_quote
        self.prober_fails = prober_fails

    def __call__(self, role: str, agent: str, instructions: str, message: str, kind: str, **kw: Any) -> RoleResult:
        if self.fail_after is not None and len(self.calls) >= self.fail_after:
            raise KeyboardInterrupt("the process stopped")
        self.calls.append({"role": role, "agent": agent, "kind": kind, "message": message, "context": kw.get("context")})
        model = AGENTS[agent].model
        if self.wrong_model_for and role.endswith(self.wrong_model_for):
            model = "claude-haiku-4-5-20251001" if agent != "haiku45" else "claude-sonnet-5-5"
        base = dict(models=[model], requests=1, input_tokens=1000, output_tokens=300, seconds=0.1, attempts=1)
        if kind == "contract":
            return RoleResult(ok=True, value=CONTRACT, **base)
        if kind == "program":
            letter = role.split("-")[-1]
            first, day = ROUND_ONE[letter]
            if "before any other discount" in message:
                first = True
            if "up to and including day 30" in message:
                day = True
            return RoleResult(ok=True, value={"code": write_program(first, day, letter in self.broken), "assumptions": [f"assumption of {letter}"]}, **base)
        if kind == "inputs":
            if self.prober_fails:
                return RoleResult(ok=False, error="The agent finished without handing in its work.", **base)
            return RoleResult(ok=True, value={"inputs": PROBES, "rejected": 0}, **base)
        if kind == "finding":
            ctx = kw["context"]
            letters, sentences = ctx["letters"], ctx["spec"].split(". ")
            together = _members(message, "A")
            if together == "A, B":  # the discount order
                quote, texts = sentences[0] + ".", ("ten percent first", "five dollars first")
            elif together == "A, C":  # day 30
                quote, texts = sentences[-1], ("day 30 counts", "day 30 does not count")
            else:  # some mixture: nothing in the spec to quote
                quote, texts = None, ("one reading", "another reading")
            if self.bad_quote:
                quote = "Members get 99% off everything."
            groups = [
                {"letter": letter, "answer": f"Answer {letter}", "reading": texts[0] if "A" in _members(message, letter).split(", ") else texts[1]}
                for letter in letters
            ]
            finding = {"kind": "unclear" if quote else "silent", "quote": quote, "question": "Which one?", "input": "An input.", "groups": groups}
            return RoleResult(ok=True, value=finding, **base)
        if kind == "edit":
            after = ORDER_FIX if "ten percent first" in message else DAY_FIX if "day 30 counts" in message else "Anything else is decided by the shop."
            before = kw["context"]["spec"].split(". ")[0] + "." if after == ORDER_FIX else (kw["context"]["spec"].split(". ")[-1] if after == DAY_FIX else "")
            proposal = {"before": before, "after": after}
            approved, note = kw["approval"](proposal)
            return RoleResult(ok=True, value=proposal, decision=(approved, note), **base)
        raise AssertionError(kind)


def _members(message: str, letter: str) -> str:
    marker = f"Reading {letter}: programs "
    start = message.index(marker) + len(marker)
    return message[start : message.index(" answered", start)]

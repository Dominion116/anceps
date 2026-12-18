"""What a person does during a run. The terminal asks; tests and --auto answer from a script."""

from __future__ import annotations

from typing import Any


class NoAnswer(Exception):
    """Nobody answered in time. The run gives up its place and can be resumed."""


class Stopped(Exception):
    """The run was deleted, so work on it stops without saving anything."""


class Decisions:
    """The questions a run puts to the person. Subclasses answer them."""

    decided_by = "person"

    def confirm_fields(self, fields: list[dict[str, str]], examples: list[Any]) -> bool:
        raise NotImplementedError

    def choose(self, split: dict[str, Any]) -> tuple[str | None, str | None]:
        """Returns (reading letter, None) or (None, own words)."""
        raise NotImplementedError

    def decide_edit(self, edit: dict[str, Any]) -> tuple[bool, str | None]:
        """Returns (approved, note). The note goes back to the editor when rejected."""
        raise NotImplementedError


class ScriptedDecisions(Decisions):
    """Answers from a list. Used by tests and by `--auto`, and the run says so."""

    decided_by = "script"

    def __init__(self, readings: dict[str, str | None] | None = None, approvals: list[bool] | None = None, words: dict[str, str] | None = None) -> None:
        self.readings = readings or {}
        self.words = words or {}
        self.approvals = list(approvals) if approvals is not None else None
        self.asked: list[dict[str, Any]] = []

    def confirm_fields(self, fields: list[dict[str, str]], examples: list[Any]) -> bool:
        return True

    def choose(self, split: dict[str, Any]) -> tuple[str | None, str | None]:
        self.asked.append({"choose": split["id"]})
        if split["id"] in self.words:
            return None, self.words[split["id"]]
        return self.readings.get(split["id"], split["groups"][0]["letter"]), None

    def decide_edit(self, edit: dict[str, Any]) -> tuple[bool, str | None]:
        self.asked.append({"edit": edit["editId"]})
        if self.approvals is None:
            return True, None
        if not self.approvals:
            return False, "Nobody answered."
        approved = self.approvals.pop(0)
        return approved, (None if approved else "Not quite. Try again.")


class TerminalDecisions(Decisions):
    def __init__(self, ask=input, say=print) -> None:
        self._ask, self._say = ask, say

    def confirm_fields(self, fields: list[dict[str, str]], examples: list[Any]) -> bool:
        self._say("\nThe fields the builders will use:")
        for f in fields:
            self._say(f"  {f['name']} ({f['side']}, {f['type']}): {f['meaning']}")
        return self._ask("\nPress Enter to confirm, or type n to stop: ").strip().lower() not in ("n", "no")

    def choose(self, split: dict[str, Any]) -> tuple[str | None, str | None]:
        self._say(f"\n{split['question']}")
        if split.get("quote"):
            self._say(f'  The sentence: "{split["quote"]}"')
        self._say(f"  Input: {split['input']}")
        for group in split["groups"]:
            self._say(f"  {group['letter']}. {group['answer']}. {group['reading']} (programs {', '.join(group['builders'])})")
        letters = [g["letter"] for g in split["groups"]]
        while True:
            answer = self._ask(f"Which reading is right? {'/'.join(letters)}, or w to write your own: ").strip()
            if answer.upper() in letters:
                return answer.upper(), None
            if answer.lower() == "w":
                words = self._ask("In your own words: ").strip()
                if words:
                    return None, words

    def decide_edit(self, edit: dict[str, Any]) -> tuple[bool, str | None]:
        self._say("\nThe editor proposes new wording.")
        self._say(f"  Before: {edit['before'] or '(nothing: a new sentence)'}")
        self._say(f"  After:  {edit['after']}")
        answer = self._ask("Approve? y/n: ").strip().lower()
        if answer in ("y", "yes"):
            return True, None
        note = self._ask("What should change? (optional): ").strip()
        return False, note or None

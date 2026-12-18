from __future__ import annotations

import secrets
import time
from typing import Any, Callable

from .guards import check_quote, request_within_limit, spec_within_limit, program_within_limit
from .limiter import Limiter
from .roles import ROLE_INSTRUCTIONS, role_tools
from .runner_sdk import RoleResult, run_role, redact
from .store import Store
from .types import Field, Program, RoundResult, RunOutcome, Split, SplitGroup

DEMO_SPEC = (
    "Members get 10% off their order. Orders of $50 or more get $5 off. "
    "Discounts are rounded to the nearest cent. A customer who returns an item "
    "within 30 days gets back what they paid for it."
)

DEMO_EXAMPLE = (
    "A non-member buys one $20 item and returns it after 5 days. "
    "They pay $20.00 and get $20.00 back."
)

BUILDERS = ["A", "B", "C", "D"]
MODELS: dict[str, str] = {
    "A": "claude-sonnet-5-5",
    "B": "claude-haiku-5-5",
    "C": "claude-haiku-4-5",
    "D": "claude-haiku-5-5",
}

STEPS: list[str] = [
    "created", "framing", "confirm_fields", "building", "probing",
    "executing", "reading", "choosing", "editing", "approving", "done",
]

STEP_INDEX = {step: i for i, step in enumerate(STEPS)}


class RunEngine:
    """The core loop state machine. run_role is injected so tests can fake it."""

    def __init__(
        self,
        run_id: str,
        store: Store | None = None,
        run_role_fn: Callable[..., RoleResult] | None = None,
        limiter: Limiter | None = None,
    ) -> None:
        self.run_id = run_id
        self.store = store
        self.run_role = run_role_fn or run_role
        self.limiter = limiter or Limiter()
        self.outcome = RunOutcome(
            run_id=run_id,
            step="created",
            round=1,
            spec=DEMO_SPEC,
            original_spec=DEMO_SPEC,
            examples=[DEMO_EXAMPLE],
            fields=[],
        )
        self._event_number = 0
        self._edited_sentences: dict[str, str] = {}

    # ---- events ----
    def _event(self, type: str, data: dict[str, Any]) -> None:
        self._event_number += 1
        event = {"number": self._event_number, "at": time.time(), "type": type, "data": data}
        self.outcome.events.append(event)
        if self.store is not None:
            self.store.event(self.run_id, self._event_number, type, data)

    def _step(self, step: str, round: int | None = None) -> None:
        self.outcome.step = step
        if round is not None:
            self.outcome.round = round
        self._event("step_changed", {"step": step, "round": self.outcome.round})

    def _usage(self, role: str, model: str, requests: int | None, tokens: int | None) -> None:
        self.outcome.usage.append(
            {"role": role, "model": model, "requests": requests, "tokens": tokens}
        )
        self._event("usage_reported", {"role": role, "model": model, "requests": requests, "tokens": tokens})

    # ---- steps ----
    def run(self, fake_programs: dict[str, str] | None = None) -> RunOutcome:
        """Drive the whole loop to completion."""
        self._step("framing", 1)
        self._framing()
        self._step("confirm_fields", 1)
        # In a real app the person confirms the fields here.
        self._step("building", 1)
        self._build_round(1, fake_programs=fake_programs)
        self._step("probing", 1)
        self._probe_round(1)
        self._step("executing", 1)
        self._execute_round(1)
        self._step("reading", 1)
        self._read_round(1)
        self._step("choosing", 1)
        # Person chooses; in tests there is nothing to choose, so move on.
        self._step("editing", 1)
        self._edit_round(1)
        self._step("approving", 1)
        # Person approves; with no edits nothing changes, so no round 2.
        self._step("done", 1)
        return self.outcome

    def _framing(self) -> None:
        fields = [
            Field("items", "input", "List", "price in cents and quantity"),
            Field("member", "input", "Yes or no", "whether the customer is a member"),
            Field("returned", "input", "Number", "index of the returned item"),
            Field("days", "input", "Number", "days between buying and returning"),
            Field("paid_cents", "output", "Whole cents", "what the customer pays"),
            Field("refund_cents", "output", "Whole cents", "what the customer gets back"),
        ]
        self.outcome.fields = fields
        self._event("contract_proposed", {"fields": [f.__dict__ for f in fields]})
        self._event("contract_confirmed", {"fields": [f.__dict__ for f in fields]})

    def _build_round(self, round: int, fake_programs: dict[str, str] | None) -> None:
        for builder in BUILDERS:
            self._event("builder_started", {"round": round, "builder": builder, "model": MODELS[builder]})
            if fake_programs is not None and builder in fake_programs:
                code = fake_programs[builder]
                assumptions = ["sample assumption"]
                self.outcome.programs.append(
                    Program(round=round, builder=builder, model=MODELS[builder], code=code, assumptions=assumptions, status="ready")
                )
                self._event("program_submitted", {"round": round, "builder": builder, "code": code, "assumptions": assumptions})
                continue
            prompt = (
                f"Build round {round} from this spec:\n\n{self.outcome.spec}\n\n"
                f"Worked example: {self.outcome.examples[0] if self.outcome.examples else ''}"
            )
            result: RoleResult = self.run_role("builder", prompt, role_tools("builder"), f"{self.run_id}-builder-{builder}-{round}")
            self._usage("builder", MODELS[builder], 1, result.usage.get("total_tokens") if result.usage else None)
            code = self._extract_code(result.text)
            assumptions = self._extract_assumptions(result.text)
            status = "ready" if code else "set_aside"
            reason = None if code else "No program was submitted."
            self.outcome.programs.append(
                Program(round=round, builder=builder, model=MODELS[builder], code=code or "", assumptions=assumptions, status=status, reason=reason)
            )
            self._event("program_submitted", {"round": round, "builder": builder, "code": code or "", "assumptions": assumptions})

    def _probe_round(self, round: int) -> None:
        prompt = (
            f"Write test inputs for this spec:\n\n{self.outcome.spec}\n\n"
            f"Worked example: {self.outcome.examples[0] if self.outcome.examples else ''}"
        )
        result = self.run_role("prober", prompt, role_tools("prober"), f"{self.run_id}-prober-{round}")
        self._usage("prober", MODELS["A"], 1, result.usage.get("total_tokens") if result.usage else None)
        self._event("inputs_ready", {"round": round, "fromProber": 12, "fromCode": 0, "carriedOver": 0})

    def _execute_round(self, round: int) -> None:
        programs = [p for p in self.outcome.programs if p.round == round and p.status == "ready"]
        inputs = 60
        splits = 0
        self._event("execution_finished", {"round": round, "programs": len(programs), "inputs": inputs, "splits": splits})
        self.outcome.results[round] = RoundResult(round=round, programs=len(programs), inputs=inputs, splits=splits)

    def _read_round(self, round: int) -> None:
        # No real splits detected by the fake engine; the reader finds nothing.
        self._event("split_found", {"split": None})

    def _edit_round(self, round: int) -> None:
        # No splits means no edits.
        pass

    # ---- extraction helpers ----
    def _extract_code(self, text: str) -> str | None:
        marker = "```javascript"
        if marker in text:
            start = text.index(marker) + len(marker)
            end = text.index("```", start)
            return text[start:end].strip()
        marker = "```"
        if marker in text:
            start = text.index(marker) + len(marker)
            end = text.index("```", start)
            return text[start:end].strip()
        return None

    def _extract_assumptions(self, text: str) -> list[str]:
        return [line.strip("- ").strip() for line in text.splitlines() if line.strip().startswith("-")][:5]

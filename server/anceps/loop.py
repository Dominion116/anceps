"""The state machine. Every step is saved, so a run that stops can carry on without repeating work."""

from __future__ import annotations

import json
import secrets
import time
from typing import Any, Callable

from . import bridge, roles
from .config import AGENTS, BUILDERS, MIN_INPUTS, MIN_WORKING_PROGRAMS, SPLITS_PER_ROUND, TOTAL_INPUTS
from .decisions import Decisions, NoAnswer, Stopped
from .guards import check_quote, redact, replace_once
from .limiter import Limiter, SpendCapReached
from .runner_sdk import RoleResult, run_role
from .store import Store

SDK_VERSION = "0.1.27"


class RunFailed(Exception):
    def __init__(self, what: str, next_step: str) -> None:
        super().__init__(what)
        self.what = what
        self.next_step = next_step


def new_state(run_id: str, spec: str, example_texts: list[str]) -> dict[str, Any]:
    return {
        "run_id": run_id,
        "created_at": time.time(),
        "step": "created",
        "round": 1,
        "spec": spec,
        "original_spec": spec,
        "example_texts": example_texts,
        "contract": None,
        "fields": [],
        "done": [],
        "programs": [],
        "inputs": [],
        "analysis": {},
        "splits": [],
        "split_data": {},
        "choices": {},
        "edits": [],
        "checks": {},
        "decided_by": "person",
        "failed": None,
    }


class Engine:
    def __init__(
        self,
        store: Store,
        state: dict[str, Any],
        decisions: Decisions,
        *,
        run_role_fn: Callable[..., RoleResult] = run_role,
        limiter: Limiter | None = None,
        on_event: Callable[[dict[str, Any]], None] | None = None,
        stop_check: Callable[[], bool] | None = None,
    ) -> None:
        self.store = store
        self.state = state
        self.decisions = decisions
        self.run_role = run_role_fn
        self.limiter = limiter or Limiter()
        self.on_event = on_event
        self.stop_check = stop_check
        self.state["decided_by"] = decisions.decided_by

    # ---- creating and opening runs ----
    @classmethod
    def create(cls, store: Store, spec: str, example_texts: list[str], decisions: Decisions, *, contract: dict[str, Any] | None = None, **kw: Any) -> tuple["Engine", str, str]:
        run_id, token = secrets.token_hex(6), secrets.token_urlsafe(24)
        state = new_state(run_id, spec, example_texts)
        if contract is not None:
            state["given_contract"] = contract
        store.create_run(run_id, token, state)
        return cls(store, state, decisions, **kw), run_id, token

    @classmethod
    def open(cls, store: Store, run_id: str, decisions: Decisions, **kw: Any) -> "Engine":
        state = store.load_state(run_id)
        if state is None:
            raise KeyError(run_id)
        return cls(store, state, decisions, **kw)

    # ---- events and saving ----
    def _emit(self, type: str, data: dict[str, Any]) -> None:
        at = int((time.time() - self.state["created_at"]) * 1000)
        event = self.store.event(self.state["run_id"], at, type, data)
        if self.on_event:
            self.on_event(event)

    def _save(self) -> None:
        self.store.save_state(self.state["run_id"], self.state)

    def _step(self, step: str, round: int | None = None) -> None:
        round = round or self.state["round"]
        if (self.state["step"], self.state["round"]) == (step, round) and "step_emitted" in self.state:
            return
        self.state["step"], self.state["round"], self.state["step_emitted"] = step, round, True
        self._emit("step_changed", {"step": step, "round": round})

    def _once(self, key: str, work: Callable[[], None]) -> None:
        if key in self.state["done"]:
            return
        if self.stop_check is not None and self.stop_check():
            raise Stopped()
        work()
        self.state["done"].append(key)
        self._save()

    def _on_wait(self, moment: str, seconds: float) -> None:
        if moment == "start":
            self._emit("wait_started", {"reason": "limit", "seconds": int(seconds), "detail": "The model's rate limit was close, so the run is waiting a moment. Nothing is lost."})
        else:
            self._emit("wait_ended", {})

    # ---- one agent call ----
    def _call_role(self, agent_name: str, label: str, make: Callable[[Callable[..., RoleResult]], RoleResult]) -> RoleResult:
        """Runs a function from roles.py, which calls `run(**kwargs)`. Usage and the model check always happen."""

        if self.stop_check is not None and self.stop_check():
            raise Stopped()

        def run(**kw: Any) -> RoleResult:
            if self.stop_check is not None and self.stop_check():
                raise Stopped()
            return self.run_role(on_wait=self._on_wait, limiter=self.limiter, **kw)

        result = make(run)
        self._account(agent_name, label, result)
        return result

    def _account(self, agent_name: str, label: str, result: RoleResult) -> None:
        spec = AGENTS[agent_name]
        tokens = result.input_tokens + result.output_tokens
        self.store.add_usage(self.state["run_id"], label, spec.label, result.requests, tokens, result.seconds)
        self._emit("usage_reported", {"role": label, "model": spec.label, "requests": result.requests, "tokens": tokens})
        if result.models and not any(m.startswith(spec.model) for m in result.models):
            raise RunFailed(
                f"{label} was meant to run on {spec.label}, but {', '.join(result.models)} answered",
                "Check the agent settings, then start again. A result from the wrong model would not be honest.",
            )
        if result.ok and not result.models:
            raise RunFailed(f"{label}: the provider did not say which model answered", "Check the agent settings, then start again.")
        cap = self.limiter.spend_cap_usd
        if cap is not None and self.limiter.spent_usd >= cap:
            raise SpendCapReached(f"This run has spent its ${cap:.2f} limit.")

    # ---- the whole run ----
    def run(self) -> dict[str, Any]:
        st = self.state
        try:
            if "run_created" not in st["done"]:
                self._emit("run_created", {"spec": st["spec"], "examples": st["example_texts"], "sdkVersion": SDK_VERSION})
                st["done"].append("run_created")
                self._save()
            elif st["step"] != "done":
                self._emit("run_resumed", {})
            st["failed"] = None
            if st["step"] == "done":
                return st
            self._frame()
            self._round(1)
            first = [s for s in st["splits"] if s["round"] == 1 and s["kind"] != "mistake"]
            if not first:
                return self._finish()
            self._choose(first)
            self._edit(first)
            if not any(e["approved"] for e in st["edits"]):
                return self._finish()
            self._round(2)
            return self._finish()
        except Stopped:
            return self.state
        except NoAnswer as silence:
            self._emit("run_paused", {"reason": f"{silence} Everything so far is saved."})
            self._save()
            return self.state
        except RunFailed as failure:
            return self._fail(failure.what, failure.next_step)
        except SpendCapReached as stop:
            return self._fail(str(stop), "Raise the limit with ANCEPS_SPEND_CAP_USD, or stop here. Everything so far is saved.")
        except bridge.RunnerError as error:
            return self._fail(f"The program runner failed: {error}", "Check that Node is installed and `npm install` was run in runner/.")

    def _fail(self, what: str, next_step: str) -> dict[str, Any]:
        what, next_step = redact(what), redact(next_step)
        self.state["failed"] = {"what": what, "next": next_step}
        self._emit("run_failed", {"what": what, "next": next_step})
        self._save()
        return self.state

    def _finish(self) -> dict[str, Any]:
        self._step("done")
        self._save()
        return self.state

    # ---- framing ----
    def _frame(self) -> None:
        st = self.state
        self._step("framing", 1)

        def frame() -> None:
            contract = st.get("given_contract")
            if contract is None:
                result = self._call_role("haiku", "Framer", lambda run: roles.frame(run, st["spec"], st["example_texts"]))
                if not result.ok:
                    raise RunFailed("The framer could not name the fields", "Try again, or give the fields yourself with --contract.")
                contract = result.value
            else:
                problem = bridge.check_contract(contract)
                if problem:
                    raise RunFailed(f"The contract is not usable: {problem}", "Fix the contract file and start again.")
            st["contract"], st["fields"] = contract, contract["fields"]
            self._emit("contract_proposed", {"fields": st["fields"]})

        self._once("frame", frame)
        self._step("confirm_fields", 1)

        def confirm() -> None:
            if not self.decisions.confirm_fields(st["fields"], st["contract"].get("examples", [])):
                raise RunFailed("The fields were not confirmed", "Fix the contract and start again.")
            self._emit("contract_confirmed", {"fields": st["fields"]})

        self._once("confirm", confirm)

    # ---- one round ----
    def _round(self, r: int) -> None:
        st = self.state
        self._step("building", r)
        for builder in BUILDERS:
            self._once(f"build:{r}:{builder}", lambda b=builder: self._build_one(r, b))
        self._step("probing", r)
        self._once(f"probe:{r}", lambda: self._probe(r))
        self._step("executing", r)
        self._once(f"execute:{r}", lambda: self._execute(r))
        self._step("reading", r)
        analysis = st["analysis"][str(r)]
        for index, found in enumerate(analysis["splits"][:SPLITS_PER_ROUND]):
            self._once(f"read:{r}:{index}", lambda i=index, f=found: self._read_one(r, i, f))

    def _programs(self, r: int, status: str | None = None) -> list[dict[str, Any]]:
        return [p for p in self.state["programs"] if p["round"] == r and (status is None or p["status"] == status)]

    def _build_one(self, r: int, builder: str) -> None:
        st = self.state
        agent_name = BUILDERS[builder]
        self._emit("builder_started", {"round": r, "builder": builder, "model": AGENTS[agent_name].label})
        result = self._call_role(
            agent_name, f"Builder {builder}",
            lambda run: roles.build(run, builder, st["spec"], st["fields"], st["contract"], st["example_texts"]),
        )
        program = {"round": r, "builder": builder, "agent": agent_name, "model": AGENTS[agent_name].label}
        if result.ok:
            program |= {"code": result.value["code"], "assumptions": result.value["assumptions"], "status": "ready", "reason": None}
            st["programs"].append(program)
            self._emit("program_submitted", {"round": r, "builder": builder, "code": program["code"], "assumptions": program["assumptions"]})
        else:
            program |= {"code": "", "assumptions": [], "status": "set_aside", "reason": "It did not hand in a program."}
            st["programs"].append(program)
            self._emit("program_set_aside", {"round": r, "builder": builder, "reason": program["reason"]})

    def _probe(self, r: int) -> None:
        st = self.state
        result = self._call_role("haiku", "Prober", lambda run: roles.probe(run, st["spec"], st["fields"], st["contract"], st["example_texts"]))
        probed = result.value["inputs"] if result.ok else []
        carried = [i for i in st["inputs"] if i["round"] < r]
        given = [{"value": i["input"], "source": "prober"} for i in probed] + [{"value": i["value"], "source": "carried"} for i in carried]
        if not probed and not carried:
            # The prober handed in nothing usable. Start from your worked examples, so there is something to vary.
            given += [{"value": e["input"], "source": "code"} for e in st["contract"].get("examples", [])]
        extra = max(0, TOTAL_INPUTS - len(probed)) if r == 1 else 0
        programs = [{"id": p["builder"], "code": p["code"]} for p in self._programs(r, "ready")]
        analysis = bridge.analyze(
            contract=st["contract"], examples=st["contract"].get("examples", []), programs=programs,
            inputs=given, spec=st["spec"], addVariations=extra, seed=r, keepSplits=SPLITS_PER_ROUND,
        )
        st["analysis"][str(r)] = analysis
        st["inputs"] = [
            {"value": i["value"], "source": i["source"], "round": 1 if i["source"] == "carried" else r} for i in analysis["inputs"]
        ]
        by_source = {s: sum(1 for i in analysis["inputs"] if i["source"] == s) for s in ("prober", "code", "carried")}
        self._emit("inputs_ready", {"round": r, "fromProber": by_source["prober"], "fromCode": by_source["code"], "carriedOver": by_source["carried"]})

    def _execute(self, r: int) -> None:
        st = self.state
        analysis = st["analysis"][str(r)]
        if len(analysis["inputs"]) < MIN_INPUTS:
            raise RunFailed(
                f"Only {len(analysis['inputs'])} test inputs could be made, which is too few to compare programs",
                "Start again. Nothing is lost, and the programs are not reported as agreeing.",
            )
        for broken in analysis["broken"]:
            for p in self._programs(r):
                if p["builder"] == broken["id"]:
                    p["status"], p["reason"] = "set_aside", broken["reason"]
            self._emit("program_set_aside", {"round": r, "builder": broken["id"], "reason": broken["reason"]})
        working = analysis["working"]
        self._emit("execution_finished", {"round": r, "programs": len(working), "inputs": len(analysis["inputs"]), "splits": analysis["splitsFound"]})
        if len(working) < MIN_WORKING_PROGRAMS:
            raise RunFailed(
                f"Only {len(working)} of 4 programs worked, and at least {MIN_WORKING_PROGRAMS} are needed for a result",
                "Start again. Nothing is lost.",
            )
        if r == 2:
            self._check_fixes()

    def _check_fixes(self) -> None:
        """After a fix: do the new programs give the owner's chosen answer on the input that caused the split?"""
        st = self.state
        programs = [{"id": p["builder"], "code": p["code"]} for p in self._programs(2, "ready")]
        for edit in st["edits"]:
            if not edit["approved"]:
                continue
            split_id = edit["splitId"]
            choice, data = st["choices"][split_id], st["split_data"][split_id]
            held: bool | None = None
            if choice["reading"] is not None:
                outcomes = bridge.evaluate(contract=st["contract"], programs=programs, inputs=[data["input"]])
                chosen = data["answers"][choice["reading"]]
                field = data["field"]

                def value(outcome: dict[str, Any]) -> str:
                    return json.dumps(outcome["value"][field], sort_keys=True) if outcome["ok"] else f"!{outcome['error']}"

                held = all(value(o[0]) == value(chosen) for o in outcomes.values())
            st["checks"][split_id] = held
            self._emit("split_checked", {"splitId": split_id, "held": held})

    def _read_one(self, r: int, index: int, found: dict[str, Any]) -> None:
        st = self.state
        letters = "ABCDEFGH"
        groups = [
            {"letter": letters[i], "builders": answer["programs"], "outcome": answer["outcome"]} for i, answer in enumerate(found["answers"])
        ]
        assumptions = {p["builder"]: p["assumptions"] for p in self._programs(r)}
        context = {"input": found["input"], "field": found["field"], "groups": groups}
        result = self._call_role("sonnet", "Reader", lambda run: roles.read(run, st["spec"], context, assumptions))
        split_id = f"r{r}-{index + 1}"

        def plain(outcome: dict[str, Any]) -> str:
            return json.dumps(outcome["value"], sort_keys=True) if outcome["ok"] else f"It failed ({outcome['error']})"

        if result.ok and result.value["quote"] and not check_quote(st["spec"], result.value["quote"]):
            result.ok = False  # rule 4: code checks the quote again, whatever the tool did
        if result.ok:
            finding = result.value
            public = {"id": split_id, "round": r, "kind": finding["kind"], "quote": finding["quote"], "question": finding["question"], "input": finding["input"], "inputsAffected": found["affected"], "groups": [{"letter": g["letter"], "builders": group["builders"], "answer": g["answer"], "reading": g["reading"]} for g, group in zip(finding["groups"], groups)], "explained": True}
        else:
            public = {"id": split_id, "round": r, "kind": "silent", "quote": None, "question": "These programs disagree on this input. The reader did not manage to explain why.", "input": json.dumps(found["input"], sort_keys=True), "inputsAffected": found["affected"], "groups": [{"letter": g["letter"], "builders": g["builders"], "answer": plain(g["outcome"]), "reading": "Not explained."} for g in groups], "explained": False}
        st["split_data"][split_id] = {"input": found["input"], "field": found["field"], "answers": {g["letter"]: g["outcome"] for g in groups}}
        st["splits"].append(public)
        self._emit("split_found", {"split": public})

    # ---- choosing and editing (round 1 only) ----
    def _choose(self, splits: list[dict[str, Any]]) -> None:
        st = self.state
        self._step("choosing", 1)
        for split in splits:
            def choose(s: dict[str, Any] = split) -> None:
                letter, words = self.decisions.choose(s)
                st["choices"][s["id"]] = {"reading": letter, "words": words}
                self._emit("choice_made", {"splitId": s["id"], "reading": letter, "words": words})

            self._once(f"choose:{split['id']}", choose)

    def _edit(self, splits: list[dict[str, Any]]) -> None:
        st = self.state
        for split in splits:
            self._once(f"edit:{split['id']}", lambda s=split: self._edit_one(s))

    def _edit_one(self, split: dict[str, Any]) -> None:
        st = self.state
        choice = st["choices"][split["id"]]
        group = next((g for g in split["groups"] if g["letter"] == choice["reading"]), None)
        chosen = group["reading"] if group else (choice["words"] or "")
        note: str | None = None
        for attempt in (1, 2):
            self._step("editing", 1)
            edit_id = f"{split['id']}-{attempt}"
            decided: dict[str, Any] = {}

            def approval(proposal: dict[str, str], edit_id: str = edit_id) -> tuple[bool, str | None]:
                self._emit("edit_proposed", {"editId": edit_id, "splitId": split["id"], "before": proposal["before"], "after": proposal["after"]})
                self._step("approving", 1)
                approved, why = self.decisions.decide_edit({"editId": edit_id, "splitId": split["id"], **proposal})
                self._emit("edit_decided", {"editId": edit_id, "approved": approved, "note": why})
                decided.update(approved=approved, note=why, proposal=proposal)
                return approved, why

            result = self._call_role("sonnet", "Editor", lambda run: roles.edit(run, st["spec"], split, chosen, note, approval))
            if not decided:
                st["edits"].append({"splitId": split["id"], "approved": False, "reason": "The editor did not propose wording."})
                return
            if decided["approved"]:
                changed = replace_once(st["spec"], decided["proposal"]["before"], decided["proposal"]["after"])
                if changed is None:
                    st["edits"].append({"splitId": split["id"], "approved": False, "reason": "The approved wording did not fit the spec."})
                    return
                st["spec"] = changed  # the only place the spec ever changes
                st["edits"].append({"splitId": split["id"], "approved": True, **decided["proposal"]})
                return
            note = decided["note"]
        st["edits"].append({"splitId": split["id"], "approved": False, "reason": "Both wordings were turned down."})

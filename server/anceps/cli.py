"""The command line: run a spec, carry on a run that stopped, export its events, check the set-up."""

from __future__ import annotations

import argparse
import json
import os
import sys
from importlib import metadata
from pathlib import Path
from typing import Any

from . import bridge
from .config import AGENTS, ROOT, config_path
from .decisions import Decisions, ScriptedDecisions, TerminalDecisions
from .guards import contains_secret, redact, spec_within_limit
from .limiter import Limiter
from .loop import Engine
from .store import Store


def describe(event: dict[str, Any]) -> str | None:
    """One plain line for the terminal. Not every event needs one."""
    d, t = event["data"], event["type"]
    if t == "step_changed":
        return f"\n== {d['step']} (round {d['round']})"
    if t == "builder_started":
        return f"  builder {d['builder']} starts on {d['model']}"
    if t == "program_submitted":
        return f"  builder {d['builder']} handed in a program ({len(d['assumptions'])} assumptions)"
    if t == "program_set_aside":
        return f"  builder {d['builder']} set aside: {d['reason']}"
    if t == "inputs_ready":
        return f"  inputs: {d['fromProber']} from the prober, {d['fromCode']} from code, {d['carriedOver']} carried over"
    if t == "execution_finished":
        return f"  ran {d['programs']} programs on {d['inputs']} inputs: {d['splits']} kinds of disagreement"
    if t == "split_found":
        s = d["split"]
        return f"  split ({s['kind']}): {s['question']}"
    if t == "choice_made":
        return f"  you chose {d['reading'] or 'your own words'} for {d['splitId']}"
    if t == "edit_decided":
        return f"  edit {d['editId']}: {'approved' if d['approved'] else 'turned down'}"
    if t == "split_checked":
        held = {True: "held", False: "did NOT hold", None: "could not be checked"}[d["held"]]
        return f"  the fix for {d['splitId']} {held}"
    if t == "usage_reported":
        return f"  {d['role']} on {d['model']}: {d['requests']} requests, {d['tokens']} tokens"
    if t in ("wait_started", "run_failed", "run_resumed", "run_paused"):
        return f"  {t.replace('_', ' ')}: {d.get('detail') or d.get('what') or ''}"
    return None


def _decisions(auto: bool) -> Decisions:
    return ScriptedDecisions() if auto else TerminalDecisions()


def _limiter() -> Limiter:
    cap = os.environ.get("ANCEPS_SPEND_CAP_USD", "5")
    return Limiter(spend_cap_usd=float(cap) if cap else None)


def _report(state: dict[str, Any], limiter: Limiter) -> int:
    print("\n---- result ----")
    if state.get("failed"):
        print(f"The run stopped: {state['failed']['what']}\nNext: {state['failed']['next']}")
    working = [p for p in state["programs"] if p["status"] == "ready"]
    print(f"programs: {len(state['programs'])} built, {len(working)} working")
    print(f"inputs: {len(state['inputs'])}")
    for s in state["splits"]:
        print(f"split {s['id']} (round {s['round']}, {s['kind']}): {s['question']}")
    for e in state["edits"]:
        print(f"edit for {e['splitId']}: {'approved' if e['approved'] else 'not used'}")
    print(f"requests {limiter.requests}, tokens {limiter.tokens}, about ${limiter.spent_usd:.3f}")
    if state["decided_by"] == "script":
        print("NOTE: the choices and approvals in this run came from a script, not a person.")
    return 1 if state.get("failed") else 0


def cmd_run(args: argparse.Namespace) -> int:
    spec = Path(args.spec).read_text(encoding="utf-8").strip()
    if not spec_within_limit(spec):
        print("The spec is longer than 400 words.")
        return 2
    examples = [Path(p).read_text(encoding="utf-8").strip() for p in args.example]
    contract = json.loads(Path(args.contract).read_text(encoding="utf-8")) if args.contract else None
    store, limiter = Store(args.db), _limiter()
    engine, run_id, _token = Engine.create(
        store, spec, examples, _decisions(args.auto), contract=contract, limiter=limiter,
        on_event=lambda e: (line := describe(e)) and print(line),
    )
    print(f"run {run_id} (carry on later with: resume --run-id {run_id} --db {args.db})")
    return _report(engine.run(), limiter)


def cmd_resume(args: argparse.Namespace) -> int:
    store, limiter = Store(args.db), _limiter()
    engine = Engine.open(
        store, args.run_id, _decisions(args.auto), limiter=limiter, on_event=lambda e: (line := describe(e)) and print(line)
    )
    return _report(engine.run(), limiter)


def cmd_export(args: argparse.Namespace) -> int:
    store = Store(args.db)
    state = store.load_state(args.run_id)
    if state is None:
        print("No such run.")
        return 2
    text = json.dumps({"run": args.run_id, "decidedBy": state["decided_by"], "events": store.events(args.run_id)}, indent=1)
    if contains_secret(text):
        print("Refusing to export: the events contain something that looks like a key.")
        return 2
    Path(args.out).write_text(text, encoding="utf-8")
    print(f"wrote {len(store.events(args.run_id))} events to {args.out}")
    return 0


def cmd_doctor(_: argparse.Namespace) -> int:
    ok = True

    def check(name: str, good: bool, detail: str = "") -> None:
        nonlocal ok
        ok = ok and good
        print(f"{'ok  ' if good else 'FAIL'} {name}{': ' + detail if detail else ''}")

    check("python", sys.version_info >= (3, 11), sys.version.split()[0])
    try:
        check("openminion", metadata.version("openminion") == "0.1.27", metadata.version("openminion"))
    except metadata.PackageNotFoundError:
        check("openminion", False, "not installed")
    check("ANTHROPIC_API_KEY is set", bool(os.environ.get("ANTHROPIC_API_KEY")), "value not shown")
    path = Path(config_path())
    if not path.exists():
        check("agent config", False, f"{path} is missing. Run server/checks/setup_claude.sh")
    else:
        agents = json.loads(path.read_text()).get("agents", {})
        for name, spec in AGENTS.items():
            found = (
                agents.get(name, {}).get("model_connections", {}).get("anthropic", {}).get("provider_config_overrides", {}).get("model")
            )
            check(f"agent {name}", found == spec.model, f"expects {spec.model}, has {found}")
    try:
        demo = json.loads((ROOT / "specs" / "checkout" / "contract.json").read_text(encoding="utf-8"))
        check("runner: contract check", bridge.check_contract(demo) is None)
        out = bridge.evaluate(
            contract=demo,
            programs=[{"id": "X", "code": "function solve(i){return {paid_cents:1,refund_cents:2}}"}],
            inputs=[demo["examples"][0]["input"]],
        )
        check("runner: sandbox runs a program", out["X"][0].get("ok") is True)
    except Exception as error:  # noqa: BLE001
        check("runner", False, redact(str(error))[:200])
    return 0 if ok else 1


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="anceps")
    sub = parser.add_subparsers(dest="command", required=True)

    run = sub.add_parser("run", help="test a spec")
    run.add_argument("--spec", required=True, help="a text file with the spec")
    run.add_argument("--example", action="append", default=[], help="a text file with a worked example (repeat for more)")
    run.add_argument("--contract", help="a contract file, to skip the framer")
    run.add_argument("--db", default="anceps.sqlite")
    run.add_argument("--auto", action="store_true", help="answer every question from a script (marked in the result)")

    resume = sub.add_parser("resume", help="carry on a run that stopped")
    resume.add_argument("--run-id", required=True)
    resume.add_argument("--db", default="anceps.sqlite")
    resume.add_argument("--auto", action="store_true")

    export = sub.add_parser("export", help="write a run's events to a file")
    export.add_argument("--run-id", required=True)
    export.add_argument("--db", default="anceps.sqlite")
    export.add_argument("--out", required=True)

    sub.add_parser("doctor", help="check the set-up")

    args = parser.parse_args(argv)
    return {"run": cmd_run, "resume": cmd_resume, "export": cmd_export, "doctor": cmd_doctor}[args.command](args)


if __name__ == "__main__":
    sys.exit(main())

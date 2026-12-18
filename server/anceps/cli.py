from __future__ import annotations

import argparse
import os
import sys

from .loop import RunEngine
from .store import Store


def run_command(run_id: str, db_path: str, fake: bool) -> int:
    store = Store(db_path)
    try:
        engine = RunEngine(run_id, store=store)
        outcome = engine.run()
        print(f"run {run_id} finished: {outcome.step} round {outcome.round}")
        print(f"programs: {len(outcome.programs)}")
        print(f"splits: {len(outcome.splits)}")
        print(f"usage entries: {len(outcome.usage)}")
        return 0
    finally:
        store.close()


def doctor_command() -> int:
    from .runner_sdk import run_role

    print("openminion import: ok")
    print("run_role: ok")
    return 0


def export_command(run_id: str, db_path: str) -> int:
    store = Store(db_path)
    try:
        events = store.events(run_id)
        print(f"run {run_id}: {len(events)} events")
        return 0
    finally:
        store.close()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="anceps", description="Anceps core loop")
    sub = parser.add_subparsers(dest="command", required=True)

    p_run = sub.add_parser("run", help="run one core loop to completion")
    p_run.add_argument("--run-id", required=True)
    p_run.add_argument("--db", default=":memory:")
    p_run.add_argument("--fake", action="store_true")

    p_doctor = sub.add_parser("doctor", help="check the SDK imports")

    p_export = sub.add_parser("export", help="export a run's events")
    p_export.add_argument("--run-id", required=True)
    p_export.add_argument("--db", required=True)

    args = parser.parse_args(argv)
    if args.command == "run":
        return run_command(args.run_id, args.db, args.fake)
    if args.command == "doctor":
        return doctor_command()
    if args.command == "export":
        return export_command(args.run_id, args.db)
    return 1


if __name__ == "__main__":
    sys.exit(main())

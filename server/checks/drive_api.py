"""Plays the person against a running Anceps server, over HTTP, the way the website will.

    ANCEPS_LIVE_RUNS=open ../.venv/bin/uvicorn --factory anceps.api:app_from_environment --port 8000 &
    ../.venv/bin/python checks/drive_api.py http://127.0.0.1:8000 ../specs/late-fees

It prints what happens and never prints the run's token.
"""

from __future__ import annotations

import sys
import time
from pathlib import Path

import httpx

base = sys.argv[1].rstrip("/")
folder = Path(sys.argv[2])
spec = (folder / "spec.txt").read_text(encoding="utf-8").strip()
example = (folder / "example.txt").read_text(encoding="utf-8").strip()

with httpx.Client(base_url=base, timeout=40) as web:
    print("health:", web.get("/api/health").json())
    made = web.post("/api/runs", json={"spec": spec, "examples": [example]})
    print("start:", made.status_code, {k: v for k, v in made.json().items() if k != "token"})
    if made.status_code != 200:
        sys.exit(1)
    run_id, headers = made.json()["id"], {"X-Run-Token": made.json()["token"]}
    after, chosen, decided = 0, set(), set()
    splits: list[dict] = []
    deadline = time.monotonic() + 600
    while time.monotonic() < deadline:
        body = web.get(f"/api/runs/{run_id}/events", params={"after": after, "wait": 20}, headers=headers).json()
        for event in body["events"]:
            after = event["number"]
            kind, data = event["type"], event["data"]
            if kind in ("step_changed", "execution_finished", "inputs_ready", "run_failed", "run_paused", "wait_started"):
                print(" ", kind, {k: v for k, v in data.items() if k in ("step", "round", "programs", "inputs", "splits", "what", "reason")})
            if kind == "contract_proposed":
                print("  confirm:", web.post(f"/api/runs/{run_id}/answer", json={"kind": "confirm", "ok": True}, headers=headers).status_code)
            if kind == "split_found":
                splits.append(data["split"])
                print("  split:", data["split"]["kind"], "|", data["split"]["question"][:110])
            if kind == "step_changed" and data["step"] == "choosing":
                for s in splits:
                    if s["round"] == 1 and s["kind"] != "mistake" and s["id"] not in chosen:
                        chosen.add(s["id"])
                        print("  choose A:", web.post(f"/api/runs/{run_id}/answer", json={"kind": "choose", "splitId": s["id"], "reading": "A"}, headers=headers).status_code)
            if kind == "edit_proposed" and data["editId"] not in decided:
                decided.add(data["editId"])
                print("  edit:", data["after"][:120])
                print("  approve:", web.post(f"/api/runs/{run_id}/answer", json={"kind": "decide", "editId": data["editId"], "approved": True}, headers=headers).status_code)
            if kind == "split_checked":
                print("  fix held:", data["held"])
            if (kind == "step_changed" and data["step"] == "done") or kind in ("run_failed", "run_paused"):
                summary = web.get(f"/api/runs/{run_id}", headers=headers).json()
                print("summary:", {k: summary[k] for k in ("step", "round", "failed", "decidedBy")})
                print("delete:", web.delete(f"/api/runs/{run_id}", headers=headers).status_code, "| after delete:", web.get(f"/api/runs/{run_id}", headers=headers).status_code)
                sys.exit(0)
    print("timed out")
    sys.exit(1)

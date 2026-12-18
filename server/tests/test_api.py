from __future__ import annotations

import time
from typing import Any

import pytest
from fastapi.testclient import TestClient

from anceps.api import create_app
from anceps.store import Store

from .helpers import EXAMPLE, SPEC, FakeModels

ORIGIN = "https://ancepss.vercel.app"


def make(models: FakeModels | None = None, **kw: Any) -> tuple[TestClient, Store, FakeModels]:
    models = models or FakeModels()
    store = Store()
    app = create_app(store, run_role_fn=models, live_runs_open=kw.pop("live_runs_open", True), allowed_origins=[ORIGIN], decision_timeout=kw.pop("decision_timeout", 20), **kw)
    return TestClient(app), store, models


def start(client: TestClient, **body: Any) -> tuple[str, dict[str, str]]:
    response = client.post("/api/runs", json={"spec": SPEC, "examples": [EXAMPLE], **body})
    assert response.status_code == 200, response.text
    data = response.json()
    return data["id"], {"X-Run-Token": data["token"]}


def drive(client: TestClient, run_id: str, headers: dict[str, str], approve: bool = True, until: str = "done", limit: float = 60) -> list[dict[str, Any]]:
    """Plays the person: confirms the fields, chooses reading A, and answers each edit."""
    seen: list[dict[str, Any]] = []
    chosen: set[str] = set()
    decided: set[str] = set()
    confirmed = False
    deadline = time.monotonic() + limit
    while time.monotonic() < deadline:
        after = seen[-1]["number"] if seen else 0
        found = client.get(f"/api/runs/{run_id}/events", params={"after": after, "wait": 2}, headers=headers).json()["events"]
        for event in found:
            seen.append(event)
            kind, data = event["type"], event["data"]
            if kind == "contract_proposed" and not confirmed:
                confirmed = True
                assert client.post(f"/api/runs/{run_id}/answer", json={"kind": "confirm", "ok": True}, headers=headers).status_code == 200
            if kind == "step_changed" and data["step"] == "choosing":
                state = client.get(f"/api/runs/{run_id}", headers=headers).json()
                assert state["step"] == "choosing"
                for e in [x for x in seen if x["type"] == "split_found"]:
                    split = e["data"]["split"]
                    if split["kind"] != "mistake" and split["round"] == 1 and split["id"] not in chosen:
                        chosen.add(split["id"])
                        reply = client.post(f"/api/runs/{run_id}/answer", json={"kind": "choose", "splitId": split["id"], "reading": "A"}, headers=headers)
                        assert reply.status_code == 200, reply.text
            if kind == "edit_proposed" and data["editId"] not in decided:
                decided.add(data["editId"])
                reply = client.post(f"/api/runs/{run_id}/answer", json={"kind": "decide", "editId": data["editId"], "approved": approve, "note": None if approve else "No."}, headers=headers)
                assert reply.status_code == 200, reply.text
            if (kind == "step_changed" and data["step"] == until) or kind in ("run_failed", "run_paused"):
                return seen
    raise AssertionError(f"the run did not reach {until}: {[e['type'] for e in seen][-6:]}")


def test_live_runs_are_closed_until_they_are_opened():
    client, store, models = make(live_runs_open=False)
    assert client.get("/api/health").json()["liveRuns"] == "closed"
    response = client.post("/api/runs", json={"spec": SPEC, "examples": [EXAMPLE]})
    assert response.status_code == 403 and "not open" in response.json()["error"]
    assert models.calls == []  # not one model call


def test_a_whole_run_through_the_api():
    client, store, models = make()
    assert client.get("/api/health").json()["liveRuns"] == "open"
    run_id, headers = start(client)
    events = drive(client, run_id, headers)
    assert events[-1]["data"]["step"] == "done" and events[-1]["data"]["round"] == 2
    types = [e["type"] for e in events]
    for needed in ("contract_proposed", "contract_confirmed", "split_found", "choice_made", "edit_decided", "split_checked"):
        assert needed in types
    summary = client.get(f"/api/runs/{run_id}", headers=headers).json()
    assert summary["step"] == "done" and summary["decidedBy"] == "person" and summary["failed"] is None
    state = store.load_state(run_id)
    assert state["spec"] != SPEC and state["original_spec"] == SPEC


def test_a_rejected_edit_leaves_the_spec_alone_through_the_api():
    client, store, _ = make()
    run_id, headers = start(client)
    events = drive(client, run_id, headers, approve=False, until="done")
    assert events[-1]["data"]["round"] == 1
    assert store.load_state(run_id)["spec"] == SPEC


def test_a_run_answers_only_to_its_token():
    client, store, _ = make()
    run_id, headers = start(client)
    other = {"X-Run-Token": "a-guess"}
    for method, path in (("get", f"/api/runs/{run_id}"), ("get", f"/api/runs/{run_id}/events"), ("post", f"/api/runs/{run_id}/resume"), ("delete", f"/api/runs/{run_id}")):
        assert getattr(client, method)(path, headers=other).status_code == 404
        assert getattr(client, method)(path).status_code == 404
    assert client.post(f"/api/runs/{run_id}/answer", json={"kind": "confirm", "ok": True}, headers=other).status_code == 404
    assert client.get("/api/runs/0000/events", headers=headers).status_code == 404
    assert store.load_state(run_id) is not None
    drive(client, run_id, headers, until="probing")


def test_bad_requests_are_refused_with_a_plain_reason():
    client, *_ = make()
    long_spec = "word " * 401
    assert client.post("/api/runs", json={"spec": long_spec, "examples": [EXAMPLE]}).status_code in (422,)
    assert client.post("/api/runs", json={"spec": "short", "examples": [EXAMPLE]}).status_code == 422
    assert client.post("/api/runs", json={"spec": SPEC, "examples": []}).status_code == 422
    assert client.post("/api/runs", json={"spec": SPEC, "examples": ["x" * 2000]}).status_code == 422
    assert client.post("/api/runs", json={"spec": SPEC, "examples": [EXAMPLE], "contract": {"input": 1}}).status_code == 422
    assert "contract" in client.post("/api/runs", json={"spec": SPEC, "examples": [EXAMPLE], "contract": {"input": 1}}).json()["error"]


def test_only_one_live_run_a_day_and_deleting_does_not_buy_another():
    client, store, _ = make()
    run_id, headers = start(client)
    second = client.post("/api/runs", json={"spec": SPEC, "examples": [EXAMPLE]})
    assert second.status_code == 429 and "tomorrow" in second.json()["error"]
    client.delete(f"/api/runs/{run_id}", headers=headers)
    assert client.post("/api/runs", json={"spec": SPEC, "examples": [EXAMPLE]}).status_code == 429


def test_one_person_cannot_start_runs_over_and_over():
    client, *_ = make(daily_runs=100, creates_per_hour=2)
    codes = [client.post("/api/runs", json={"spec": SPEC, "examples": [EXAMPLE]}).status_code for _ in range(4)]
    assert codes[:2] == [200, 200] and codes[2:] == [429, 429]


def test_answers_must_match_a_question_that_is_waiting():
    client, store, _ = make()
    run_id, headers = start(client)
    events = drive(client, run_id, headers, until="choosing")
    split = next(e["data"]["split"] for e in events if e["type"] == "split_found" and e["data"]["split"]["kind"] != "mistake")
    post = lambda body: client.post(f"/api/runs/{run_id}/answer", json=body, headers=headers)
    assert post({"kind": "confirm", "ok": True}).status_code == 409  # fields were confirmed already
    assert post({"kind": "choose", "splitId": "nope", "reading": "A"}).status_code == 400
    assert post({"kind": "choose", "splitId": split["id"], "reading": "Z"}).status_code == 400
    assert post({"kind": "choose", "splitId": split["id"]}).status_code == 400  # neither a reading nor words
    assert post({"kind": "choose", "splitId": split["id"], "reading": "A", "words": "both"}).status_code == 400
    assert post({"kind": "decide", "editId": "nope", "approved": True}).status_code == 409
    assert post({"kind": "shout"}).status_code == 400
    assert post({"kind": "choose", "splitId": split["id"], "words": "  My own sentence.  "}).status_code == 200


def test_a_person_who_goes_quiet_pauses_the_run_and_can_carry_on():
    client, store, models = make(decision_timeout=1)
    run_id, headers = start(client)
    events: list[dict[str, Any]] = []
    deadline = time.monotonic() + 30
    while time.monotonic() < deadline and not any(e["type"] == "run_paused" for e in events):
        after = events[-1]["number"] if events else 0
        events += client.get(f"/api/runs/{run_id}/events", params={"after": after, "wait": 2}, headers=headers).json()["events"]
    paused = next(e for e in events if e["type"] == "run_paused")
    assert "gave up its place" in paused["data"]["reason"] and "saved" in paused["data"]["reason"]
    time.sleep(0.5)
    assert client.get(f"/api/runs/{run_id}", headers=headers).json()["running"] is False
    called = len(models.calls)
    assert client.post(f"/api/runs/{run_id}/resume", headers=headers).json() == {"started": True}
    assert len(models.calls) >= called


def test_deleting_a_run_removes_everything_and_stops_the_work():
    client, store, models = make()
    run_id, headers = start(client)
    drive(client, run_id, headers, until="building")
    assert client.delete(f"/api/runs/{run_id}", headers=headers).status_code == 204
    assert store.load_state(run_id) is None and store.events(run_id) == [] and store.usage(run_id) == []
    assert client.get(f"/api/runs/{run_id}", headers=headers).status_code == 404
    time.sleep(1.5)
    assert store.events(run_id) == []  # nothing was written to it afterwards


def test_runs_are_deleted_after_thirty_days():
    store = Store()
    store.create_run("old", "t", {"a": 1})
    store.create_run("new", "t", {"a": 1})
    store.event("old", 0, "run_created", {})
    now = time.time()
    store._db.execute("UPDATE runs SET created=? WHERE id='old'", (now - 31 * 86400,))
    assert store.purge_older_than(30, now) == 1
    assert store.load_state("old") is None and store.events("old") == []
    assert store.load_state("new") is not None


def test_only_our_own_website_may_call_it_from_a_browser():
    client, *_ = make()
    good = client.get("/api/health", headers={"Origin": ORIGIN})
    assert good.headers["access-control-allow-origin"] == ORIGIN
    bad = client.get("/api/health", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in bad.headers
    assert good.headers["cache-control"] == "no-store"


def test_a_key_in_an_event_never_leaves_through_the_api(monkeypatch):
    key = "sk-ant-api03-ANOTHERFAKEKEYFORTESTS123456"
    monkeypatch.setenv("ANTHROPIC_API_KEY", key)
    client, store, _ = make()
    run_id, headers = start(client)
    store.event(run_id, 1, "run_failed", {"what": f"failed with {key}", "next": "org_Zz9Yy8Xx7"})
    body = client.get(f"/api/runs/{run_id}/events", headers=headers).text
    assert key not in body and "org_Zz9Yy8Xx7" not in body
    drive(client, run_id, headers, until="probing")


@pytest.mark.parametrize("path", ["/docs", "/openapi.json", "/redoc"])
def test_no_interactive_api_page_is_served(path):
    client, *_ = make()
    assert client.get(path).status_code == 404

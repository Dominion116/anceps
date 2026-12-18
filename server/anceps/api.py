"""The website's way in. Runs are opened with a secret token that only the person who started them has."""

from __future__ import annotations

import os
import secrets
import threading
import time
from datetime import datetime, timezone
from typing import Any, Callable

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field

from . import bridge
from .guards import spec_within_limit
from .loop import new_state
from .runs import RunManager
from .runner_sdk import run_role
from .store import Store

RETAIN_DAYS = 30
MAX_LONG_POLL = 25.0


class NewRun(BaseModel):
    spec: str = Field(min_length=20, max_length=6000)
    examples: list[str] = Field(min_length=1, max_length=3)
    contract: dict[str, Any] | None = None


class Answer(BaseModel):
    kind: str
    splitId: str | None = None
    editId: str | None = None
    ok: bool | None = None
    reading: str | None = Field(default=None, max_length=2)
    words: str | None = Field(default=None, max_length=400)
    approved: bool | None = None
    note: str | None = Field(default=None, max_length=400)


def _env_flag(name: str, default: str = "") -> str:
    return os.environ.get(name, default).strip().lower()


def create_app(
    store: Store | None = None,
    *,
    run_role_fn: Callable[..., Any] = run_role,
    live_runs_open: bool | None = None,
    allowed_origins: list[str] | None = None,
    decision_timeout: float = 600.0,
    daily_runs: int | None = None,
    creates_per_hour: int = 6,
) -> FastAPI:
    store = store or Store(os.environ.get("ANCEPS_DB", "anceps.sqlite"))
    open_now = live_runs_open if live_runs_open is not None else _env_flag("ANCEPS_LIVE_RUNS") == "open"
    per_day = daily_runs if daily_runs is not None else int(os.environ.get("ANCEPS_DAILY_RUNS", "1"))
    manager = RunManager(store, run_role_fn=run_role_fn, decision_timeout=decision_timeout)
    origins = allowed_origins if allowed_origins is not None else [o for o in os.environ.get("ANCEPS_ALLOWED_ORIGIN", "").split(",") if o]

    app = FastAPI(title="Anceps", docs_url=None, redoc_url=None, openapi_url=None)
    app.state.store, app.state.manager = store, manager
    app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST", "DELETE"], allow_headers=["Content-Type", "X-Run-Token"], max_age=600)

    attempts: dict[str, list[float]] = {}
    attempts_lock = threading.Lock()

    def too_many(ip: str) -> bool:
        now = time.time()
        with attempts_lock:
            recent = [t for t in attempts.get(ip, []) if now - t < 3600]
            recent.append(now)
            attempts[ip] = recent
            return len(recent) > creates_per_hour

    def purge_forever() -> None:
        while True:
            try:
                store.purge_older_than(RETAIN_DAYS)
            except Exception:  # noqa: BLE001
                pass
            time.sleep(3600)

    store.purge_older_than(RETAIN_DAYS)
    threading.Thread(target=purge_forever, daemon=True, name="purge").start()

    def fail(status: int, message: str) -> JSONResponse:
        return JSONResponse({"error": message}, status_code=status)

    def owned(run_id: str, token: str | None) -> dict[str, Any]:
        """A run answers only to its token. A wrong token looks the same as a missing run."""
        if not token or not store.check_token(run_id, token):
            raise HTTPException(status_code=404, detail="There is no such run.")
        state = store.load_state(run_id)
        if state is None:
            raise HTTPException(status_code=404, detail="There is no such run.")
        return state

    @app.exception_handler(HTTPException)
    async def http_error(_: Request, error: HTTPException) -> JSONResponse:
        return fail(error.status_code, str(error.detail))

    @app.get("/api/health")
    def health() -> dict[str, Any]:
        return {"status": "ok", "liveRuns": "open" if open_now else "closed", "busy": manager.busy(), "queued": manager.queued()}

    @app.post("/api/runs")
    def create_run(body: NewRun, request: Request) -> JSONResponse:
        if not open_now:
            return fail(403, "Live runs are not open yet.")
        ip = request.client.host if request.client else "unknown"
        if too_many(ip):
            return fail(429, "Too many tries from your address. Please wait a while.")
        if not spec_within_limit(body.spec):
            return fail(422, "The spec is longer than 400 words.")
        if any(len(example) > 1500 or not example.strip() for example in body.examples):
            return fail(422, "Each worked example must be between 1 and 1500 characters.")
        if body.contract is not None:
            try:
                problem = bridge.check_contract(body.contract)
            except bridge.RunnerError:
                return fail(503, "The program runner is not available.")
            if problem:
                return fail(422, f"The contract is not usable: {problem}")
        run_id, token = secrets.token_hex(6), secrets.token_urlsafe(24)
        day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        if not store.claim_shared_run(day, run_id, per_day):
            return fail(429, "Today's live run has been used. Try again tomorrow, or watch the replay.")
        state = new_state(run_id, body.spec.strip(), [e.strip() for e in body.examples])
        if body.contract is not None:
            state["given_contract"] = body.contract
        store.create_run(run_id, token, state)
        manager.start(run_id)
        return JSONResponse({"id": run_id, "token": token})

    @app.get("/api/runs/{run_id}")
    def summary(run_id: str, x_run_token: str | None = Header(default=None)) -> dict[str, Any]:
        state = owned(run_id, x_run_token)
        return {
            "id": run_id,
            "step": state["step"],
            "round": state["round"],
            "failed": state.get("failed"),
            "running": manager.is_running(run_id),
            "decidedBy": state["decided_by"],
        }

    @app.get("/api/runs/{run_id}/events")
    def events(run_id: str, after: int = 0, wait: float = 0.0, x_run_token: str | None = Header(default=None)) -> dict[str, Any]:
        owned(run_id, x_run_token)
        deadline = time.monotonic() + min(max(wait, 0.0), MAX_LONG_POLL)
        while True:
            found = store.events(run_id, after)
            if found or time.monotonic() >= deadline:
                break
            time.sleep(0.25)
        return {"events": found, "running": manager.is_running(run_id)}

    @app.post("/api/runs/{run_id}/answer")
    def answer(run_id: str, body: Answer, x_run_token: str | None = Header(default=None)) -> JSONResponse:
        state = owned(run_id, x_run_token)
        seen = store.events(run_id)
        if body.kind == "confirm":
            if not any(e["type"] == "contract_proposed" for e in seen) or any(e["type"] == "contract_confirmed" for e in seen):
                return fail(409, "There is nothing to confirm right now.")
            key, value = "confirm", body.ok is not False
        elif body.kind == "choose":
            split = next((s for s in state["splits"] if s["id"] == body.splitId), None)
            if split is None or split["kind"] == "mistake":
                return fail(400, "There is no such split to choose for.")
            letters = [g["letter"] for g in split["groups"]]
            reading = (body.reading or "").upper() or None
            words = (body.words or "").strip() or None
            if (reading is None) == (words is None) or (reading is not None and reading not in letters):
                return fail(400, "Choose one of the readings, or write your own words, not both.")
            if any(e["type"] == "choice_made" and e["data"]["splitId"] == split["id"] for e in seen):
                return fail(409, "That split already has a choice.")
            key, value = f"choose:{split['id']}", {"reading": reading, "words": words}
        elif body.kind == "decide":
            proposed = any(e["type"] == "edit_proposed" and e["data"]["editId"] == body.editId for e in seen)
            decided = any(e["type"] == "edit_decided" and e["data"]["editId"] == body.editId for e in seen)
            if not proposed or decided or body.approved is None:
                return fail(409, "There is no new wording waiting for a decision.")
            key, value = f"decide:{body.editId}", {"approved": body.approved, "note": (body.note or "").strip() or None}
        else:
            return fail(400, "Unknown kind of answer.")
        if not manager.answer(run_id, key, value):
            return fail(409, "This run is not waiting. Resume it first.")
        return JSONResponse({"ok": True})

    @app.post("/api/runs/{run_id}/resume")
    def resume(run_id: str, x_run_token: str | None = Header(default=None)) -> dict[str, Any]:
        state = owned(run_id, x_run_token)
        if state["step"] == "done":
            return {"started": False}
        return {"started": manager.start(run_id)}

    @app.delete("/api/runs/{run_id}")
    def delete(run_id: str, x_run_token: str | None = Header(default=None)) -> Response:
        owned(run_id, x_run_token)
        manager.stop(run_id)
        store.delete_run(run_id)
        return Response(status_code=204)

    @app.middleware("http")
    async def never_cache(request: Request, call_next):  # type: ignore[no-untyped-def]
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    return app


def app_from_environment() -> FastAPI:
    """What the server starts: `uvicorn --factory anceps.api:app_from_environment`."""
    return create_app()

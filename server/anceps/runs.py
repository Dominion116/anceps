"""Runs that a website drives: each runs in its own thread, waits for a person at the questions, and one goes at a time."""

from __future__ import annotations

import threading
import time
from typing import Any, Callable

from .decisions import Decisions, NoAnswer
from .limiter import Limiter
from .loop import Engine
from .runner_sdk import run_role
from .store import Store


class PendingDecisions(Decisions):
    """Answers arrive from the website. Each question waits for its answer, and gives up after a while."""

    decided_by = "person"

    def __init__(self, timeout: float) -> None:
        self._timeout = timeout
        self._answers: dict[str, Any] = {}
        self._cond = threading.Condition()
        self.cancelled = False

    def answer(self, key: str, value: Any) -> None:
        with self._cond:
            self._answers[key] = value
            self._cond.notify_all()

    def cancel(self) -> None:
        with self._cond:
            self.cancelled = True
            self._cond.notify_all()

    def _wait(self, key: str) -> Any:
        deadline = time.monotonic() + self._timeout
        with self._cond:
            while key not in self._answers:
                left = deadline - time.monotonic()
                if self.cancelled or left <= 0:
                    raise NoAnswer(f"Nobody answered for {int(self._timeout // 60) or 1} minutes, so the run gave up its place.")
                self._cond.wait(min(left, 1.0))
            return self._answers.pop(key)

    def confirm_fields(self, fields: list[dict[str, str]], examples: list[Any]) -> bool:
        return bool(self._wait("confirm"))

    def choose(self, split: dict[str, Any]) -> tuple[str | None, str | None]:
        value = self._wait(f"choose:{split['id']}")
        return value.get("reading"), value.get("words")

    def decide_edit(self, edit: dict[str, Any]) -> tuple[bool, str | None]:
        value = self._wait(f"decide:{edit['editId']}")
        return bool(value["approved"]), value.get("note")


class RunManager:
    """Starts runs, keeps their threads, and lets one run work at a time. Others wait their turn."""

    def __init__(
        self,
        store: Store,
        *,
        run_role_fn: Callable[..., Any] = run_role,
        decision_timeout: float = 600.0,
        run_cap_usd: float = 0.75,
        concurrent: int = 1,
    ) -> None:
        self.store = store
        self.run_role_fn = run_role_fn
        self.decision_timeout = decision_timeout
        self.run_cap_usd = run_cap_usd
        self._slots = threading.Semaphore(concurrent)
        self._lock = threading.Lock()
        self._threads: dict[str, threading.Thread] = {}
        self._decisions: dict[str, PendingDecisions] = {}
        self._waiting = 0
        self._stopped: set[str] = set()

    # ---- what the website asks ----
    def busy(self) -> bool:
        with self._lock:
            return any(thread.is_alive() for thread in self._threads.values())

    def queued(self) -> int:
        with self._lock:
            return self._waiting

    def is_running(self, run_id: str) -> bool:
        with self._lock:
            thread = self._threads.get(run_id)
            return thread is not None and thread.is_alive()

    def answer(self, run_id: str, key: str, value: Any) -> bool:
        with self._lock:
            decisions = self._decisions.get(run_id)
        if decisions is None:
            return False
        decisions.answer(key, value)
        return True

    # ---- starting and stopping ----
    def start(self, run_id: str) -> bool:
        """Begin or carry on a run. False if it is already going."""
        with self._lock:
            thread = self._threads.get(run_id)
            if thread is not None and thread.is_alive():
                return False
            self._stopped.discard(run_id)
            decisions = self._decisions.setdefault(run_id, PendingDecisions(self.decision_timeout))
            decisions.cancelled = False
            thread = threading.Thread(target=self._work, args=(run_id, decisions), name=f"run-{run_id}", daemon=True)
            self._threads[run_id] = thread
        thread.start()
        return True

    def stop(self, run_id: str) -> None:
        with self._lock:
            self._stopped.add(run_id)
            decisions = self._decisions.pop(run_id, None)
        if decisions is not None:
            decisions.cancel()

    # ---- the work itself ----
    def _emit(self, run_id: str, type: str, data: dict[str, Any]) -> None:
        state = self.store.load_state(run_id)
        if state is not None:
            self.store.event(run_id, int((time.time() - state["created_at"]) * 1000), type, data)

    def _work(self, run_id: str, decisions: PendingDecisions) -> None:
        try:
            if not self._slots.acquire(blocking=False):
                with self._lock:
                    self._waiting += 1
                    ahead = self._waiting
                self._emit(run_id, "wait_started", {"reason": "queue", "seconds": None, "detail": f"One run goes at a time. There {'is' if ahead == 1 else 'are'} {ahead} ahead of you. Keep this page open and yours will start by itself."})
                self._slots.acquire()
                with self._lock:
                    self._waiting -= 1
                self._emit(run_id, "wait_ended", {})
            try:
                if run_id in self._stopped:
                    return
                engine = Engine.open(
                    self.store,
                    run_id,
                    decisions,
                    run_role_fn=self.run_role_fn,
                    limiter=Limiter(spend_cap_usd=self.run_cap_usd),
                    stop_check=lambda: run_id in self._stopped,
                )
                engine.run()
            finally:
                self._slots.release()
        except Exception as error:  # noqa: BLE001 - a run must never take the server down
            if run_id not in self._stopped:
                from .guards import redact

                self._emit(run_id, "run_failed", {"what": "The run stopped because of an error on our side.", "next": redact(f"{type(error).__name__}: {error}")[:200]})

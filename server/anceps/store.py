"""SQLite storage: a snapshot of each run, and an event log that feeds the screens and the replay."""

from __future__ import annotations

import hashlib
import json
import sqlite3
import threading
import time
from pathlib import Path
from typing import Any

from .guards import redact


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class Store:
    def __init__(self, path: str | Path = ":memory:") -> None:
        self._db = sqlite3.connect(str(path), check_same_thread=False)
        self._lock = threading.RLock()
        with self._lock:
            self._db.executescript(
                """
                CREATE TABLE IF NOT EXISTS runs (
                  id TEXT PRIMARY KEY, token_hash TEXT NOT NULL, state TEXT NOT NULL,
                  created REAL NOT NULL, updated REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS events (
                  run TEXT NOT NULL, number INTEGER NOT NULL, at INTEGER NOT NULL,
                  type TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY (run, number)
                );
                CREATE TABLE IF NOT EXISTS usage (
                  run TEXT NOT NULL, role TEXT NOT NULL, model TEXT NOT NULL,
                  requests INTEGER, tokens INTEGER, seconds REAL
                );
                CREATE TABLE IF NOT EXISTS shared_runs (day TEXT NOT NULL, run TEXT NOT NULL PRIMARY KEY);
                """
            )
            self._db.commit()

    # A key or organisation ID is removed from the text before it reaches the disk.
    @staticmethod
    def _clean(value: Any) -> str:
        return redact(json.dumps(value, ensure_ascii=False))

    def create_run(self, run_id: str, token: str, state: dict[str, Any]) -> None:
        now = time.time()
        with self._lock:
            self._db.execute(
                "INSERT INTO runs (id, token_hash, state, created, updated) VALUES (?, ?, ?, ?, ?)",
                (run_id, _hash(token), self._clean(state), now, now),
            )
            self._db.commit()

    def check_token(self, run_id: str, token: str) -> bool:
        with self._lock:
            row = self._db.execute("SELECT token_hash FROM runs WHERE id=?", (run_id,)).fetchone()
        return row is not None and row[0] == _hash(token)

    def save_state(self, run_id: str, state: dict[str, Any]) -> None:
        with self._lock:
            self._db.execute("UPDATE runs SET state=?, updated=? WHERE id=?", (self._clean(state), time.time(), run_id))
            self._db.commit()

    def load_state(self, run_id: str) -> dict[str, Any] | None:
        with self._lock:
            row = self._db.execute("SELECT state FROM runs WHERE id=?", (run_id,)).fetchone()
        return json.loads(row[0]) if row else None

    def event(self, run_id: str, at_ms: int, type: str, data: dict[str, Any]) -> dict[str, Any]:
        """Append one event and return it as the screens expect it."""
        with self._lock:
            text = self._clean(data)
            if self._db.execute("SELECT 1 FROM runs WHERE id=?", (run_id,)).fetchone() is None:
                return {"number": 0, "at": at_ms, "type": type, "data": json.loads(text)}  # a deleted run stays deleted
            row = self._db.execute("SELECT COALESCE(MAX(number), 0) FROM events WHERE run=?", (run_id,)).fetchone()
            number = int(row[0]) + 1
            self._db.execute(
                "INSERT INTO events (run, number, at, type, data) VALUES (?, ?, ?, ?, ?)",
                (run_id, number, at_ms, type, text),
            )
            self._db.commit()
        return {"number": number, "at": at_ms, "type": type, "data": json.loads(text)}

    def events(self, run_id: str, after: int = 0) -> list[dict[str, Any]]:
        with self._lock:
            rows = self._db.execute(
                "SELECT number, at, type, data FROM events WHERE run=? AND number>? ORDER BY number", (run_id, after)
            ).fetchall()
        return [{"number": n, "at": a, "type": t, "data": json.loads(d)} for n, a, t, d in rows]

    def add_usage(self, run_id: str, role: str, model: str, requests: int | None, tokens: int | None, seconds: float) -> None:
        with self._lock:
            if self._db.execute("SELECT 1 FROM runs WHERE id=?", (run_id,)).fetchone() is None:
                return
            self._db.execute(
                "INSERT INTO usage (run, role, model, requests, tokens, seconds) VALUES (?, ?, ?, ?, ?, ?)",
                (run_id, role, model, requests, tokens, seconds),
            )
            self._db.commit()

    def usage(self, run_id: str) -> list[dict[str, Any]]:
        with self._lock:
            rows = self._db.execute(
                "SELECT role, model, requests, tokens, seconds FROM usage WHERE run=?", (run_id,)
            ).fetchall()
        return [{"role": r, "model": m, "requests": q, "tokens": t, "seconds": s} for r, m, q, t, s in rows]

    def delete_run(self, run_id: str) -> None:
        """Remove a run and everything stored for it. The shared-run claim for the day stays, so deleting does not buy a second run."""
        with self._lock:
            for table, column in (("events", "run"), ("usage", "run"), ("runs", "id")):
                self._db.execute(f"DELETE FROM {table} WHERE {column}=?", (run_id,))
            self._db.commit()

    def purge_older_than(self, days: float, now: float | None = None) -> int:
        """Delete runs created more than this many days ago. Returns how many."""
        cutoff = (now if now is not None else time.time()) - days * 86400
        with self._lock:
            old = [row[0] for row in self._db.execute("SELECT id FROM runs WHERE created < ?", (cutoff,)).fetchall()]
        for run_id in old:
            self.delete_run(run_id)
        return len(old)

    def run_exists(self, run_id: str) -> bool:
        with self._lock:
            return self._db.execute("SELECT 1 FROM runs WHERE id=?", (run_id,)).fetchone() is not None

    def claim_shared_run(self, day: str, run_id: str, per_day: int = 1) -> bool:
        """The public app allows a set number of shared runs a day. True while there is one left."""
        with self._lock:
            used = self._db.execute("SELECT COUNT(*) FROM shared_runs WHERE day=?", (day,)).fetchone()[0]
            if used >= per_day:
                return False
            self._db.execute("INSERT INTO shared_runs (day, run) VALUES (?, ?)", (day, run_id))
            self._db.commit()
            return True

    def close(self) -> None:
        with self._lock:
            self._db.close()

from __future__ import annotations

import sqlite3
import time
from pathlib import Path
from typing import Any


class Store:
    """SQLite storage for a run: rows plus an append-only event log."""

    def __init__(self, path: str | Path) -> None:
        self.path = str(path)
        self._conn = sqlite3.connect(self.path)
        self._conn.execute("PRAGMA journal_mode=WAL")
        self._init()

    def _init(self) -> None:
        c = self._conn.cursor()
        c.executescript(
            """
            CREATE TABLE IF NOT EXISTS runs (
              id TEXT PRIMARY KEY,
              token_hash TEXT,
              state TEXT,
              round INTEGER,
              contract TEXT,
              sdk_version TEXT,
              created REAL
            );
            CREATE TABLE IF NOT EXISTS specs (
              run TEXT, version INTEGER, text TEXT, status TEXT, note TEXT
            );
            CREATE TABLE IF NOT EXISTS programs (
              run TEXT, round INTEGER, builder TEXT, model TEXT,
              code TEXT, assumptions TEXT, status TEXT
            );
            CREATE TABLE IF NOT EXISTS inputs (
              run TEXT, round INTEGER, value TEXT, source TEXT, reason TEXT
            );
            CREATE TABLE IF NOT EXISTS results (
              program TEXT, input TEXT, output TEXT, error TEXT, time REAL
            );
            CREATE TABLE IF NOT EXISTS splits (
              run TEXT, round INTEGER, input TEXT, groups TEXT,
              quote TEXT, kind TEXT, readings TEXT, question TEXT,
              choice TEXT, held TEXT
            );
            CREATE TABLE IF NOT EXISTS events (
              run TEXT, number INTEGER, time REAL, type TEXT, data TEXT
            );
            CREATE TABLE IF NOT EXISTS usage (
              run TEXT, role TEXT, model TEXT, requests INTEGER, tokens INTEGER, duration REAL
            );
            """
        )
        self._conn.commit()

    def event(self, run: str, number: int, type: str, data: dict[str, Any]) -> None:
        import json

        self._conn.execute(
            "INSERT INTO events (run, number, time, type, data) VALUES (?, ?, ?, ?, ?)",
            (run, number, time.time(), type, json.dumps(data)),
        )
        self._conn.commit()

    def events(self, run: str, after: int = 0) -> list[dict[str, Any]]:
        import json

        rows = self._conn.execute(
            "SELECT number, time, type, data FROM events WHERE run=? AND number>? ORDER BY number",
            (run, after),
        ).fetchall()
        return [
            {"number": n, "at": t, "type": ty, "data": json.loads(d)}
            for n, t, ty, d in rows
        ]

    def close(self) -> None:
        self._conn.close()

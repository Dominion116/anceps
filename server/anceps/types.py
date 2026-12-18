from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass
class Field:
    name: str
    side: str
    type: str
    meaning: str


@dataclass
class SplitGroup:
    letter: str
    builders: list[str]
    answer: str
    reading: str


@dataclass
class Split:
    id: str
    round: int
    kind: str
    quote: str | None
    question: str
    input: str
    inputs_affected: int
    groups: list[SplitGroup] = field(default_factory=list)


@dataclass
class Program:
    round: int
    builder: str
    model: str
    code: str
    assumptions: list[str] = field(default_factory=list)
    status: str = "building"  # building | ready | set_aside
    reason: str | None = None


@dataclass
class RoundResult:
    round: int
    programs: int = 0
    inputs: int = 0
    splits: int = 0


@dataclass
class RunOutcome:
    run_id: str
    step: str
    round: int
    spec: str
    original_spec: str
    examples: list[str]
    fields: list[Field]
    programs: list[Program] = field(default_factory=list)
    results: dict[int, RoundResult] = field(default_factory=dict)
    splits: list[Split] = field(default_factory=list)
    choices: dict[str, dict[str, Any]] = field(default_factory=dict)
    edits: list[dict[str, Any]] = field(default_factory=list)
    checks: dict[str, bool | None] = field(default_factory=dict)
    usage: list[dict[str, Any]] = field(default_factory=list)
    waits: list[dict[str, Any]] = field(default_factory=list)
    paused: str | None = None
    failed: dict[str, str] | None = None
    events: list[dict[str, Any]] = field(default_factory=list)

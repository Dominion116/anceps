"""Which model does which job, and where things live."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RUNNER_DIR = ROOT / "runner"
RUNNER_CLI = RUNNER_DIR / "src" / "cli.ts"


@dataclass(frozen=True)
class AgentSpec:
    agent_id: str  # the name in the OpenMinion config built by server/checks/setup_claude.sh
    model: str  # what Anthropic must report back
    label: str  # what the app shows


AGENTS: dict[str, AgentSpec] = {
    "sonnet": AgentSpec("sonnet", "claude-sonnet-5-5", "Sonnet 5.5"),
    "haiku": AgentSpec("haiku", "claude-haiku-5-5", "Haiku 5.5"),
    "haiku45": AgentSpec("haiku45", "claude-haiku-4-5", "Haiku 4.5"),
}

# Builders B and D share a model but never a session.
BUILDERS: dict[str, str] = {"A": "sonnet", "B": "haiku", "C": "haiku45", "D": "haiku"}
ROLE_AGENT: dict[str, str] = {"framer": "haiku", "prober": "haiku", "reader": "sonnet", "editor": "sonnet"}

MIN_WORKING_PROGRAMS = 3
# Fewer inputs than this is not a comparison. The run stops instead of reporting "no splits".
MIN_INPUTS = 10
MAX_SPEC_WORDS = 400
MAX_PROGRAM_LINES = 80
MAX_PROBER_INPUTS = 12
TOTAL_INPUTS = 60
SPLITS_PER_ROUND = 3


def om_root() -> Path:
    return Path(os.environ.get("ANCEPS_OM_ROOT", "/tmp/om"))


def config_path() -> str:
    return str(om_root() / "agents.json")


def node_command() -> str:
    return os.environ.get("ANCEPS_NODE", "node")

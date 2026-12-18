"""Runs the programs. The same TypeScript package runs in the browser and here."""

from __future__ import annotations

import json
import subprocess
from typing import Any

from .config import RUNNER_CLI, RUNNER_DIR, node_command
from .guards import redact


class RunnerError(RuntimeError):
    pass


def call(request: dict[str, Any], timeout: float = 600.0) -> Any:
    try:
        done = subprocess.run(
            [node_command(), "--no-warnings", str(RUNNER_CLI)],
            input=json.dumps(request),
            capture_output=True,
            text=True,
            timeout=timeout,
            cwd=str(RUNNER_DIR),
        )
    except FileNotFoundError as error:
        raise RunnerError("Node is not installed, or ANCEPS_NODE points to the wrong place.") from error
    except subprocess.TimeoutExpired as error:
        raise RunnerError("The program runner took too long.") from error
    if done.returncode != 0:
        raise RunnerError(redact(done.stderr.strip()[-600:]) or "The program runner stopped.")
    return json.loads(done.stdout)


def check_contract(contract: dict[str, Any]) -> str | None:
    return call({"command": "check_contract", "contract": contract})["problem"]


def check_inputs(contract: dict[str, Any], inputs: list[Any]) -> list[str | None]:
    return call({"command": "check_inputs", "contract": contract, "inputs": inputs})["problems"]


def analyze(**request: Any) -> dict[str, Any]:
    return call({"command": "analyze", **request})


def evaluate(**request: Any) -> dict[str, list[dict[str, Any]]]:
    return call({"command": "evaluate", **request})

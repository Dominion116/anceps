#!/usr/bin/env bash
# Build an isolated OpenMinion config for the three Claude models. Run inside the Codespace.
# The key is read from ANTHROPIC_API_KEY by name only; it is never written to a file.
set -euo pipefail
cd "$(dirname "$0")/../.."
[ -d .venv ] || { python3 -m venv .venv && .venv/bin/pip install -q openminion==0.1.27; }
R="${ANCEPS_OM_ROOT:-/tmp/om}"
rm -rf "$R"; mkdir -p "$R"
OM=(.venv/bin/openminion --home-root "$R/home" --data-root "$R/data" --config "$R/agents.json")
"${OM[@]}" setup --provider anthropic --agent haiku --model claude-haiku-5-5 --no-focus >/dev/null
"${OM[@]}" setup --provider anthropic --agent haiku45 --model claude-haiku-4-5 --no-focus >/dev/null
"${OM[@]}" setup --provider anthropic --agent sonnet --model claude-sonnet-5-5 --no-focus >/dev/null
.venv/bin/python - "$R/agents.json" <<'P'
import json, sys
path = sys.argv[1]
config = json.load(open(path))
config["runtime"]["memory_enabled"] = False
config.setdefault("self_improvement", {})["auto_capture_tool_failures"] = False
for name in ("haiku", "haiku45", "sonnet"):
    config["agents"][name]["retries"] = {"max_retries": 3, "backoff_ms": 15000}
json.dump(config, open(path, "w"), indent=1)
P
echo "config ready in $R"

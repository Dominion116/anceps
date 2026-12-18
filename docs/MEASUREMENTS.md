# What we measured with real models

Measured on 17 and 18 December 2026 in a GitHub Codespace (2 CPUs, 8 GB), with `openminion==0.1.27`, Python 3.12.16 and a Groq Free account. The script is `server/checks/probe.py`; `server/checks/setup_groq.sh` (now replaced by `setup_claude.sh`) rebuilt the config. These are single runs, not averages.

## Groq models
The key can use `openai/gpt-oss-120b`, `openai/gpt-oss-20b` and `qwen/qwen3.8-27b`. Groq reported the model we asked for on every successful call.

OpenMinion's Groq setup preset recommends `llama-3.3-70b-versatile`, which this account cannot use. We set each model ourselves through the agent profile, and OpenMinion stores it as `provider_config_overrides.model`.

## One builder turn (spec in the message, one tool)
| Model | Program submitted | Tokens | Seconds |
| --- | --- | --- | --- |
| gpt-oss-120b | Yes | 4,426 | 15.0 |
| gpt-oss-20b | Yes | 4,075 | 5.6 |
| qwen3.8-27b | Yes, but empty once | 4,808 | 6.6 |

The turn is stopped with `cancel_event` as soon as `submit_program` runs. Without that, one gpt-oss-120b turn used 21,772 tokens and 175 seconds, because the turn went on after the tool had run.

## What we had to change, and why
| What we saw | What we do |
| --- | --- |
| Memory capture is on by default and adds model calls with its own schema. On Groq these failed with `tool_use_failed` | `runtime.memory_enabled = false` for our agents |
| A tool marked only `idempotent=True` was treated as a write and stopped for confirmation (`ENFORCE_SAFE_CONFIRM`) | Our read and submit tools use `min_scope="READ_ONLY"` |
| With `forced_tools`, the main request still went out with `tool_choice: "auto"`. With the spec behind a `read_task` tool, gpt-oss-20b asked for the spec instead of calling the tool | The spec goes in the message. Each agent has one tool to call |
| gpt-oss-20b sometimes wrote its tool call as plain text, or called a tool named `json` | Success means our tool really ran. Otherwise one retry in a new session |
| When the first reply lacks a `freshness` field, OpenMinion makes an extra classifier call. On Groq this often failed `tool_use_failed` | Accepted: it costs about 700 tokens and does not stop the turn |
| Retries on `429` came less than a second apart, ignoring Groq's "try again in" time | Our limiter spaces turns per model. Profile retries set to 3 with a 15 second backoff |
| Qwen once submitted an empty program | The submit tool rejects empty code and asks again |

## Approval
`propose_edit` declared `dangerous=True` stopped for the `approval_callback`, which received the tool name and the `before` and `after` arguments.
- Refused: the tool did not run. OpenMinion replied "Confirmation denied. The action was not run."
- Allowed: the tool ran.

## Memory and secrets
- Peak memory of one Python process running a turn: 174 MB.
- After every run, no file under the OpenMinion folders or the home folder contained the key.

## Not yet tested
- `subagent` delegation. It is P1 in the plan and is left out of version 1.
- Whether the issues listed in PRD section 7.2 are the causes of what we saw. We have not read each issue in full yet, so none is named here.

# What we measured with real models

## Claude models (18 December 2026)

On 18 December 2026 the owner switched the agents from Groq to Anthropic's Claude API. Same Codespace, `openminion==0.1.27`, `server/checks/setup_claude.sh` and `server/checks/probe.py`. Single runs, not averages.

### Builder turn (spec in the message, one tool, stopped once the program is in)

| Model | Input tokens | Output tokens (thinking) | Seconds | Submitted |
| --- | --- | --- | --- | --- |
| `claude-haiku-5-5` | 6,158 | 2,883 (1,558) | 13.9 | Yes, 948 characters |
| `claude-haiku-4-5` | 5,056 | 1,019 | 18.0 | Yes, 893 characters |
| `claude-sonnet-5-5` | 4,659 | 1,474 (579) | 13.0 | Yes, 651 characters |

Each count covers the whole turn, including OpenMinion's extra freshness call. Anthropic reported the model we asked for each time (Haiku 4.5 as `claude-haiku-4-5-20251001`). At list prices that is about $0.002 a turn on Haiku 5.5, $0.01 on Haiku 4.5 and $0.024 on Sonnet 5.5, so a full two-round run should cost about $0.20.

### What we found, and what we do about it

| What we saw | What we do |
| --- | --- |
| OpenMinion's Anthropic setup writes `temperature: 0.2` and `max_tokens: 1024`. Sonnet 5.5 and Haiku 5.5 refuse any temperature but the default, and they think before answering | The setup script clears the temperature and sets `max_tokens` to 16,000. The probe confirmed no temperature is sent |
| `openminion setup` refuses to run without `ANTHROPIC_API_KEY` set, but it stores only the variable's name, never its value | The script uses a placeholder when the key is absent. We searched the config for the placeholder and it was not there |
| The extra freshness call forces a tool (`tool_choice: {type: "tool"}`). Claude Sonnet 5.5 refuses forced tools with a 400, three times per turn. Haiku 5.5 and 4.5 accept it | Accepted for now: refused requests are not billed, each took 0.2 seconds, and the turn still finished. To report to OpenMinion |
| Approval on Sonnet 5.5: `dangerous=True` paused for approval; refused, the tool did not run; allowed, it ran | Nothing to change |
| In one refuse test, Haiku 5.5 did not call the tool at all and replied in text, so no approval was asked | Our code treats a turn without the tool call as a failed step and retries it |
| Peak memory was 174 MB per process, as on Groq | Nothing to change |

## Core loop runs (18 December 2026)

Three real runs of the whole loop in the terminal with `--auto`, so the choices and approvals came from a script and not a person. Single runs, not averages. Each ran the four builders on Sonnet 5.5, Haiku 5.5, Haiku 4.5 and Haiku 5.5, and every model name reported by Anthropic matched.

| Spec | Contract | Result | Requests | Tokens | Cost |
| --- | --- | --- | --- | --- | --- |
| Checkout and refunds | Written by the framer | One split, called a "mistake" by the reader: three programs refund what the member paid after the discount, one refunds the full price. No choice was needed, so no round 2 | 15 | 78,599 | about $0.09 |
| Checkout and refunds | Written by hand, with quantity | All four programs agreed on all 60 inputs. No split | 9 | 41,468 | about $0.04 |
| Library late fees | Written by the framer | One "unclear" split: is the $1 waiver checked on the fee before or after the member's half price? The scripted choice and approval went through the real editor, round 2 programs all agreed, and the fix held | 26 | 119,317 | about $0.12 |

A fourth real run went through the API over HTTP, with a script playing the person (`server/checks/drive_api.py`), against the library late-fees spec: three "unclear" splits this time, three approved edits, all three fixes held, round 2 found nothing, and deleting the run left no rows behind. The same spec found one split in the earlier run, so a single run says little about how many gaps a spec has.

A fifth real run went through the deployed server on Render, again with a script playing the person, on the library late-fees spec: two "unclear" splits, two approved edits, and then in round 2 one fix held and one did not hold. Round 2 also found two new splits, one the reader called a "mistake" and one "silent" (how to round half a cent). So a fix can fail, and a new wording can open a new gap. The run was deleted afterwards. Its cost was not measured.

What this shows, and what it does not:
- **The demo spec does not reliably produce splits.** On the two checkout runs the four programs read the discount order and day 30 the same way, even though we expected those to split. The PRD lists "models share the same reading" as a risk, and here it showed. The late-fees spec did split. Two runs are not enough to say how often.
- **The framer dropped the quantity** from the checkout input, because the spec never mentions it. The hand-written contract keeps it.
- **A split is only as good as its simplest input.** The first shrinker went down to a price of 5 cents, where half-cent rounding hid the real disagreement. Amounts of $1.00 or more now stay at $1.00 or more.
- **The account's rate limits are far above what we feared.** Response headers showed 5,000,000 input tokens, 1,000,000 output tokens and 5,000 to 10,000 requests a minute for each model. The limiter uses a tenth of that.
- **The sandbox is safe but not always quick.** A program that eats memory is stopped at 16 MB, but it can take 2 to 8 seconds to get there. A JavaScript stack above 128 KB overflows the WebAssembly build itself, so the limit is 128 KB, not the 512 KB we first set.
- **Not yet checked with real models:** a rejected edit followed by a second try, and a run where the reader says "silent" (no sentence covers the case). Both work with stand-in models in the tests.

## Earlier: Groq models (17 and 18 December 2026)

Measured on 17 and 18 December 2026 in a GitHub Codespace (2 CPUs, 8 GB), with `openminion==0.1.27`, Python 3.12.16 and a Groq Free account. The script is `server/checks/probe.py`; `server/checks/setup_groq.sh` (now replaced by `setup_claude.sh`) rebuilt the config. These are single runs, not averages.

### Models
The key can use `openai/gpt-oss-120b`, `openai/gpt-oss-20b` and `qwen/qwen3.8-27b`. Groq reported the model we asked for on every successful call.

OpenMinion's Groq setup preset recommends `llama-3.3-70b-versatile`, which this account cannot use. We set each model ourselves through the agent profile, and OpenMinion stores it as `provider_config_overrides.model`.

### One builder turn (spec in the message, one tool)
| Model | Program submitted | Tokens | Seconds |
| --- | --- | --- | --- |
| gpt-oss-120b | Yes | 4,426 | 15.0 |
| gpt-oss-20b | Yes | 4,075 | 5.6 |
| qwen3.8-27b | Yes, but empty once | 4,808 | 6.6 |

The turn is stopped with `cancel_event` as soon as `submit_program` runs. Without that, one gpt-oss-120b turn used 21,772 tokens and 175 seconds, because the turn went on after the tool had run.

### What we had to change, and why
| What we saw | What we do |
| --- | --- |
| Memory capture is on by default and adds model calls with its own schema. On Groq these failed with `tool_use_failed` | `runtime.memory_enabled = false` for our agents |
| A tool marked only `idempotent=True` was treated as a write and stopped for confirmation (`ENFORCE_SAFE_CONFIRM`) | Our read and submit tools use `min_scope="READ_ONLY"` |
| With `forced_tools`, the main request still went out with `tool_choice: "auto"`. With the spec behind a `read_task` tool, gpt-oss-20b asked for the spec instead of calling the tool | The spec goes in the message. Each agent has one tool to call |
| gpt-oss-20b sometimes wrote its tool call as plain text, or called a tool named `json` | Success means our tool really ran. Otherwise one retry in a new session |
| When the first reply lacks a `freshness` field, OpenMinion makes an extra classifier call. On Groq this often failed `tool_use_failed` | Accepted: it costs about 700 tokens and does not stop the turn |
| Retries on `429` came less than a second apart, ignoring Groq's "try again in" time | Our limiter spaces turns per model. Profile retries set to 3 with a 15 second backoff |
| Qwen once submitted an empty program | The submit tool rejects empty code and asks again |

### Approval
`propose_edit` declared `dangerous=True` stopped for the `approval_callback`, which received the tool name and the `before` and `after` arguments.
- Refused: the tool did not run. OpenMinion replied "Confirmation denied. The action was not run."
- Allowed: the tool ran.

### Memory and secrets
- Peak memory of one Python process running a turn: 174 MB.
- After every run, no file under the OpenMinion folders or the home folder contained the key.

## Not yet tested
- `subagent` delegation. It is P1 in the plan and is left out of version 1.
- Whether the issues listed in PRD section 7.2 are the causes of what we saw. We have not read each issue in full yet, so none is named here.

# Anceps: Product Requirements

**Tagline:** Find out how many ways your spec can be read.

*Anceps* (AN-seps) is Latin for "two-headed, could go either way". In poetry it names a syllable that can be read as long or short, and it is marked with ×. That mark is our logo.

| | |
| --- | --- |
| Event | Cortensor Hackathon #5 (DoraHacks 2418) |
| Deadline | 19 December 2026, 08:59 UTC+1 (18 December, 23:59 Pacific), as shown on DoraHacks |
| Status | Draft 1, 17 December 2026 |
| Runtime | OpenMinion Python SDK, pinned to `openminion==0.1.27` |
| Models | Groq, Free plan |
| Public app | Web app on Vercel, server on Render |
| Built in | GitHub Codespaces. Nothing is installed or run on the local PC |
| Licence | MIT |

Priorities: **P0** must ship. **P1** ships if P0 is finished and filmed. **P2** is for after the hackathon.

---

## 1. Summary

Two good developers can read the same spec and build different things. Nobody notices until customers do. Anceps makes it happen early, on purpose.

1. Four **builder agents**, on different models and unable to see each other, each write a program from the same spec.
2. A **prober agent** writes test inputs, aiming at the edges of the rules.
3. Ordinary code runs every program on every input and compares the answers.
4. Where the programs disagree, a **reader agent** finds the sentence responsible and explains each reading.
5. You choose what you meant. An **editor agent** rewrites the sentence, and you approve the change.
6. Four new builders start again from the corrected spec, to check that they now agree.

The key claim, "these programs give different answers", is proved by running them. It is not a model's opinion.

## 2. Problem and users

| User | Their problem | What Anceps gives them |
| --- | --- | --- |
| Agent builder (primary) | Hands a spec to a coding agent and gets a confident wrong guess | The unclear sentences, before any real code is written |
| Product manager or founder | Believes the rules are clear | A concrete case: "this customer pays $43.20 or $43.70, which?" |
| Cortensor builder | Wants to know how much models differ | Differences in behaviour between models on one task |

## 3. Goals and non-goals

**Goals**
- G1. Complete one full loop with real Groq models: build, probe, compare, explain, fix, recheck.
- G2. Prove every reported split with an input and the different outputs.
- G3. Use OpenMinion for every model call.
- G4. Let anyone try it on the public site with their own spec, and always offer a recorded run.
- G5. Produce specific, reproducible feedback on OpenMinion.

**Non-goals**
- Writing production code. The programs are disposable evidence.
- Specs that need a network, files, a clock, randomness or a user interface. Version 1 handles rules that turn one input into one output.
- Proving that a spec is unambiguous. Models share habits and can agree on the same wrong reading. The app says "no splits found on 60 inputs", never "your spec is clear".
- Accounts, teams or payments.

## 4. Prior work and what is different

We must credit these in the README.

| Work | What it does | How Anceps differs |
| --- | --- | --- |
| [ClarifyGPT](https://arxiv.org/abs/2310.10996) (FSE 2024) | Samples several solutions, compares their outputs, and asks a question when they differ, in order to generate better code | The product is the corrected **spec**. Anceps names the sentence, uses different models, and rechecks the fix with new builders |
| N-version programming and differential testing | Run independent versions and compare | Here the disagreement points at the text, not at a faulty version |

Closest Hackathon #5 entries: MinionTest (#141) writes tests from docstrings, and SpecDrift (#148) compares API contracts with code. From their descriptions, neither builds one spec several times to find unclear wording.

## 5. The core loop

```text
 Spec + worked examples
        |
 [0] Framer names the input and output fields -> you confirm
        |
 [1] Four builders, separate sessions -> four programs
        |
 [2] Prober writes inputs; code adds edge variations
        |
 [3] Code runs every program on every input -> groups the answers
        |
        +-- all agree --> report
        |
 [4] Reader explains up to three splits: sentence, readings, question
        |
 [5] You pick a reading, or write your own
        |
 [6] Editor proposes new wording -> you approve or reject
        |
 [7] Round 2: new builders, old inputs plus new ones -> report
```

### 5.1 Rules that keep the result honest
1. Builders never see each other's programs, the test inputs or any earlier finding.
2. Round 2 builders see only the corrected spec. They are not told what changed.
3. A program that fails one of your worked examples is set aside as broken. At least three working programs are needed for a result.
4. Code checks that the sentence quoted by the reader appears word for word in the spec. A false quote is rejected.
5. Each split has a kind: `unclear` (the text allows both), `silent` (the text does not cover it) or `mistake` (a program simply got it wrong). Mistakes are shown but not counted as spec problems.
6. After a fix, code checks that the new programs give **your** chosen answer on the input that caused the split.
7. The report always shows how many programs and inputs were used.

### 5.2 From raw differences to useful splits
Sixty inputs can show the same problem twenty times, so code does this before any model is asked:
- **Group** inputs by which programs agree with which. Each pattern is one possible split.
- **Shrink** each group to its simplest input, by removing items and lowering numbers while the split remains.
- **Rank** by how many inputs are affected, then by how evenly the programs divide.
- Send the top three to the reader.

### 5.3 Comparing answers
Outputs are compared as JSON with sorted keys. Money is in whole cents, so decimal rounding cannot create false splits. A crash or timeout counts as its own answer.

## 6. Agents

| Agent | Model | Session | Tools | Returns |
| --- | --- | --- | --- | --- |
| Framer | `openai/gpt-oss-20b` | New | `read_spec`, `submit_contract` | Input and output fields, with types and limits |
| Builder A | `openai/gpt-oss-120b` | New each round | `read_task`, `submit_program` | Program and the assumptions it made |
| Builders B and D | `openai/gpt-oss-20b` | New each round, separate | Same | Same |
| Builder C | `qwen/qwen3.8-27b` | New each round | Same | Same |
| Prober | `qwen/qwen3.8-27b` | New each round | `read_task`, `submit_inputs` | 12 inputs, each with a reason |
| Reader | `openai/gpt-oss-120b` | One per run | `read_spec`, `read_split`, `submit_finding` | Quote, kind, readings, question |
| Editor | `openai/gpt-oss-120b` | One per run | `read_spec`, `read_choices`, `propose_edit` | Replacement wording |

- The framer must not settle any unclear rule. It only names fields. You confirm its work before builders start.
- Groq lists the Qwen model as a preview that can be withdrawn at short notice. If it fails, its work moves to `gpt-oss-120b`, and the report says so.
- Do not use the Llama 3 models. Groq's deprecation page gives an August 2026 shutdown for free accounts, and OpenMinion's Groq preset still recommends one (#1019).

## 7. OpenMinion design

### 7.1 Building blocks used

| Block | Where it matters | Priority |
| --- | --- | --- |
| `Agent` execution | Every role | P0 |
| Custom `@tool` functions and `forced_tools` | All input and output | P0 |
| Several models | Builders on three models through agent profiles | P0 |
| Sessions | Isolated builders, continuous reader and editor | P0 |
| Approvals (`approval_callback`) | The spec cannot change without your approval | P0 |
| Errors (`ProviderError`, `TurnTimeoutError`) | Clear recovery in the app | P0 |
| Diagnostics (`doctor`, run stats) | Setup check and usage panel | P0 |
| Delegation (`subagent`) | Run builders as bounded children with limited tools | P0 if Phase 3 proves it reliable, otherwise P1 |
| Memory | Remember house decisions, such as "day 30 counts", for later specs | P1 |
| Cortensor Portal | Add a builder on a Cortensor model, if we get access | P1 |

### 7.2 Known problems and our design response
These are open issues in `openminion/openminion` as of 17 December 2026, taken from their titles and from other entrants' reports. Read each in full, and reproduce it on 0.1.27, before mentioning it in our findings.

| Issue | Effect on Anceps | Design response |
| --- | --- | --- |
| #853, #1024: `output_type` does not send the schema | Invalid replies | Agents return data through typed `submit_*` tools |
| #1074: a request with no tools can be about 11,000 tokens | Exceeds 8,000 tokens a minute | Every agent has a tool. Measure request size first |
| #1129: long documents in the prompt fail checks | Failed turns | The spec is read through a tool |
| #1087, #1116: structured tool arguments can be changed or rejected | Broken inputs or contracts | Accept text or an object, then validate it ourselves |
| #1150: a tool that raises is run a second time | Duplicate submissions | Tools never raise. They return `{"ok": false, "error": ...}` and ignore repeats |
| #1131: `@tool` fails on instance methods | Broken tools | Use plain functions |
| #1075: an unsupported per-agent `model` key is dropped silently | Every builder could run on one model, which would ruin the result | Use `provider_config_overrides.model`, and check the model name reported for each run |
| #883, #1178: approvals conflict with `output_type` | Lost approvals | Do not combine them |
| #1230, #718: Groq can reject calls with `tool_use_failed` | Failed turn | One retry in a new session, then a clear error with a Retry button |
| #719: a turn can end with "Please restate the current task" | A completed turn with no result | Success means the `submit_*` tool ran |
| #1020: errors can include the Groq organisation ID | Private data on screen | Remove `org_...` values before logging or display |

### 7.3 Approval flow
`propose_edit` is declared `dangerous=True`, so OpenMinion should pause before running it. The approval callback sends the old and new wording to the app and waits. Approve applies the edit. Reject returns your note to the editor for one more try. No decision within 10 minutes means no. Phase 3 must confirm that the pause really happens.

### 7.4 Wrapper
All SDK calls go through one function, `run_role(role, prompt, tools, session_id)`. It handles timeouts, the single retry, redaction, usage and events. Tests replace only this function.

## 8. Running the programs safely

Programs written by a model, from a stranger's spec, must never run on our server.

- Builders write one JavaScript function, `solve(input)`, with no imports.
- It runs in **QuickJS compiled to WebAssembly** (`quickjs-emscripten`, version 0.32.0), inside a Web Worker in the visitor's own browser.
- The sandbox gets no network, storage, page or clock access. Each call has a time limit of 200 ms and a memory limit of 16 MB.
- The browser sends only the results to the server. They affect only that visitor's run.
- The server checks the size and shape of results, and treats them as data.
- The command line uses the same runner package through Node, so both give the same answers.

JavaScript is used because it sandboxes well. The language does not matter to the finding.

If the browser closes during a run, the run waits and continues when the page is opened again.

## 9. Usage budget (Groq Free plan)

Groq's page lists 10 requests a minute, 100 requests a day, 8,000 tokens a minute and 200,000 tokens a day for each of our three models. The page text did not name the plan, but we believe these are the Free limits. They apply to the whole Groq organisation, so extra keys on one account do not help.

Planning estimate for one two-round run, to be replaced by Phase 3 measurements:

| Model | Turns | Which |
| --- | --- | --- |
| `gpt-oss-120b` | 5 | Builder A twice, reader twice, editor once |
| `gpt-oss-20b` | 5 | Framer once, builders B and D twice each |
| `qwen3.8-27b` | 4 | Builder C twice, prober twice |
| **Total** | **14** | |

At 4 requests per turn and 4,000 tokens per request, the busiest model uses about 20 requests and 80,000 tokens. That allows roughly **two runs a day**, and the limit per minute means a run will probably take 10 to 20 minutes plus your thinking time.

**Design rules**
- Specs are limited to 400 words, programs to 80 lines, and no request may exceed 6,000 tokens.
- A limiter tracks each model separately and waits before Groq refuses. Models work in parallel.
- The app shows a countdown during waits.
- Every step is saved, so a run continues after a limit without repeating work.
- Development uses a fake `run_role`. Real calls are kept for Phase 3, one full test and the recording.
- The video may speed up waiting, with an on-screen label saying so.

### 9.1 Ways into the public app

| Way in | Who pays | Limit |
| --- | --- | --- |
| **Watch a real run** | Nobody. It is a recording | Unlimited |
| **Run it live** | Our Groq key | One public run a day. Off until the video is recorded |
| **Use your own Groq key** | The visitor's free Groq account | One run at a time, then a queue |

The app never shows a recording as if it were live.

## 10. Demo spec: Checkout and refunds

Four sentences that sound finished:

> Members get 10% off their order. Orders of $50 or more get $5 off. Discounts are rounded to the nearest cent. A customer who returns an item within 30 days gets back what they paid for it.

**Input:** items (price in cents, quantity), whether the customer is a member, and one returned item with the number of days since purchase.
**Output:** `paid_cents` and `refund_cents`.

| Gap we expect | Possible readings |
| --- | --- |
| Discount order | 10% first, or $5 first |
| The $50 test | Before or after the member discount |
| Rounding | Each item, or the whole order |
| "Within 30 days" | Day 30 counts, or it does not |
| "What they paid for it" | Full price, or a share of the discounts |
| Returned quantity | One unit, or the whole line |

One worked example accompanies the spec: a non-member buys one $20 item and returns it after 5 days, so they pay $20.00 and get $20.00 back. Every reading above agrees with it.

We wrote this spec knowing it has gaps, and the app and video must say so. Results come from the models and are not scripted. The landing page shows only splits from a real run.

P1: a small check set with three specs that have known gaps and one written to be clear, reporting gaps found and false alarms.

## 11. App

### 11.1 Landing page (`/`) P0

| Section | Content |
| --- | --- |
| Hero | Headline: "Your spec says one thing. Four agents heard different things." Buttons: **Test a spec** and **Watch a real run** |
| The split | One sentence from the demo spec that opens into its readings, each with a different amount to pay |
| How it works | Build, compare, choose, recheck |
| Proof | Splits before and after from the recorded run, with the number of programs and inputs. Empty until a real run exists |
| Why trust it | Programs are run, quotes are checked, fixes are retested |
| Limits | What "no splits found" does and does not mean |
| Built with | OpenMinion 0.1 and Groq, the source, the findings, and credit to ClarifyGPT |

### 11.2 New test (`/new`) P0
- A large text box for the spec with a word count, and a button to load the demo spec.
- One to three worked examples in plain words.
- A choice of shared run, own Groq key or recording, with reasons when one is unavailable.
- The framer's fields, to confirm or edit before building starts.
- A plain message while the free server wakes up, which can take about a minute.

### 11.3 Workbench (`/run/:id`) P0

| Area | Shows |
| --- | --- |
| Left: the spec | The text, with unclear sentences marked. Select a mark to open its split |
| Centre: the split | The simplest input in plain words, each different answer, the reading behind it, and the question with choices |
| Right: the builders | Four cards with model, status, assumptions and program. Cards that agree are grouped |

A top bar shows the step, the round, splits open and settled, and usage. Edits appear as a clear before and after with Approve and Reject. On a phone the three areas become tabs.

### 11.4 Report (`/run/:id/report`) P0
- The corrected spec, to copy or download.
- Splits in round 1 and round 2, with programs and inputs used.
- Each split: sentence, input, answers, your choice, and whether the fix held.
- Splits that remain or are new, shown as clearly as those settled.
- Programs set aside and why, models used and total usage.

### 11.5 Replay (`/replay`) P0
Plays a recorded run through the same screens, with no key and no server. It is labelled "Recorded run" with the date, models and SDK version. Controls: play, pause, next step, speed.

### 11.6 States and accessibility P0
- Every wait says what is happening. Every error says what failed and what to do next.
- Keyboard use, visible focus, WCAG AA contrast, and reduced motion.
- Readings are marked by letter and line style as well as colour.
- Works from 360 pixels wide.

### 11.7 Look and voice
The design borrows from scholarly editions, where a disputed line carries its variants in the margin. Cool white page, near-black ink, and two strong reading colours, cobalt and vermilion, used only for meaning. A serif for the spec, a plain sans-serif for controls, monospace for inputs and programs. The × mark appears wherever a sentence splits. The main motion is one line of text separating into its readings. No gradients, glowing shapes or robot pictures. Text is short and plain.

## 12. Technical design

### 12.1 Stack

| Layer | Choice |
| --- | --- |
| Agents | `openminion==0.1.27`, Python 3.12 |
| Server | FastAPI with Uvicorn, on Render's free service |
| Live updates | Server-sent events, read with `fetch` |
| Storage | SQLite |
| Web app | React, Vite and TypeScript, on Vercel |
| Styling | Vanilla CSS, with variables in `tokens.css` and one file per component |
| Program runner | TypeScript package around `quickjs-emscripten` |
| Tests | pytest for the server, Vitest for the runner and grouping |

### 12.2 Structure

```text
anceps/
  .devcontainer/devcontainer.json
  web/src/            landing, new, run, report, replay, styles/tokens.css, types.ts
  runner/src/         sandbox, compare, group, shrink (shared by browser and CLI)
  server/anceps/
    runner_sdk.py     run_role wrapper around OpenMinion
    roles.py          instructions and tools for each agent
    loop.py           the state machine
    guards.py         quote check, limits, redaction
    limiter.py        Groq limits, daily public run, queue
    worker.py         one separate process per run
    store.py          SQLite and event log
    api.py            FastAPI routes
    cli.py            doctor, run and export commands
  server/tests/
  specs/checkout/     spec, example, contract
  recordings/
  docs/               BUILDING_BLOCKS_TESTED.md, WHAT_WE_LEARNED.md, SDK_WORKFLOW.md
  render.yaml  README.md  STATUS.md  RELEASE.md  LICENSE
```

### 12.3 Run states
`created → framing → confirm_fields → building → probing → executing → reading → choosing → editing → approving → (building, round 2) → done`, plus `paused` and `failed`. A failed run keeps its last good state.

### 12.4 Stored data

| Table | Main fields |
| --- | --- |
| `runs` | id, token hash, state, round, contract, SDK version, created |
| `specs` | run, version, text, status, note |
| `programs` | run, round, builder, model, code, assumptions, status |
| `inputs` | run, round, value, source (`prober` or `code`), reason |
| `results` | program, input, output, error, time |
| `splits` | run, round, input, groups, quote, kind, readings, question, choice, held |
| `events` | run, number, time, type, data. Feeds live updates and replay |
| `usage` | run, role, model, requests, tokens, duration |

Where the SDK does not report a value, the app shows "not reported".

### 12.5 API

| Method and path | Purpose |
| --- | --- |
| `GET /api/health` | Server, SDK version, and whether a key is present (never its value) |
| `GET /api/capacity` | Shared run available, queue length, next reset |
| `POST /api/runs` | Start a run. Returns a secret run token |
| `GET /api/runs/{id}` | Current state |
| `GET /api/runs/{id}/events` | Live events, resumable from a number |
| `POST /api/runs/{id}/contract` | Confirm the fields |
| `POST /api/runs/{id}/results` | Results and splits from the browser |
| `POST /api/runs/{id}/choices` | Your reading for each split |
| `POST /api/runs/{id}/decision` | Approve or reject an edit |
| `POST /api/runs/{id}/resume` | Continue after a pause or failure |
| `GET /api/runs/{id}/recording` | Export the replay file |

Every run request needs its token, so visitors cannot read or control each other's runs.

### 12.6 Workers and hosting
- Each live run is a separate process with its own OpenMinion data folder and environment. This keeps keys and sessions apart.
- One run is active at a time and up to three wait. After 15 minutes of waiting for a person, a run pauses and gives up its place.
- Phase 3 must measure OpenMinion's memory use on Render's free service. If it does not fit, we choose a paid service or another host then.
- Render's free service sleeps when idle and loses local files on restart. The browser keeps the events and offers the corrected spec for download.

### 12.7 Security
- Our key is a Codespaces secret and a Render variable named `GROQ_API_KEY`. It is never committed, logged, sent to the browser or shown in the video.
- A visitor's key travels over HTTPS, stays in memory for that run and is then dropped. It is never written to disk, logs, events or recordings. The app says so beside the field and suggests a temporary key.
- Phase 3 must check whether OpenMinion writes the key into its own files. If it does, the worker deletes its folder when the run ends.
- Visitors cannot choose the provider address. The server sends keys only to Groq.
- Spec text and programs are treated as data and shown as text, never as HTML. Agents have only the tools in section 6, so a malicious spec has nothing to misuse.
- The server accepts browser requests only from our own address and limits each visitor's requests.
- The app states that specs are sent to Groq, and asks people not to paste confidential text.

## 13. Tests

| Test | Priority |
| --- | --- |
| Sandbox: endless loop, large memory use, network attempt and crash are all contained | P0 |
| Comparison: key order ignored, crash counted as its own answer | P0 |
| Grouping and shrinking keep the split | P0 |
| False quotes are rejected | P0 |
| Builders always get new sessions, and receive no inputs or findings | P0 |
| Each builder really ran on its assigned model | P0 |
| A rejected edit never changes the spec | P0 |
| Keys and organisation IDs never reach the database, events, logs or recordings | P0 |
| A run cannot be read or changed without its token | P0 |
| Limiter waits correctly and refuses a second shared run on one day | P0 |
| Full loop with a fake `run_role`, including resume | P0 |
| The four example programs written by hand for the demo spec produce the expected splits | P0 |
| One full run on Groq, saved as the recording | P0 |

## 14. Success measures

| Measure | Target |
| --- | --- |
| Full real runs finished | At least 1 recorded, 2 if the limit allows |
| Real splits found in the demo spec | At least 2 of the 6 expected gaps |
| Fixes that hold in round 2 | Reported honestly, whatever the number |
| False quotes shown to users | 0 |
| A stranger can finish a run on the public site | Yes, with their own Groq key |
| Building blocks with a written finding | At least 8 |
| New, reproducible OpenMinion issues reported | At least 1, if we really find one |

If the builders agree on everything, we publish that and try a longer spec. An honest negative result still supports the findings notes, which carry 25% of the judging.

## 15. Build phases

All UI work comes first (Phases 1 and 2). It runs on sample data and needs no server, model or Groq quota.

| Phase | Work | Done when |
| --- | --- | --- |
| 1. UI: foundation and landing | React, Vite and TypeScript setup, `tokens.css`, shared components, landing page, Vercel | The landing page is online and works on phone and desktop |
| 2. UI: the app | New test, workbench, report and replay, with every waiting, error, limit and queue state | A person can click through a whole sample run |
| 3. Prove it | Codespace, Groq setup, three models, request size, approval pause, subagents, memory use, where keys are written | We have measured numbers and know the risky parts work |
| 4. Core loop | Runner package, roles, guards, limiter, state machine, CLI | A full real run finishes in the terminal |
| 5. Connect | API, live updates, browser sandbox, real recording in the replay and landing page | A person can finish a real run in the browser, and no sample data is left |
| 6. Public live runs | Render, workers, run tokens, limits, visitor keys | A stranger can finish a run on the public site |
| 7. Submit | README, notes, video, submission PR, DoraHacks entry | Everything in section 16 is ticked |

**Rules for building the UI first**
- Phase 2 starts by fixing the event format in `web/src/types.ts`. The sample run, the server and the replay all use it.
- Screens using sample data show a "Sample data" label.
- If Phase 3 shows that something works differently, change the format and the screens then.

**If time runs short:** Phase 7 must start while there is still time to submit, even if Phase 6 is unfinished. The public site then offers the replay, and live runs work from the repository. Phases 3 to 5 cannot be skipped, because the rules require a real model-backed run.

**Cut in this order:** P1 items, replay speed controls, phone layout of the workbench, the queue (refuse politely instead), the framer (demo spec only), live updates (use polling). Never cut the sandbox, the quote check, the approval step or round 2.

## 16. Submission checklist

- [ ] Public repository with setup and run steps
- [ ] Short explanation of the SDK workflow
- [ ] One working example with real models
- [ ] Demo video, 1 to 5 minutes
- [ ] Building Blocks Tested note
- [ ] What We Learned note with actionable feedback
- [ ] PR to `cortensor/community-projects` under `apps/anceps`, with `README.md`, `STATUS.md`, `RELEASE.md` and a `PROJECTS.yml` entry
- [ ] DoraHacks project page
- [x] OpenMinion forked and starred
- [ ] OpenMinion cloned
- [ ] OpenMinion and Cortensor followed on GitHub and X
- [ ] AI assistance, prior work and dependencies disclosed

### Video outline (about 2 minutes 30 seconds)
1. 0:00 The four-sentence spec. "Seems clear?"
2. 0:15 Four builders start from the same text.
3. 0:35 One customer, different bills.
4. 1:00 The sentence responsible, and its readings.
5. 1:20 Choose the meaning, approve the new wording.
6. 1:40 New builders, and what happened in round 2.
7. 2:05 Where OpenMinion is used, and what we found.

## 17. Risks

| Risk | Likelihood | Response |
| --- | --- | --- |
| Time runs out | High | Phases, cut list, replay as a fallback |
| Building the UI first delays the real-model test | High | Keep Phases 1 and 2 to P0 screens, then start Phase 3 at once |
| Groq limits stop a run | High | Limiter, separate models, saved steps, few test runs |
| Splits come from bad code, not unclear text | Medium | Worked examples, the `mistake` label, shown reasoning |
| Models share the same reading, so a gap is missed | Medium | Three models, honest wording, stated limits |
| Groq rejects tool calls containing code | Medium | Test in Phase 3. Keep programs short and retry once |
| Approval does not pause as expected | Medium | Test in Phase 3. Otherwise the app holds the edit, and we report it |
| OpenMinion needs more memory than Render's free service has | Unknown | Measure in Phase 3 |
| A visitor's key leaks | Low, but serious | Separate process, memory only, redaction and tests |

## 18. Decisions

| Question | Decision |
| --- | --- |
| Name | Anceps. Not found on npm or PyPI on 17 December 2026. Five small GitHub repositories have it in their names. No trademark check was made |
| Groq plan | Free |
| Web app | React, Vite, TypeScript and vanilla CSS |
| Public access | Fully live, with the limits in section 9.1 |
| Hosting | Vercel and Render. Both accounts are ready |
| Demo spec | Checkout and refunds |
| Order of work | UI first |
| Video | Recorded by the owner with their own voice, after the build |

**Still open**
- Whether we can get a Cortensor Portal key (optional).
- Whether OpenMinion fits on Render's free service (answered by Phase 3).

# Anceps ×

> Find out how many ways your spec can be read.

Two good developers can read the same spec and build different things. Nobody notices until customers do. Anceps makes it happen early, on purpose.

Four builder agents, on different models and unable to see each other, each write a program from the same spec. A prober agent writes test inputs aimed at the edges of the rules. Ordinary code runs every program on every input and compares the answers. Where the programs disagree, a reader agent finds the sentence responsible and explains each reading. You choose what you meant, an editor rewrites the sentence, and you approve the change. Then four new builders start again from the corrected spec to check that they now agree.

The key claim — "these programs give different answers" — is proved by running them. It is not a model's opinion.

## How it works

1. **Spec + worked example** — you paste rules that turn one input into one output, and one case with its right answer.
2. **Build** — four agents write four programs, each on its own model and session.
3. **Probe** — an agent writes test inputs; code adds edge variations.
4. **Compare** — every program runs on every input. Answers are grouped by which programs agree.
5. **Explain** — where answers differ, a reader names the sentence, its readings, and one question.
6. **Choose** — you pick the reading you meant, or write your own sentence.
7. **Edit** — an agent proposes clearer wording; you approve or reject.
8. **Recheck** — four new builders rebuild from the corrected spec and run again on the same inputs.

## Try it

**In the terminal** (real models, about 10 cents per run):

```sh
python3 -m venv .venv && .venv/bin/pip install openminion==0.1.27
(cd runner && npm install)
bash server/checks/setup_claude.sh        # builds the three Claude agents
cd server
../.venv/bin/python -m anceps doctor     # checks the set-up, shows no key
../.venv/bin/python -m anceps run --spec specs/checkout/spec.txt --example specs/checkout/example.txt
../.venv/bin/python -m anceps export --run-id <id> --db run.sqlite --out run.json
```

Use `--auto` to answer the questions from a script instead of typing them. Use `--contract specs/checkout/contract.json` to skip the framer and use a contract written by hand.

**In the browser** — the app is at [ancepss.vercel.app](https://ancepss.vercel.app) and runs on sample data labelled as such. Live runs go through your own Anthropic key (not open yet) or the shared daily run, once the server is deployed ([docs/DEPLOY.md](docs/DEPLOY.md)).

## What it is built on

| Layer | Choice |
| --- | --- |
| Agents | OpenMinion Python SDK (`openminion==0.1.27`), Anthropic Claude |
| Server | FastAPI, SQLite, Render |
| Web app | React, Vite, TypeScript, vanilla CSS, Vercel |
| Program runner | QuickJS in WebAssembly (`quickjs-emscripten 0.32.0`) |
| Tests | pytest (server), Vitest (runner and grouping) |

## Project structure

```
anceps/
  web/src/            landing, new test, workbench, report, replay, live run
  runner/src/         sandbox, compare, shrink (browser and CLI)
  runner/test/        vitest for the runner
  server/anceps/
    runner_sdk.py     run_role wrapper around OpenMinion
    roles.py          instructions and tools for each agent
    loop.py           the state machine
    guards.py         quote check, limits, redaction
    limiter.py        model spend caps
    runs.py           one thread per run, one run at a time
    store.py          SQLite and event log
    bridge.py         calls the QuickJS runner
    api.py            FastAPI routes
    cli.py            doctor, run, export commands
    decisions.py      waiting for a person's answers
    types.py          shared data shapes
  server/checks/      probe.py, setup_claude.sh, drive_api.py
  server/tests/       pytest for the server
  specs/              checkout and library late-fees examples
  docs/               DEPLOY.md, MEASUREMENTS.md
```

## Measured results

Three real two-round runs finished on 18 December 2026 (single runs, not averages):

| Spec | Result | Cost |
| --- | --- | --- |
| Checkout and refunds | One split, called a "mistake" | about $0.09 |
| Checkout and refunds (hand contract) | All four programs agreed | about $0.04 |
| Library late fees | One "unclear" split; the fix held in round 2 | about $0.12 |

See [docs/MEASUREMENTS.md](docs/MEASUREMENTS.md) for model timings, tokens, and what we changed because of it.

> **Warning:** "No splits found" does not mean your spec is clear. Models can share the same wrong reading. Anceps says "no splits found on 60 inputs", never "your spec is clear."

## Prior work

[ClarifyGPT](https://arxiv.org/abs/2310.10996) samples several solutions and asks a question when they differ. In Anceps the product is the corrected spec: it names the sentence, uses different models, and rechecks the fix with new builders. The comparison idea also comes from N-version programming and differential testing.

Built with help from AI coding tools. [OpenMinion](https://github.com/openminion/openminion) is forked and starred.

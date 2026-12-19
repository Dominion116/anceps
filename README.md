<div align="center">
  <img src="web/public/icon-512.png" width="96" alt="Anceps logo: a white serif letter A on black, with a small blue square" />

  <h1>Anceps</h1>

  <p><strong>Find out how many ways your spec can be read.</strong></p>

  <p>
    <a href="https://ancepss.vercel.app">Live site</a> ·
    <a href="https://ancepss.vercel.app/docs/overview">Docs</a> ·
    <a href="JUDGES.md">For judges</a> ·
    <a href="docs/MEASUREMENTS.md">What we measured</a> ·
    <a href="https://youtu.be/7Tfvy8oedro">Demo video</a> ·
    <a href="docs/BUILDING-BLOCKS.md">Building blocks tested</a> ·
    <a href="docs/WHAT-WE-LEARNED.md">What we learned</a> ·
    <a href="PRD.md">Plan</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/licence-MIT-blue" alt="MIT licence" />
    <img src="https://img.shields.io/badge/python-3.11%2B-3776ab" alt="Python 3.11 or newer" />
    <img src="https://img.shields.io/badge/node-24-339933" alt="Node 24" />
    <img src="https://img.shields.io/badge/built%20for-Cortensor%20Hackathon%20%235-111111" alt="Built for Cortensor Hackathon 5" />
  </p>
</div>

Two good developers can read the same spec and build different things. Nobody notices until a customer does. Anceps makes it happen early, on purpose.

Four AI agents each write a small program from your spec, alone. Ordinary code runs every program on the same inputs and compares the answers. Where they differ, the spec was open to more than one reading, and Anceps finds the sentence responsible. You say what you meant, approve new wording, and four fresh agents rebuild from the corrected spec to check that they now agree.

The key claim, "these programs give different answers", is proved by running them. It is not a model's opinion.

> [!NOTE]
> Anceps is a hackathon project and a work in progress. The loop runs end to end from the terminal and through the website, and real runs have finished. See [what we measured](docs/MEASUREMENTS.md), including the runs that found nothing.

## How it works

```mermaid
flowchart LR
  S["Spec + worked example"] --> F["Framer<br/>names the fields"]
  F --> B["4 builders<br/>alone, one program each"]
  P["Prober<br/>test inputs"] --> R
  B --> R["Code runs every program<br/>on every input"]
  R -->|all agree| D["Report"]
  R -->|differ| X["Reader<br/>sentence + readings"]
  X --> C["You choose<br/>what you meant"]
  C --> E["Editor<br/>new wording"]
  E --> A["You approve"]
  A --> B2["4 new builders<br/>corrected spec only"]
  B2 --> D
```

- **Builders never see each other's programs, the test inputs or any earlier finding.** Round two builders see only the corrected spec.
- **Code does the comparing, grouping, shrinking and checking.** Models only write programs and explain. A quoted sentence must appear in your spec word for word, or it is refused.
- **The spec changes only when you approve an edit.**
- **A program that fails your worked example is set aside.** At least three working programs are needed for a result.
- **Model-written programs run only in a sandbox**: QuickJS compiled to WebAssembly, with no network, storage or clock, 200 ms and 16 MB a call.

## Quick start

### How to test it in the browser

Use the sample spec that is already in the app. It is a short library late-fees rule, and in our real runs it showed one to three splits.

1. Open [ancepss.vercel.app](https://ancepss.vercel.app) and choose **Test a spec**.
2. Choose **Load the sample spec**. This fills in the spec and one worked example.
3. Choose **Start the live run**. Four builders on different Claude models each write a program from the spec, and the app runs all four on the same test inputs. A run takes a few minutes.
4. Open each **split** in the middle column. It shows the simplest input where the programs disagree, the two different answers, and which builders gave each one.
5. Pick the reading you meant, or choose **Neither** and write your own. Approve or reject the new wording the editor proposes.
6. Round 2 uses new builders on the corrected spec and checks that your chosen answer now holds. Read the report at the end.

Things to know:
- A real run uses Claude models paid for by us, so there is **one run a day for everyone**. If it says the run is taken or not open, try again later.
- The server runs on Render's free plan and may sleep when idle. The first request after that can take about a minute while it wakes up.
- A run can find fewer splits than we saw, or none. "No splits found" means these four models read the spec the same way. It does not prove the spec is clear.
- Do not paste anything confidential. Specs are sent to Anthropic's Claude models.

### In the terminal

You need Python 3.11 or newer, Node 24 and an [Anthropic API key](https://console.anthropic.com). A GitHub Codespace on this repository has the tools ready.

```sh
python3 -m venv .venv && .venv/bin/pip install -r server/requirements.txt
(cd runner && npm install)
export ANTHROPIC_API_KEY=...          # read from the environment, never written to a file
bash server/checks/setup_claude.sh    # builds the three agents

cd server
../.venv/bin/python -m anceps doctor  # checks the set-up, never shows the key
../.venv/bin/python -m anceps run \
  --spec ../specs/late-fees/spec.txt \
  --example ../specs/late-fees/example.txt \
  --db run.sqlite
```

The run asks you which reading you meant and whether to approve each new wording. It costs between 4 and 12 cents in our runs, and stops by itself at a $5 spend limit.

| Option | Meaning |
| --- | --- |
| `--auto` | Answer every question from a script. The result says so. |
| `--contract FILE` | Use a contract you wrote and skip the framer. See `specs/checkout/contract.json`. |
| `resume --run-id ID` | Carry on a run that stopped, without repeating paid work. |
| `export --run-id ID --out FILE` | Write the run's events to JSON, in the format the website uses. |

Every command and setting is in the [command line docs](https://ancepss.vercel.app/docs/command-line).

## Models

| Job | Model |
| --- | --- |
| Builder A, reader, editor | Claude Sonnet 5.5 |
| Builders B and D, framer, prober | Claude Haiku 5.5 |
| Builder C | Claude Haiku 4.5 |

Each call reads the model name from the provider's reply and stops the run if it is not the one the job was given.

> [!IMPORTANT]
> All three models come from one company and can share a blind spot. Anceps says "no splits found on 60 inputs", never "your spec is clear".

## What we measured

Real runs against Claude, with the questions answered by a script (`--auto` or a test driver). Single runs, not averages.

| Spec | Result |
| --- | --- |
| Checkout and refunds | One split, called a "mistake" by the reader. About $0.09. |
| Checkout and refunds, hand-written contract | All four programs agreed on all 60 inputs. No split. About $0.04. |
| Library late fees | One "unclear" split. The fix held in round 2. About $0.12. |
| Library late fees, through the API | Three "unclear" splits. All three fixes held. |
| Library late fees, on the deployed server | Two "unclear" splits. One fix held and one did not. Round 2 found two new splits. |

Two things stand out. The checkout spec, written with gaps in mind, mostly did not split, so a gap you expect is not a gap you will see. And the same spec found one split in one run and three in another. Details, timings and the problems we hit are in [docs/MEASUREMENTS.md](docs/MEASUREMENTS.md).

## Project structure

```text
runner/       QuickJS sandbox, answer comparison, grouping and shrinking (TypeScript)
server/
  anceps/     the loop, the agents' roles and tools, limiter, store, API and CLI (Python)
  checks/     setup script, request probe, and a script that plays a person over HTTP
  tests/      pytest
web/          the website: React, Vite, TypeScript, vanilla CSS
specs/        the two example specs, with a hand-written contract for the checkout one
docs/         MEASUREMENTS.md and DEPLOY.md
tools/images/ makes the favicon set and the share image
```

| Layer | Choice |
| --- | --- |
| Agents | [OpenMinion](https://github.com/openminion/openminion) Python SDK, `openminion==0.1.27` |
| Server | FastAPI and SQLite, on Render |
| Website | React 19, Vite, TypeScript, on Vercel |
| Program runner | `quickjs-emscripten` 0.32.0 |

## Development

```sh
(cd runner && npx tsc --noEmit && npx vitest run)     # sandbox, comparison, grouping, shrinking
(cd server && ../.venv/bin/python -m pytest -q)       # loop, roles, limiter, store, API
(cd web && npm install && npm run build)              # typecheck, tests, build, per-page HTML
```

The server and runner tests use stand-in models, so they cost nothing and need no key. They do run the real sandbox, so they need Node and `npm install` in `runner`. To put the server online, see [docs/DEPLOY.md](docs/DEPLOY.md).

> [!WARNING]
> Never put an API key in a file in this repository, an issue or a chat. The tools read `ANTHROPIC_API_KEY` from the environment and strip anything that looks like a key before storing or exporting text.

## Prior work

Running independent versions of a program and comparing their answers is an old idea from N-version programming and differential testing. There the disagreement points at a faulty version. Anceps aims it at the spec: the product is the corrected spec, it names the sentence responsible, it uses models of different sizes, and it rechecks the fix with new builders.

## AI assistance

This project was built with help from AI coding tools.

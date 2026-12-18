# Anceps

**Find out how many ways your spec can be read.**

Two good developers can read the same spec and build different things. Anceps makes that happen early, on purpose.

1. Four agents each build a small program from the same spec, without seeing each other.
2. Ordinary code runs every program on the same inputs and compares the answers.
3. Where the answers differ, an agent finds the sentence responsible and explains each reading.
4. You choose what you meant, and approve the new wording.
5. Four new agents rebuild from the corrected spec, to check that they now agree.

## Status

Work in progress for Cortensor Hackathon #5. The web app is at [ancepss.vercel.app](https://ancepss.vercel.app) and currently runs on sample data written by hand, labelled as such. The core loop works from the terminal, and the web app is connected to it through a server: real two-round runs have finished (see [docs/MEASUREMENTS.md](docs/MEASUREMENTS.md)). Live runs on the public site are switched off until the server is deployed ([docs/DEPLOY.md](docs/DEPLOY.md)). See [PRD.md](PRD.md) for the full plan.

## Try it in the terminal

You need Python 3.11 or newer, Node 24 and an Anthropic API key in `ANTHROPIC_API_KEY`. A GitHub Codespace has the set-up ready.

```sh
python3 -m venv .venv && .venv/bin/pip install openminion==0.1.27
(cd runner && npm install)
bash server/checks/setup_claude.sh          # builds the three agents
cd server
../.venv/bin/python -m anceps doctor         # checks the set-up, shows no key
../.venv/bin/python -m anceps run --spec ../specs/late-fees/spec.txt --example ../specs/late-fees/example.txt --db run.sqlite
../.venv/bin/python -m anceps export --run-id <id> --db run.sqlite --out run.json
```

The run asks you which reading you meant and whether to approve each new wording. `--auto` answers from a script instead, and the result says so. A run costs about 10 cents. `--contract specs/checkout/contract.json` skips the framer and uses a contract written by hand.

## What it is built on

- Agents: [OpenMinion](https://github.com/openminion/openminion) Python SDK (`openminion==0.1.27`), with three Claude models from Anthropic (Sonnet 5.5, Haiku 5.5 and Haiku 4.5)
- Server: FastAPI and SQLite, on Render
- Web app: React, Vite, TypeScript and vanilla CSS
- Programs written by a model run only inside a QuickJS sandbox, never directly on the server

## Prior work

[ClarifyGPT](https://arxiv.org/abs/2310.10996) had a similar core idea: sample several solutions, compare their outputs, and ask a question when they differ, in order to generate better code. In Anceps the product is the corrected spec. It names the sentence responsible, uses different models, and rechecks the fix with new builders.

Running independent versions and comparing them also comes from N-version programming and differential testing.

## AI assistance

This project is built with help from AI coding tools.

## Licence

[MIT](LICENSE)

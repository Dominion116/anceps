# Anceps: rules for every session

Read `PRD.md` in full before doing anything. It is the source of truth. Where this file and the PRD differ, this file records the later decision.

## Deadline
19 December 2026, 08:59 UTC+1. Check the current time at the start of each phase and tell the owner how long is left. If running late, follow the cut list in PRD section 15.

## Decisions already made (do not reopen)
- Name: Anceps. Demo spec: checkout and refunds.
- Agents: Python with `openminion==0.1.27`, on Anthropic's Claude API (decided 18 Dec 2026; replaces Groq in the PRD). Builder A: `claude-sonnet-5-5`. Builders B and D: `claude-haiku-5-5`. Builder C: `claude-haiku-4-5`. Reader and editor: Sonnet 5.5. Prober and framer: Haiku 5.5. The owner has a $40 promotional credit and no payment method, so spending stops when it runs out.
- Server: FastAPI and SQLite on Render. Web app: React, Vite, TypeScript and vanilla CSS on Vercel (root directory `web`).
- The public app is fully live, with the limits in PRD section 9.1.
- Live updates use long polling, not server-sent events. Programs run in the QuickJS sandbox on the server, through Node, until the browser Web Worker is built. Live runs are closed until `ANCEPS_LIVE_RUNS=open`. The deploy steps are in `docs/DEPLOY.md`.
- UI first: Phases 1 and 2 use labelled sample data.
- The owner records the demo video after the build. Do not work on it yet.

## Look of the web app (replaces PRD section 11.7)
- Follows the owner's UI sample: light serif headings, square controls, dashed frame lines, black bands, blue pixel panels.
- Colours and type come from the owner's design.md (kept outside this repo). The values in use are in `web/src/styles/tokens.css`. Components never contain raw colour values.
- Images and illustrations are allowed, and some should react to the visitor.
- No visible scroll bars. The landing page has rich motion on existing elements (`web/src/landing/useMotion.ts`), with no endless loops and none under reduced motion.
- Text-only logo for now. On mobile, every navigation item is in a drop-down menu.
- Still from the PRD: two reading colours used only for meaning, readings marked by letter and line style as well as colour, WCAG AA contrast, visible focus, reduced motion, works from 360 pixels wide.

## This PC
- It is slow and has nearly crashed. Never run installs, dev servers, builds, tests or browsers here. Never copy packages into `node_modules`. This overrides the global "reuse before downloading" rule.
- Installs, builds and tests run in GitHub Codespaces or on Vercel.
- The only local check allowed is a TypeScript typecheck with `../Relay/node_modules/typescript/bin/tsc`.
- Python is not installed here. Node is.
- Never guess a package version. Check the npm or PyPI registry.

## Git
- GitHub account: Dominion116. Repo: `Dominion116/anceps`, public.
- Never push to `main` directly. Use a branch named after the work (for example `landing-page`), open a PR, merge with a merge commit (not squash), then delete the branch locally and on GitHub.
- Never use the word "phase" in any name: branches, commits, PR titles and descriptions, files or code.
- Before Phase 3, ask the owner to run `gh auth refresh -h github.com -s codespace`.

## Secrets
- The Anthropic key is a Codespaces secret and a Render variable named `ANTHROPIC_API_KEY`. Never ask for it in chat, and never commit, log or display it.

## Facts already researched
- The submission is a PR to `cortensor/community-projects` under `apps/anceps`, plus a DoraHacks page.
- `openminion/openminion` is forked and starred. Anceps is its own repo and uses the SDK as a package. The rules also ask for a clone: do that in the Codespace.
- PRD section 7.2 lists known OpenMinion bugs, mostly from issue titles. Read an issue in full and reproduce it before mentioning it in our findings.
- Real model calls cost money from the $40 credit. Use a fake `run_role` in development and save real calls. The Groq notes in `docs/MEASUREMENTS.md` are history.
- Credit ClarifyGPT (arxiv.org/abs/2310.10996) in the README and on the landing page.
- Programs written by a model run only in the QuickJS sandbox, never directly on the server.

## How to work
- One PRD phase at a time. At the end, say what was built, what was checked and what is left, then wait for the go-ahead.
- Use simple, plain English, with the owner and in the app.
- Never invent results. The landing page shows no score or split until a real run produces it.

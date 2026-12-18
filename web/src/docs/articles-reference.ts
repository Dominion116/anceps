import type { Article } from '../content/blocks'

export const COMMAND_LINE: Article = {
  slug: 'command-line',
  title: 'Command line',
  summary: 'Every command, option and setting of the terminal tool.',
  blocks: [
    { type: 'h2', id: 'requirements', text: 'Requirements' },
    {
      type: 'ul',
      items: [
        'Python 3.11 or newer, with `openminion==0.1.27`.',
        'Node 24, for the program runner.',
        'An Anthropic API key in `ANTHROPIC_API_KEY`. It is read from the environment by name and is never written to a file, a log or the database.',
      ],
    },

    { type: 'h2', id: 'set-up', text: 'Set up' },
    {
      type: 'code',
      label: 'From the root of the repository',
      text: [
        'python3 -m venv .venv && .venv/bin/pip install openminion==0.1.27',
        '(cd runner && npm install)',
        'bash server/checks/setup_claude.sh',
      ].join('\n'),
    },
    {
      type: 'p',
      text: '`setup_claude.sh` builds an isolated OpenMinion config in `/tmp/om` with three agents: `sonnet`, `haiku` and `haiku45`. It turns off OpenMinion’s memory capture, clears the temperature (Sonnet 5.5 and Haiku 5.5 refuse any value but the default), and sets the output limit to 16,000 tokens so thinking never uses it all up.',
    },
    {
      type: 'note',
      tone: 'note',
      title: 'Run the commands from the server folder',
      text: 'The examples below assume `cd server` and the virtual environment at `../.venv`. `python -m anceps` is the command.',
    },

    { type: 'h2', id: 'doctor', text: 'doctor' },
    {
      type: 'p',
      text: 'Checks the set-up without making any model call. It never prints your key.',
    },
    { type: 'code', label: 'Command', text: '../.venv/bin/python -m anceps doctor' },
    {
      type: 'table',
      caption: 'What doctor checks',
      head: ['Check', 'Passes when'],
      rows: [
        ['python', 'The version is 3.11 or newer.'],
        ['openminion', 'Version 0.1.27 is installed.'],
        ['ANTHROPIC_API_KEY is set', 'A value exists. It is not shown.'],
        ['agent sonnet, haiku, haiku45', 'The agent config names the model it should.'],
        ['runner: contract check', 'The program runner starts and checks the demo contract.'],
        ['runner: sandbox runs a program', 'A tiny program runs inside the sandbox and gives an answer.'],
      ],
    },
    { type: 'p', text: 'It exits with 0 when everything passes and 1 otherwise.' },

    { type: 'h2', id: 'run', text: 'run' },
    { type: 'p', text: 'Tests one spec from the start.' },
    {
      type: 'code',
      label: 'Command',
      text: [
        '../.venv/bin/python -m anceps run \\',
        '  --spec ../specs/late-fees/spec.txt \\',
        '  --example ../specs/late-fees/example.txt \\',
        '  --db run.sqlite',
      ].join('\n'),
    },
    {
      type: 'table',
      caption: 'Options for run',
      head: ['Option', 'Meaning'],
      rows: [
        ['`--spec FILE`', 'Required. A text file with the spec, up to 400 words.'],
        ['`--example FILE`', 'A text file with a worked example. Repeat it for more than one.'],
        ['`--contract FILE`', 'Use this contract and skip the framer. See [Contract files](#contract-files).'],
        ['`--db PATH`', 'Where to keep the run. Default `anceps.sqlite`. Add it to `.gitignore`.'],
        ['`--auto`', 'Answer every question from a script: choose the first reading, approve every edit. The result says so.'],
      ],
    },
    {
      type: 'p',
      text: 'The run prints its id first. Keep it: you need it for `resume` and `export`. Then it asks the questions: confirm the fields, choose a reading for each split, approve or turn down each new wording.',
    },

    { type: 'h2', id: 'resume', text: 'resume' },
    {
      type: 'p',
      text: 'Carries on a run that stopped. Steps already finished are not repeated, so nothing already paid for is paid again.',
    },
    { type: 'code', label: 'Command', text: '../.venv/bin/python -m anceps resume --run-id 80ea29be7f3f --db run.sqlite' },

    { type: 'h2', id: 'export', text: 'export' },
    {
      type: 'p',
      text: 'Writes the run’s events to a JSON file in the format the web app uses, for the replay. It refuses to write if anything in the events looks like a key.',
    },
    {
      type: 'code',
      label: 'Command',
      text: '../.venv/bin/python -m anceps export --run-id 80ea29be7f3f --db run.sqlite --out run.json',
    },

    { type: 'h2', id: 'settings', text: 'Settings' },
    {
      type: 'table',
      caption: 'Environment settings',
      head: ['Name', 'Default', 'Meaning'],
      rows: [
        ['`ANTHROPIC_API_KEY`', 'none', 'Your API key. Required for `run` and `resume`.'],
        ['`ANCEPS_SPEND_CAP_USD`', '`5`', 'The run stops when its estimated spend reaches this many dollars. Set it to an empty string for no limit.'],
        ['`ANCEPS_OM_ROOT`', '`/tmp/om`', 'Where `setup_claude.sh` built the agent config.'],
        ['`ANCEPS_NODE`', '`node`', 'The Node program to use for the runner.'],
      ],
    },

    { type: 'h2', id: 'contract-files', text: 'Contract files' },
    {
      type: 'p',
      text: 'A contract describes the shape of the input and the answer, so code can check every input and every answer. The framer writes one for you. You can write your own and pass it with `--contract`, which also skips the framer. The checkout demo has one in `specs/checkout/contract.json`.',
    },
    {
      type: 'table',
      caption: 'Parts of a contract',
      head: ['Part', 'What it holds'],
      rows: [
        ['`fields`', 'A list of `name`, `side` (`input` or `output`), `type` and `meaning`, in plain words. Builders and the prober read these.'],
        ['`input`', 'The shape of the input. Each part is `integer` (with `min` and `max`), `boolean`, `array` (with `of`, `min_items`, `max_items`), `object` (with `fields`) or `index`, a position in a list next to it.'],
        ['`output`', 'The name of each answer field. Each one is `integer`. Money is in whole cents.'],
        ['`examples`', 'Your worked examples as data: `input` and `output`.'],
      ],
    },
    {
      type: 'code',
      label: 'The smallest useful contract',
      text: [
        '{',
        '  "fields": [',
        '    { "name": "days_late", "side": "input", "type": "Number", "meaning": "Days past the due date" },',
        '    { "name": "fee_cents", "side": "output", "type": "Whole cents", "meaning": "The late fee" }',
        '  ],',
        '  "input": { "type": "object", "fields": { "days_late": { "type": "integer", "min": 0, "max": 365 } } },',
        '  "output": { "fee_cents": "integer" },',
        '  "examples": [ { "input": { "days_late": 0 }, "output": { "fee_cents": 0 } } ]',
        '}',
      ].join('\n'),
    },

    { type: 'h2', id: 'tests', text: 'Running the tests' },
    {
      type: 'code',
      label: 'Runner and server',
      text: ['(cd runner && npx tsc --noEmit && npx vitest run)', '(cd server && ../.venv/bin/python -m pytest -q)'].join('\n'),
    },
    {
      type: 'p',
      text: 'The tests use stand-in models, so they cost nothing. They run the real program runner, so Node and `npm install` in `runner` are needed.',
    },
  ],
}

export const MODELS_AND_COST: Article = {
  slug: 'models-and-cost',
  title: 'Models and cost',
  summary: 'Which model does which job, what a run costs, and how a run is kept from spending too much.',
  blocks: [
    { type: 'h2', id: 'which-models', text: 'Which models' },
    {
      type: 'p',
      text: 'Anceps uses three Claude models from Anthropic. Builders B and D share a model but never a session.',
    },
    {
      type: 'table',
      caption: 'Models by job',
      head: ['Job', 'Model', 'Why'],
      rows: [
        ['Builder A', 'Claude Sonnet 5.5', 'The strongest of the three builders.'],
        ['Builders B and D', 'Claude Haiku 5.5', 'Fast and cheap.'],
        ['Builder C', 'Claude Haiku 4.5', 'An older, different small model, so the builders are not all alike.'],
        ['Reader and editor', 'Claude Sonnet 5.5', 'Explaining and rewording need the most care.'],
        ['Framer and prober', 'Claude Haiku 5.5', 'Their work is checked by code.'],
      ],
    },
    {
      type: 'p',
      text: 'The three models are all from one company. That is a real limit. See [Limits and honesty](/docs/limits#same-family).',
    },
    {
      type: 'note',
      tone: 'note',
      title: 'Checked on every call',
      text: 'The provider’s reply names the model that answered. If it is not the model a job was meant to use, the run stops and says so. A result from the wrong model would not be honest.',
    },

    { type: 'h2', id: 'what-a-run-costs', text: 'What a run costs' },
    {
      type: 'table',
      caption: 'Three real runs, 18 December 2026',
      head: ['Spec', 'Requests', 'Tokens', 'Cost'],
      rows: [
        ['Checkout and refunds, framer-made contract', '15', '78,599', 'about $0.09'],
        ['Checkout and refunds, hand-written contract', '9', '41,468', 'about $0.04'],
        ['Library late fees, both rounds', '26', '119,317', 'about $0.12'],
      ],
    },
    {
      type: 'p',
      text: 'A run that finds nothing is cheaper, because it stops after round one. A run that goes to round two costs more. These are single runs, not averages.',
    },
    {
      type: 'table',
      caption: 'List prices per million tokens',
      head: ['Model', 'Input', 'Output'],
      rows: [
        ['Claude Haiku 5.5', '$0.10', '$0.50'],
        ['Claude Haiku 4.5', '$1.00', '$5.00'],
        ['Claude Sonnet 5.5', '$2.00', '$10.00'],
      ],
    },
    {
      type: 'p',
      text: 'Prices were checked on 18 December 2026 and can change. The cost shown in a run is an estimate from these prices and the token counts the provider reports.',
    },

    { type: 'h2', id: 'spend-limit', text: 'The spend limit' },
    {
      type: 'p',
      text: 'Each run has a spend limit, $5 unless you change it with `ANCEPS_SPEND_CAP_USD`. When the estimate reaches it, the run stops, keeps everything it has done, and says so. You can raise the limit and `resume`.',
    },

    { type: 'h2', id: 'rate-limits', text: 'Rate limits' },
    {
      type: 'p',
      text: 'A limiter tracks requests and tokens for each model over the last minute and waits before the provider would refuse. On our account the provider allows millions of tokens a minute, so the limiter uses a tenth of that and almost never waits. A small account may see waits. A run that waits says so, and nothing is lost.',
    },
  ],
}

export const SAFETY: Article = {
  slug: 'safety',
  title: 'Safety and the sandbox',
  summary: 'Why a program written by a model, from a stranger’s spec, can never harm the machine that runs it.',
  blocks: [
    { type: 'h2', id: 'untrusted-code', text: 'Untrusted code' },
    {
      type: 'p',
      text: 'The builders write programs from whatever spec they are given, and a spec can come from anyone. So the programs are treated as untrusted. They never run directly on the server or on your machine.',
    },

    { type: 'h2', id: 'the-sandbox', text: 'The sandbox' },
    {
      type: 'p',
      text: 'Every program runs in **QuickJS compiled to WebAssembly**, through `quickjs-emscripten`. QuickJS is a small JavaScript engine. In WebAssembly it can only touch what the host gives it, and the host gives it nothing.',
    },
    {
      type: 'table',
      caption: 'Sandbox limits',
      head: ['Limit', 'Value', 'What happens when it is reached'],
      rows: [
        ['Time for one call', '200 ms', 'The program is stopped. It counts as a `timeout` answer.'],
        ['Memory', '16 MB', 'The program is stopped. It counts as a `memory` answer. Reaching the limit can take a few seconds.'],
        ['Stack', '128 KB', 'Endless recursion ends in a `crash` answer.'],
        ['Network, storage, page, process', 'None', '`fetch`, `XMLHttpRequest`, `require`, `process` and `window` do not exist.'],
        ['Clock and randomness', 'None', '`Date` is removed and `Math.random` throws, so a program always gives the same answer.'],
      ],
    },
    {
      type: 'p',
      text: 'Each call runs in a fresh runtime. A program cannot leave anything behind for the next call or for another program.',
    },
    {
      type: 'p',
      text: 'The same runner package is used by the terminal tool, through Node, and will be used by the web app, in a Web Worker in your own browser. Both give the same answers.',
    },

    { type: 'h2', id: 'what-we-test', text: 'What is tested' },
    {
      type: 'ul',
      items: [
        'An endless loop, a memory hog, endless recursion, a crash, a syntax error and an attempt to use the network are each contained.',
        'The sandbox has no network, storage, page, process or clock.',
        'Two calls to the same program share nothing.',
        'A program that gives an answer in the wrong shape is counted as its own answer, not trusted.',
      ],
    },

    { type: 'h2', id: 'secrets', text: 'Keys and secrets' },
    {
      type: 'ul',
      items: [
        'Your API key is read from the environment by name. It is never written to a config file, the database, a log or an export.',
        'Keys, and organisation IDs that providers sometimes put in error messages, are removed from any text before it is stored or shown.',
        'The export command refuses to write a file if it finds anything that looks like a key.',
        'Request records keep only the status, the token counts and the model name. They never keep headers.',
      ],
    },

    { type: 'h2', id: 'approvals', text: 'Approvals' },
    {
      type: 'p',
      text: 'The only thing in a run that can change your spec is an edit, and an edit needs your approval first. The editor’s tool is marked dangerous, so OpenMinion pauses before it runs and asks. If you say no, the tool does not run and the spec stays as it was. Nothing is applied until you say yes.',
    },
    {
      type: 'note',
      tone: 'note',
      title: 'Reporting a problem',
      text: 'If you find a way out of the sandbox or a way to see a key, please open an issue on [the repository](https://github.com/Dominion116/anceps/issues). Do not include a working key.',
    },
  ],
}

export const GLOSSARY: Article = {
  slug: 'glossary',
  title: 'Glossary',
  summary: 'The words Anceps uses, in plain language.',
  blocks: [
    { type: 'h2', id: 'words', text: 'Words' },
    {
      type: 'table',
      caption: 'Glossary',
      head: ['Word', 'Meaning'],
      rows: [
        ['Spec', 'The text you want to test. Sentences that describe rules.'],
        ['Worked example', 'One small case with its answer worked out by hand. Every reasonable reading must agree with it.'],
        ['Contract', 'The fields of the input and the answer, with types and limits. Checked by code.'],
        ['Builder', 'An agent that writes one program from the spec, alone.'],
        ['Program', 'A JavaScript function, `solve(input)`, written by a builder. Run only in the sandbox.'],
        ['Assumption', 'A rule a builder had to guess, written down in plain words when it hands in its program.'],
        ['Prober', 'The agent that writes test inputs for the edges of the spec.'],
        ['Input', 'One case to run the programs on. 60 are used in a run: up to 12 from the prober, the rest from code.'],
        ['Edge variation', 'An input made by code by changing one number or yes-or-no in another input, often to the values in your spec and just either side of them.'],
        ['Split', 'A place where the working programs gave different answers.'],
        ['Reading', 'One way of understanding a sentence. Each split has two or more, marked A, B and so on.'],
        ['Shrinking', 'Making an input simpler while it still shows the same split.'],
        ['Reader', 'The agent that explains a split: the sentence, the readings and the question.'],
        ['Editor', 'The agent that proposes new wording for a sentence.'],
        ['Held', 'After a fix, the new programs all give your chosen answer on the input that caused the split.'],
        ['Set aside', 'A program that failed your worked example, did not run, or was never handed in.'],
        ['Round', 'One full pass of build, probe, run and read. A run has up to two.'],
        ['Sandbox', 'The sealed place where programs run, with no network, storage or clock.'],
        ['OpenMinion', 'The open-source agent runtime Anceps uses to run each agent.'],
      ],
    },
  ],
}

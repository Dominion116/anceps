import type { Article } from '../content/blocks'

export const OVERVIEW: Article = {
  slug: 'overview',
  title: 'Overview',
  summary:
    'Anceps finds the sentences in a spec that can be read two ways, by letting several builders work from it alone and seeing where they disagree.',
  blocks: [
    { type: 'h2', id: 'the-idea', text: 'The idea' },
    {
      type: 'p',
      text: 'Two good developers can read the same spec and build different things. Each one is sure they followed it. Usually the difference only comes out late, in a review, a bug report or a customer complaint.',
    },
    {
      type: 'p',
      text: 'Anceps makes that happen early and on purpose. Four AI builders each write a small program from the same spec. They work alone, so none of them can copy another. Ordinary code then runs all four programs on the same inputs. Where the answers differ, the spec was open to more than one reading.',
    },
    {
      type: 'p',
      text: 'The name is Latin for “two-headed, could go either way”. Say it AN-seps.',
    },

    { type: 'h2', id: 'what-you-get', text: 'What you get' },
    {
      type: 'ul',
      items: [
        '**The sentence responsible**, quoted word for word from your spec. Code checks the quote, so it cannot be made up.',
        '**The readings**, side by side. Each one says which programs followed it and what answer it gives for a small input you can check by hand.',
        '**One plain question** for you to answer: which reading did you mean?',
        '**New wording** for that sentence, which you approve or turn down.',
        '**A second round**: four new builders work from the corrected spec alone, and code checks that they now give your answer.',
      ],
    },

    { type: 'h2', id: 'when-it-helps', text: 'When it helps' },
    {
      type: 'p',
      text: 'Anceps works best on a spec whose rules can be written as a function: some data goes in, an answer comes out. Pricing and discount rules, refund and fee policies, eligibility rules, scheduling rules and validation rules all fit.',
    },
    {
      type: 'p',
      text: 'It is a way to check a spec before people build from it. It does not replace talking to the people who wrote it.',
    },

    { type: 'h2', id: 'what-it-is-not', text: 'What it is not' },
    {
      type: 'ul',
      items: [
        'It does not tell you your spec is correct. It tells you where builders disagreed.',
        'It does not prove that a spec is clear. If no split is found, that only means these builders agreed on these inputs. See [Limits and honesty](/docs/limits).',
        'It does not write your product. The programs it builds exist only to be compared, and they run inside a sandbox, not on any server.',
      ],
    },
    {
      type: 'note',
      tone: 'note',
      title: 'Where Anceps comes from',
      text: 'The core idea, compare what independent programs do and look at where they differ, is an old one from N-version programming and differential testing. There the disagreement points at a faulty version. Here it points at the spec: the product is the corrected spec, Anceps names the sentence responsible, it uses models of different sizes, and it rechecks the fix with new builders.',
    },

    { type: 'h2', id: 'what-works-today', text: 'What works today' },
    {
      type: 'table',
      caption: 'What works today',
      head: ['Part', 'State'],
      rows: [
        ['The loop, from the terminal', 'Works. Real runs have finished. See [Command line](/docs/command-line).'],
        ['The web app', 'Shows a hand-written sample run, labelled as a sample. It is connected to the loop through the server, but live runs are switched off.'],
        ['Live runs on the public site', 'Built, and not open yet. One a day for everyone, when they open.'],
        ['Your own API key on the site', 'Not open yet.'],
      ],
    },
  ],
}

export const QUICK_START: Article = {
  slug: 'quick-start',
  title: 'Quick start',
  summary: 'See a run in the web app, then run one yourself from the terminal.',
  blocks: [
    { type: 'h2', id: 'in-the-web-app', text: 'In the web app' },
    {
      type: 'p',
      text: 'The web app runs real Claude models on one sample spec: a library late-fees rule. It is the only sample in the app. A live run can find fewer splits than we saw, and live runs are limited to one a day for everyone.',
    },
    {
      type: 'ol',
      items: [
        'Open [Test a spec](/new) and choose **Load the sample spec**.',
        'Choose **Start the live run**. Watch the four builders hand in programs, then the inputs and the splits.',
        'Choose a reading for each split, or write your own words.',
        'Approve or turn down the new wording. Turn one down and you can say why; the editor gets one more try.',
        'Read the report at the end.',
      ],
    },

    { type: 'h2', id: 'in-the-terminal', text: 'In the terminal' },
    {
      type: 'p',
      text: 'The loop is real and runs from the command line. You need Python 3.11 or newer, Node 24 and an Anthropic API key. A GitHub Codespace on the repository is the easiest place to start.',
    },
    {
      type: 'code',
      label: 'Set up',
      text: [
        'python3 -m venv .venv && .venv/bin/pip install openminion==0.1.27',
        '(cd runner && npm install)',
        'export ANTHROPIC_API_KEY=...        # your key; it is never written to a file',
        'bash server/checks/setup_claude.sh  # builds the three agents',
      ].join('\n'),
    },
    {
      type: 'code',
      label: 'Check the set-up, then run',
      text: [
        'cd server',
        '../.venv/bin/python -m anceps doctor',
        '../.venv/bin/python -m anceps run \\',
        '  --spec ../specs/late-fees/spec.txt \\',
        '  --example ../specs/late-fees/example.txt \\',
        '  --db run.sqlite',
      ].join('\n'),
    },
    {
      type: 'p',
      text: '`doctor` checks the Python and OpenMinion versions, that a key is set (it never shows it), that each agent has the right model, and that the program runner works. Fix anything marked FAIL before you run.',
    },

    { type: 'h2', id: 'what-you-will-see', text: 'What you will see' },
    {
      type: 'p',
      text: 'The terminal prints one line for each thing that happens: the framer names the fields, you confirm them, each builder hands in a program, the inputs are made, the programs run, and each split is explained. Then it asks you the questions.',
    },
    {
      type: 'code',
      label: 'A run of the library late-fees spec (shortened)',
      text: [
        '== building (round 1)',
        '  builder A starts on Sonnet 5.5',
        '  builder A handed in a program (5 assumptions)',
        '  ...',
        '== executing (round 1)',
        '  ran 4 programs on 60 inputs: 1 kinds of disagreement',
        '== reading (round 1)',
        '  split (unclear): For a library member, should the $1 waiver be checked',
        '  on the full late fee before the half-price discount, or after it?',
        '== choosing (round 1)',
        '== building (round 2)',
        '  ...',
        '  the fix for r1-1 held',
      ].join('\n'),
    },
    {
      type: 'note',
      tone: 'note',
      title: 'Cost',
      text: 'A full two-round run cost between 4 and 12 cents in our three real runs. The run stops by itself if it reaches a spend limit, $5 unless you change it. See [Models and cost](/docs/models-and-cost).',
    },

    { type: 'h2', id: 'next-steps', text: 'Next steps' },
    {
      type: 'ul',
      items: [
        'Write your own spec with [Writing a spec to test](/docs/writing-a-spec).',
        'Learn what each part of the result means in [Reading a report](/docs/reading-a-report).',
        'See every command and setting in [Command line](/docs/command-line).',
      ],
    },
  ],
}

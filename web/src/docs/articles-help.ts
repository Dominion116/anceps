import type { Article } from '../content/blocks'

export const LIMITS: Article = {
  slug: 'limits',
  title: 'Limits and honesty',
  summary: 'What a result does and does not mean, and the ways Anceps can be wrong.',
  blocks: [
    { type: 'h2', id: 'what-a-result-means', text: 'What a result means' },
    {
      type: 'p',
      text: 'A split is evidence. Four builders read your spec and, on a particular input, gave different answers. That is a real sign the spec is open on that point, and the report shows the sentence and the readings so you can judge it yourself.',
    },
    {
      type: 'p',
      text: 'No split is weaker evidence. It means these builders agreed on these inputs. It never means the spec is clear.',
    },

    { type: 'h2', id: 'same-family', text: 'The builders are alike' },
    {
      type: 'p',
      text: 'All three models come from one company, and they were trained on similar writing. They can share a reading that people would not. When they do, Anceps misses the gap. Our own runs show it: on the checkout spec, all four builders read the discount order and the day-30 rule the same way, though we expected a split on both.',
    },
    {
      type: 'p',
      text: 'Using models from different companies would help, and it is something we want. Today the three Claude models are the ones we could run for the cost.',
    },

    { type: 'h2', id: 'small-numbers', text: 'Small numbers' },
    {
      type: 'ul',
      items: [
        'A run uses four builders and sixty inputs. That is a small sample.',
        'The results above come from single runs, not averages. We have not measured how often a run finds a given gap.',
        'The simplest input is the simplest one the shrinker found. A simpler one may exist.',
      ],
    },

    { type: 'h2', id: 'model-judgement', text: 'Where a model decides' },
    {
      type: 'p',
      text: 'Code does the comparing, grouping, shrinking and checking. A model does the explaining, and models can be wrong.',
    },
    {
      type: 'table',
      caption: 'What code checks and what a model decides',
      head: ['Part', 'Who decides', 'How it is checked'],
      rows: [
        ['Whether programs differ', 'Code', 'The sandbox and the comparison are tested.'],
        ['The quoted sentence', 'The reader proposes, code checks', 'It must appear in your spec word for word, or it is refused.'],
        ['The kind of split', 'The reader', 'Not checked. Read the assumptions and judge.'],
        ['The plain-words answers and readings', 'The reader', 'Not checked. They sit beside the real answers, which you can compare.'],
        ['The new wording', 'The editor proposes, you decide', 'You approve it. Round two tests it.'],
        ['Whether the fix held', 'Code', 'New programs run on the same input and are compared with your chosen answer.'],
      ],
    },

    { type: 'h2', id: 'tool-limits', text: 'Other limits' },
    {
      type: 'ul',
      items: [
        'Specs are limited to 400 words and programs to 80 lines.',
        'Only specs whose rules can be written as a function fit. See [Writing a spec to test](/docs/writing-a-spec).',
        'Programs are written in JavaScript. The language does not matter to the finding.',
        'A run has two rounds. A fix that opens a new gap shows it in round two, and you can run again.',
        'The web app is not connected to the loop yet, so live runs from the site are not open.',
      ],
    },

    { type: 'h2', id: 'real-runs-only', text: 'Real runs only' },
    {
      type: 'p',
      text: 'Nothing shown as a result is made up. The sample run in the web app is written by hand and says so on every screen. The numbers on this site come from real runs, and the notes on them are in the repository under `docs/MEASUREMENTS.md`.',
    },
  ],
}

export const FAQ: Article = {
  slug: 'faq',
  title: 'Questions',
  summary: 'Short answers to the questions people ask first.',
  blocks: [
    { type: 'h2', id: 'using-it', text: 'Using it' },
    { type: 'h3', id: 'is-it-free', text: 'Is it free?' },
    {
      type: 'p',
      text: 'The code is free under the MIT licence. Each run uses a paid model API, and costs between 4 and 12 cents in our runs. On the public site, live runs are not open yet.',
    },
    { type: 'h3', id: 'which-specs', text: 'What kind of spec works?' },
    {
      type: 'p',
      text: 'Rules that can be turned into a function: pricing, fees, eligibility, scheduling, validation. See [Writing a spec to test](/docs/writing-a-spec).',
    },
    { type: 'h3', id: 'own-models', text: 'Can I use other models?' },
    {
      type: 'p',
      text: 'Not yet. The three Claude models are set in the code. The agent config is built by `server/checks/setup_claude.sh`, so a change is small, but there is no setting for it today.',
    },
    { type: 'h3', id: 'own-key', text: 'Can I use my own API key on the site?' },
    {
      type: 'p',
      text: 'Not yet. From the terminal you always use your own key.',
    },
    { type: 'h3', id: 'stopped', text: 'My run stopped. Is the work lost?' },
    {
      type: 'p',
      text: 'No. Every step is saved. Run `resume` with the run id and it carries on from the last finished step.',
    },

    { type: 'h2', id: 'results', text: 'Results' },
    { type: 'h3', id: 'no-split', text: 'It found nothing. Is my spec clear?' },
    {
      type: 'p',
      text: 'Not necessarily. It means these builders agreed on these inputs. See [Reading a report](/docs/reading-a-report#no-split).',
    },
    { type: 'h3', id: 'different-runs', text: 'Why does a second run give a different answer?' },
    {
      type: 'p',
      text: 'Models are not deterministic. Two runs of the same spec can find different splits, or none. In our checkout runs, one found a difference and one found none.',
    },
    { type: 'h3', id: 'mistake', text: 'It called a difference a “mistake” and I disagree.' },
    {
      type: 'p',
      text: 'The reader decides the kind, and it can be wrong. Read the builders’ assumptions on the split and decide for yourself. A mistake is shown but not counted as a spec problem.',
    },
    { type: 'h3', id: 'broken-program', text: 'A program was set aside as broken. Was it?' },
    {
      type: 'p',
      text: 'It failed your worked example. If your example is open to two readings, a program can fail it while only reading the spec differently. Use an example every reasonable reading agrees on.',
    },

    { type: 'h2', id: 'safety-and-privacy', text: 'Safety and privacy' },
    { type: 'h3', id: 'does-it-run-code', text: 'Does it run code a model wrote?' },
    {
      type: 'p',
      text: 'Yes, and only inside a sandbox with no network, storage, clock or randomness. See [Safety and the sandbox](/docs/safety).',
    },
    { type: 'h3', id: 'where-does-spec-go', text: 'Where does my spec go?' },
    {
      type: 'p',
      text: 'In a live run it is sent to Anthropic’s API, and the run is kept on our server. In the terminal, the spec goes to Anthropic and the run stays in the database file you chose. See [Privacy](/privacy).',
    },
    { type: 'h3', id: 'key-safe', text: 'Is my API key safe?' },
    {
      type: 'p',
      text: 'It is read from the environment by name and removed from anything that is stored, logged, shown or exported.',
    },

    { type: 'h2', id: 'project', text: 'The project' },
    { type: 'h3', id: 'why-anceps', text: 'Why that name?' },
    {
      type: 'p',
      text: 'Anceps is Latin for “two-headed, could go either way”. Say it AN-seps.',
    },
    { type: 'h3', id: 'who-made-it', text: 'Who made it?' },
    {
      type: 'p',
      text: 'It was made for Cortensor Hackathon #5, with help from AI coding tools. The code is on [GitHub](https://github.com/Dominion116/anceps) under the MIT licence.',
    },
    { type: 'h3', id: 'found-bug', text: 'I found a bug, or a gap in these docs.' },
    {
      type: 'p',
      text: 'Please open an issue on [the repository](https://github.com/Dominion116/anceps/issues).',
    },
  ],
}

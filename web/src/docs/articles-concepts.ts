import type { Article } from '../content/blocks'

export const HOW_IT_WORKS: Article = {
  slug: 'how-it-works',
  title: 'How a run works',
  summary: 'The steps of a run, who does each one, and the rules that keep the result honest.',
  blocks: [
    { type: 'h2', id: 'the-cast', text: 'The cast' },
    {
      type: 'p',
      text: 'A run uses six jobs. Four are builders. Each job is a separate agent run through [OpenMinion](https://github.com/openminion/openminion), and each starts in a new session with no memory of any other.',
    },
    {
      type: 'table',
      caption: 'The jobs in a run',
      head: ['Job', 'What it does', 'Sees'],
      rows: [
        ['Framer', 'Names the input and output fields of the spec as a contract. It never settles an open rule.', 'The spec and your worked example'],
        ['Builders A to D', 'Each writes one JavaScript function, `solve(input)`, and lists the assumptions it made.', 'The spec, the fields and your worked example. Nothing else.'],
        ['Prober', 'Writes up to 12 test inputs that probe the edges of the spec. It never writes answers.', 'The spec, the fields and your worked example'],
        ['Reader', 'Explains one split: which sentence decides it, what the readings are, and one question for you.', 'The spec, one small input, the different answers and the builders’ assumptions'],
        ['Editor', 'Proposes new wording for one sentence, for you to approve.', 'The spec, the question and the reading you chose'],
        ['Code', 'Runs the programs, compares answers, groups and shrinks the splits, and checks every quote.', 'Everything. It is not a model.'],
      ],
    },

    { type: 'h2', id: 'the-steps', text: 'The steps' },
    {
      type: 'ol',
      items: [
        '**Frame.** The framer turns your spec and worked example into a contract: the fields, their types and limits, and your example written as data. Code checks the contract. You confirm the fields before any builder starts.',
        '**Build.** Four builders each write a program from the spec alone. A program that fails your worked example is set aside as broken. At least three working programs are needed for a result.',
        '**Probe.** The prober writes up to 12 inputs. Code adds edge variations, one change at a time, using the numbers in your spec, until there are 60 inputs.',
        '**Run.** Code runs every working program on every input inside a sandbox and compares the answers.',
        '**Group and shrink.** Inputs are grouped by which programs agree with which. Each group is shrunk to its simplest input. The groups are ranked and the top three go to the reader.',
        '**Read.** The reader explains each split. Code checks the quoted sentence against your spec.',
        '**Choose.** You pick the reading you meant for each split, or write your own words.',
        '**Edit and approve.** The editor proposes new wording. You approve it or turn it down. If you turn it down you can say why, and the editor gets one more try.',
        '**Round two.** Four new builders work from the corrected spec alone. They are not told what changed. The same inputs are used again, plus new ones from a new prober.',
        '**Check.** Code checks that the new programs give your chosen answer on the input that caused each split.',
      ],
    },

    { type: 'h2', id: 'how-splits-are-found', text: 'How splits are found' },
    {
      type: 'p',
      text: 'Sixty inputs can show the same problem twenty times, so code does the sorting before any model is asked.',
    },
    {
      type: 'h3',
      id: 'comparing',
      text: 'Comparing answers',
    },
    {
      type: 'p',
      text: 'Answers are compared as JSON with the keys in sorted order, so the order of fields never causes a false split. Money is in whole cents, so rounding to decimals cannot either. An answer that is not a whole number, a crash and a timeout each count as an answer of their own.',
    },
    { type: 'h3', id: 'grouping', text: 'Grouping' },
    {
      type: 'p',
      text: 'For each input and each output field, the programs are split into blocks that gave the same value. Every pattern, such as “A and B agree, C and D agree”, is one possible split. If the same pattern shows in more than one field, it is counted once, in the field with most inputs.',
    },
    { type: 'h3', id: 'shrinking', text: 'Shrinking' },
    {
      type: 'p',
      text: 'The input shown to you is the simplest one that still splits the programs in the same way. Code removes items, lowers numbers and turns yes into no, as long as the split stays. Amounts of $1.00 or more are never shrunk below $1.00, because a few cents brings rounding noise that hides the real disagreement.',
    },
    { type: 'h3', id: 'ranking', text: 'Ranking' },
    {
      type: 'p',
      text: 'Splits are ranked by how many inputs show them, then by how evenly the programs divide, so a 2 against 2 split comes before 3 against 1. The top three go to the reader.',
    },

    { type: 'h2', id: 'honesty-rules', text: 'The rules that keep it honest' },
    {
      type: 'ol',
      items: [
        'Builders never see each other’s programs, the test inputs or any earlier finding.',
        'Round two builders see only the corrected spec. They are not told what changed.',
        'A program that fails your worked example is set aside as broken. At least three working programs are needed for a result.',
        'Code checks that the sentence quoted by the reader appears word for word in your spec. A false quote is refused, and checked again before it is shown.',
        'Each split has a kind: `unclear`, `silent` or `mistake`. Mistakes are shown but not counted as spec problems.',
        'After a fix, code checks that the new programs give **your** chosen answer on the input that caused the split.',
        'Every report shows how many programs and inputs were used.',
        'Each builder really runs on the model it was given. The run reads the model name from the provider’s reply and stops if it does not match.',
        'The spec changes only when you approve an edit. A rejected edit never changes it.',
      ],
    },
    {
      type: 'note',
      tone: 'note',
      title: 'A run can stop and carry on',
      text: 'Every step is saved. If a run is stopped, by a limit, a closed laptop or an error, `resume` carries on from the last finished step and does not repeat work you already paid for.',
    },
  ],
}

export const WRITING_A_SPEC: Article = {
  slug: 'writing-a-spec',
  title: 'Writing a spec to test',
  summary: 'What to put in the spec, what to put in your worked example, and what to leave out.',
  blocks: [
    { type: 'h2', id: 'what-makes-it-testable', text: 'What makes a spec testable' },
    {
      type: 'p',
      text: 'Anceps asks builders to turn your spec into a function. So the spec needs something to compute: some input, and an answer that follows from it. Rules about how something should feel, or look, or be organised, do not fit.',
    },
    {
      type: 'ul',
      items: [
        'Write it as the owner would, in plain sentences. Do not tidy it for the builders.',
        'Keep it to **400 words** or fewer. Longer specs are refused.',
        'Leave out anything confidential or personal. Live runs send the text to an AI provider. See [Privacy](/privacy).',
        'Do not hide the gaps you already know about. Anceps is more useful when it finds the ones you did not.',
      ],
    },

    { type: 'h2', id: 'the-worked-example', text: 'The worked example' },
    {
      type: 'p',
      text: 'You give one worked example: a small case with the answer worked out by hand. It does two jobs. It tells the builders what the data looks like, and it is the check that sets aside a broken program.',
    },
    {
      type: 'p',
      text: 'Choose an example every reasonable reading agrees on. If your example is itself open to two readings, one builder will fail it, and that builder will be set aside as broken when it was only reading your spec differently.',
    },
    {
      type: 'code',
      label: 'A good example (library late fees)',
      text: 'A member borrows a $12 book and returns it after 10 days. The fee is $0.00.',
    },
    {
      type: 'note',
      tone: 'warning',
      title: 'Do not use your example to settle a gap',
      text: 'The example is shown to every builder. If it quietly settles a rule, such as which discount comes first, builders will all follow it and that gap will never show up.',
    },

    { type: 'h2', id: 'the-fields', text: 'The fields' },
    {
      type: 'p',
      text: 'The framer reads the spec and the example and proposes the fields: what goes in, what comes out, their types and sensible limits. You confirm them before any builder starts. Look at three things:',
    },
    {
      type: 'ul',
      items: [
        '**Is anything missing?** The framer only knows what the spec mentions. In one real run it left out the quantity of each item because the checkout spec never mentions quantity.',
        '**Are the limits sensible?** They decide which inputs are allowed.',
        '**Does every answer field make sense as a whole number?** Money is in cents.',
      ],
    },
    {
      type: 'p',
      text: 'If you would rather write the fields yourself, give a contract file with `--contract`. See [Command line](/docs/command-line#contract-files).',
    },

    { type: 'h2', id: 'example-specs', text: 'Example specs' },
    {
      type: 'p',
      text: 'The repository has two. Both are written knowing they have gaps, and the results come from real models, not from a script.',
    },
    {
      type: 'table',
      caption: 'The example specs in the repository',
      head: ['Spec', 'Text', 'What happened in our runs'],
      rows: [
        [
          'Checkout and refunds (`specs/checkout`)',
          'Members get 10% off their order. Orders of $50 or more get $5 off. Discounts are rounded to the nearest cent. A customer who returns an item within 30 days gets back what they paid for it.',
          'All four programs agreed on the discount order and on day 30. One run found a split on how much a member gets back. Another found none.',
        ],
        [
          'Library late fees (`specs/late-fees`)',
          'A library book is due 14 days after it is borrowed. A late book costs 25 cents for each day it is late. Fees under $1 are waived. A fee never goes above the price of the book. Members of the library pay half the fee.',
          'Found one unclear split: is the $1 waiver checked before or after the member’s half price? The fix held in round two.',
        ],
      ],
    },
  ],
}

export const READING_A_REPORT: Article = {
  slug: 'reading-a-report',
  title: 'Reading a report',
  summary: 'What every part of a result means, including what “no split found” does and does not tell you.',
  blocks: [
    { type: 'h2', id: 'at-the-top', text: 'At the top' },
    {
      type: 'p',
      text: 'The report starts with the counts: how many programs were built, how many worked, how many inputs were used, and how many came from the prober and how many from code. Read these first. A result from three programs and twelve inputs says less than one from four programs and sixty inputs.',
    },

    { type: 'h2', id: 'splits', text: 'Splits' },
    {
      type: 'p',
      text: 'A split is a place where the working programs gave different answers. Each one shows:',
    },
    {
      type: 'ul',
      items: [
        '**The question**, in plain words, that you need to answer.',
        '**The sentence**, quoted word for word from your spec, when one sentence is responsible.',
        '**The simplest input** that shows the split, described in plain words so you can work it out yourself.',
        '**The readings**, each marked with a letter and a line style as well as a colour. Each lists which builders followed it, the answer it gives and how it read the spec.',
        '**How many inputs** out of the total show the split.',
      ],
    },

    { type: 'h2', id: 'kinds', text: 'The three kinds' },
    {
      type: 'table',
      caption: 'The kinds of split',
      head: ['Kind', 'Meaning', 'Counts as a spec problem?'],
      rows: [
        ['`unclear`', 'A sentence of the spec allows both readings.', 'Yes'],
        ['`silent`', 'No sentence covers the case. The spec says nothing.', 'Yes'],
        ['`mistake`', 'The spec is clear and a program simply got it wrong.', 'No. It is shown, but not counted.'],
      ],
    },
    {
      type: 'note',
      tone: 'note',
      title: 'The kind is a judgement',
      text: 'The reader decides the kind, and the reader is a model. Code checks the quote, but not the judgement. If you disagree that something is a mistake, you may be right: read the programs’ assumptions and decide.',
    },

    { type: 'h2', id: 'choices-and-edits', text: 'Your choices and the edits' },
    {
      type: 'p',
      text: 'For each split that is not a mistake you chose a reading, or wrote your own words. The report lists each choice, the wording the editor proposed, and whether you approved it. It also shows the spec before and after. The spec changes only for edits you approved.',
    },

    { type: 'h2', id: 'round-two', text: 'Round two and “held”' },
    {
      type: 'p',
      text: 'After a fix, four new builders work from the corrected spec. For each fixed split, code checks whether the new programs now give your chosen answer on the input that caused it.',
    },
    {
      type: 'table',
      caption: 'What held means',
      head: ['Result', 'Meaning'],
      rows: [
        ['Held', 'Every working program gave your chosen answer on that input.'],
        ['Did not hold', 'At least one program still gave a different answer. The new wording may still be open to more than one reading.'],
        ['Could not be checked', 'You wrote your own words, so there is no single chosen answer to compare with, or the fix was not used.'],
      ],
    },
    {
      type: 'p',
      text: 'New splits can also appear in round two, because a new wording can open a new gap. They are listed, and you can run the corrected spec again.',
    },

    { type: 'h2', id: 'no-split', text: 'When no split is found' },
    {
      type: 'p',
      text: 'This is a real result and it happens. Of our two real runs of the checkout spec, one found nothing and the other found only a difference in how much a member gets back. It means the builders agreed on these inputs. It does not mean the spec is clear.',
    },
    {
      type: 'ul',
      items: [
        'The builders may share a reading because they are built alike. See [Limits and honesty](/docs/limits).',
        'The inputs may not reach the gap. Sixty inputs cover a lot, but not everything.',
        'A different run, or a different set of builders, may find something this one did not.',
      ],
    },

    { type: 'h2', id: 'set-aside', text: 'Programs set aside' },
    {
      type: 'p',
      text: 'A program is set aside when it fails your worked example, does not run, or is never handed in. The report names the builder and gives the reason in plain words. If fewer than three programs work, the run stops and says so. It does not give a thinner answer.',
    },

    { type: 'h2', id: 'who-decided', text: 'Who made the choices' },
    {
      type: 'p',
      text: 'A run started with `--auto` answers every question from a script and says so in its result. Those runs are useful for testing the loop. They do not tell you what a person meant.',
    },
  ],
}

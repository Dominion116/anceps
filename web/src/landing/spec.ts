/**
 * The demo spec, word for word from PRD section 10, with the questions we expect it to raise.
 * We wrote these questions by hand. They are not the result of a run.
 */
export interface SpecSentence {
  text: string
  question: string
  readings: [string, string]
}

export const DEMO_SPEC: SpecSentence[] = [
  {
    text: 'Members get 10% off their order.',
    question: 'Which discount comes first?',
    readings: ['Take 10% off, then take the $5 off.', 'Take the $5 off, then take 10% off.'],
  },
  {
    text: 'Orders of $50 or more get $5 off.',
    question: 'Which total has to reach $50?',
    readings: ['The total before the member discount.', 'The total after the member discount.'],
  },
  {
    text: 'Discounts are rounded to the nearest cent.',
    question: 'When does the rounding happen?',
    readings: ['On each item, one at a time.', 'Once, on the whole order.'],
  },
  {
    text: 'A customer who returns an item within 30 days gets back what they paid for it.',
    question: 'Does day 30 count?',
    readings: ['Yes. Day 30 is the last day to return it.', 'No. Day 29 is the last day to return it.'],
  },
]

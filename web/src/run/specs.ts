/**
 * A spec to try in a live run. Same words as specs/late-fees in the repository.
 * In our real test runs it showed between one and three splits, so it shows what a split is.
 * That is what we saw, not a promise: a model run can find fewer.
 */
export const LATE_FEES_SPEC =
  'A library book is due 14 days after it is borrowed. A late book costs 25 cents for each day it is late. Fees under $1 are waived. A fee never goes above the price of the book. Members of the library pay half the fee.'

export const LATE_FEES_EXAMPLE = 'A member borrows a $12 book and returns it after 10 days. The fee is $0.00.'

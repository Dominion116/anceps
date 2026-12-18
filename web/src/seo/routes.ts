/**
 * Every page of the site, with its title and description. The running app, the build step that writes
 * one HTML file for each page, the sitemap and the tests all read this one list.
 * It imports nothing, so Node can read it directly while building.
 */

export const SITE_URL = 'https://ancepss.vercel.app'
export const SITE_NAME = 'Anceps'
export const OG_IMAGE_PATH = '/og.png'
export const OG_IMAGE_ALT = 'Anceps: find out how many ways your spec can be read. Two readings, A and B, of one sentence.'

export interface PageMeta {
  path: string
  title: string
  description: string
  /** Whether search engines may list it. Runs belong to one person, so they never are. */
  index: boolean
  /** Where this page's canonical address is, if not itself. */
  canonical?: string
}

export const HOME: PageMeta = {
  path: '/',
  title: 'Anceps: find out how many ways your spec can be read',
  description:
    'Four AI agents each build a program from your spec, alone. Where the programs disagree, Anceps finds the unclear sentence and helps you fix it.',
  index: true,
}

const docs = (slug: string, title: string, description: string): PageMeta => ({
  path: `/docs/${slug}`,
  title: `${title} · Docs · ${SITE_NAME}`,
  description,
  index: true,
})

export const PAGES: PageMeta[] = [
  HOME,
  {
    path: '/new',
    title: `Test a spec · ${SITE_NAME}`,
    description:
      'Paste a spec and one worked example. Four agents build from it alone, and you see where their programs disagree and which sentence is to blame.',
    index: true,
  },
  {
    path: '/replay',
    title: `Watch a sample run · ${SITE_NAME}`,
    description:
      'Step through a whole Anceps run on a hand-written sample: the builders, the programs that disagree, the sentence responsible and the fix.',
    index: true,
  },
  {
    path: '/docs',
    title: `Docs · ${SITE_NAME}`,
    description:
      'How Anceps works, how to write a spec worth testing, how to read a report, and every command of the terminal tool.',
    index: true,
    canonical: '/docs/overview',
  },
  docs(
    'overview',
    'Overview',
    'What Anceps does: builders work from your spec alone, code compares their programs, and where they disagree your spec is open to more than one reading.',
  ),
  docs(
    'quick-start',
    'Quick start',
    'See a run in the web app, then set up and run one yourself from the terminal in a few commands. A full run costs a few cents.',
  ),
  docs(
    'how-it-works',
    'How a run works',
    'The steps of a run, who does each one, how splits are found, grouped and shrunk, and the rules that keep the result honest.',
  ),
  docs(
    'writing-a-spec',
    'Writing a spec to test',
    'What makes a spec testable, how to choose a worked example that does not settle the gaps, and two example specs with real results.',
  ),
  docs(
    'reading-a-report',
    'Reading a report',
    'What every part of an Anceps report means: splits, the three kinds, round two, and what finding nothing does and does not tell you.',
  ),
  docs(
    'command-line',
    'Command line',
    'Every command, option and setting of the Anceps terminal tool: doctor, run, resume and export, plus contract files and the tests.',
  ),
  docs(
    'models-and-cost',
    'Models and cost',
    'Which Claude model does which job, what three real runs cost, the prices behind it and the spend limit that stops a run.',
  ),
  docs(
    'safety',
    'Safety and the sandbox',
    'Why programs written by a model never touch your machine: the QuickJS sandbox, its limits, how keys are kept out of storage, and approvals.',
  ),
  docs(
    'glossary',
    'Glossary',
    'The words Anceps uses, in plain language: spec, contract, builder, split, reading, shrinking, held and more.',
  ),
  docs(
    'limits',
    'Limits and honesty',
    'What a result does and does not mean, why three models from one company can share a blind spot, and where a model decides.',
  ),
  docs(
    'faq',
    'Questions',
    'Short answers: cost, which specs work, why a second run differs, whether it runs model-written code, and where your spec goes.',
  ),
  {
    path: '/privacy',
    title: `Privacy · ${SITE_NAME}`,
    description:
      'What Anceps collects, where it goes and how long it stays. No accounts, no cookies, no analytics, and nothing you type on the site today leaves your browser.',
    index: true,
  },
  {
    path: '/terms',
    title: `Terms of service · ${SITE_NAME}`,
    description:
      'The rules for using Anceps in plain words: what you may submit, what results mean, the limits on live runs and what we do not promise.',
    index: true,
  },
]

export const NOT_FOUND: PageMeta = {
  path: '/404',
  title: `Page not found · ${SITE_NAME}`,
  description: 'This page does not exist. Go back to the start, test a spec, or read the docs.',
  index: false,
}

const RUN: PageMeta = {
  path: '/run',
  title: `Your run · ${SITE_NAME}`,
  description: 'A run of Anceps. Runs are private to the person who started them.',
  index: false,
}

const REPORT: PageMeta = {
  path: '/run/report',
  title: `Your report · ${SITE_NAME}`,
  description: 'The report of an Anceps run. Reports are private to the person who started the run.',
  index: false,
}

/** The meta of whatever address the app is showing. An address that is not a page gets the "not found" meta. */
export function metaFor(pathname: string): PageMeta {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  const page = PAGES.find((item) => item.path === path)
  if (page) return page
  if (/^\/run\/[^/]+$/.test(path)) return RUN
  if (/^\/run\/[^/]+\/report$/.test(path)) return REPORT
  return NOT_FOUND
}

/** Pages that are written out as their own HTML file when the site is built. */
export const BUILT_PAGES: PageMeta[] = [...PAGES, NOT_FOUND]

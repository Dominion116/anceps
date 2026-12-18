import type { Article, NavGroup } from '../content/blocks'
import { COMMAND_LINE, GLOSSARY, MODELS_AND_COST, SAFETY } from './articles-reference'
import { HOW_IT_WORKS, READING_A_REPORT, WRITING_A_SPEC } from './articles-concepts'
import { FAQ, LIMITS } from './articles-help'
import { OVERVIEW, QUICK_START } from './articles-start'

/** In reading order. The left list and the previous and next links both follow it. */
const GROUPS: { label: string; articles: Article[] }[] = [
  { label: 'Start here', articles: [OVERVIEW, QUICK_START] },
  { label: 'Concepts', articles: [HOW_IT_WORKS, WRITING_A_SPEC, READING_A_REPORT] },
  { label: 'Reference', articles: [COMMAND_LINE, MODELS_AND_COST, SAFETY, GLOSSARY] },
  { label: 'Help', articles: [LIMITS, FAQ] },
]

export const DOCS: Article[] = GROUPS.flatMap((group) => group.articles)

export const DOCS_NAV: NavGroup[] = GROUPS.map((group) => ({
  label: group.label,
  items: group.articles.map((article) => ({ to: `/docs/${article.slug}`, label: article.title })),
}))

export function findDoc(slug: string | undefined): Article | undefined {
  return DOCS.find((article) => article.slug === slug)
}

export function neighbours(slug: string) {
  const index = DOCS.findIndex((article) => article.slug === slug)
  const before = DOCS[index - 1]
  const after = DOCS[index + 1]
  return {
    previous: before ? { to: `/docs/${before.slug}`, label: before.title } : undefined,
    next: after ? { to: `/docs/${after.slug}`, label: after.title } : undefined,
  }
}

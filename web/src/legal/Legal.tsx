import { Shell } from '../content/Shell'
import type { Article, NavGroup } from '../content/blocks'
import { PRIVACY, TERMS } from './documents'

const NAV: NavGroup[] = [
  {
    label: 'Legal',
    items: [
      { to: '/privacy', label: 'Privacy' },
      { to: '/terms', label: 'Terms of service' },
    ],
  },
  {
    label: 'Related',
    items: [
      { to: '/docs/safety', label: 'Safety and the sandbox' },
      { to: '/docs/limits', label: 'Limits and honesty' },
    ],
  },
]

function Legal({ article, to, previous, next }: { article: Article; to: string; previous?: Article; next?: Article }) {
  return (
    <Shell
      kicker="Legal"
      groups={NAV}
      article={article}
      current={to}
      previous={previous ? { to: `/${previous.slug}`, label: previous.title } : undefined}
      next={next ? { to: `/${next.slug}`, label: next.title } : undefined}
    />
  )
}

export const Privacy = () => <Legal article={PRIVACY} to="/privacy" next={TERMS} />
export const Terms = () => <Legal article={TERMS} to="/terms" previous={PRIVACY} />

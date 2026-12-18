import { Navigate, useParams } from 'react-router'
import { Shell } from '../content/Shell'
import { NotFound } from '../pages/NotFound'
import { DOCS, DOCS_NAV, findDoc, neighbours } from './index'

export function Docs() {
  const { slug } = useParams()
  if (!slug) return <Navigate to={`/docs/${DOCS[0]!.slug}`} replace />

  const article = findDoc(slug)
  if (!article) {
    return <NotFound title="This docs page does not exist">Check the address, or pick a page from the docs.</NotFound>
  }

  return (
    <Shell
      kicker="Docs"
      groups={DOCS_NAV}
      article={article}
      current={`/docs/${article.slug}`}
      {...neighbours(article.slug)}
    />
  )
}

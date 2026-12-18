import { Link } from 'react-router'
import { Page } from '../components/Page'
import { Blocks } from './Blocks'
import { outline, type Article, type NavGroup } from './blocks'
import { useActiveHeading } from './useActiveHeading'
import './Shell.css'

interface ShellProps {
  /** For example "Docs" or "Legal". */
  kicker: string
  groups: NavGroup[]
  article: Article
  /** The address of the page being shown. */
  current: string
  previous?: { to: string; label: string }
  next?: { to: string; label: string }
}

/** Three columns on a wide screen: the pages, the article, and where you are in it. */
export function Shell({ kicker, groups, article, current, previous, next }: ShellProps) {
  const items = outline(article.blocks)
  const active = useActiveHeading(items.map((item) => item.id))

  const pages = (label: string) => (
    <nav aria-label={label}>
      {groups.map((group) => (
        <div key={group.label} className="docs__group">
          <p className="docs__group-title">{group.label}</p>
          <ul>
            {group.items.map((item) => (
              <li key={item.to}>
                <Link to={item.to} aria-current={item.to === current ? 'page' : undefined}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )

  const contents = (label: string) => (
    <nav aria-label={label}>
      <ul className="docs__outline">
        {items.map((item) => (
          <li key={item.id} className={item.level === 3 ? 'docs__outline-sub' : undefined}>
            <a href={`#${item.id}`} aria-current={item.id === active ? 'location' : undefined}>
              {item.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )

  return (
    <Page>
      <div className="docs">
        <div className="docs__frame">
          <aside className="docs__side docs__side--pages">{pages(`${kicker} pages`)}</aside>

          <article className="docs__article">
            <header className="docs__head">
              <p className="docs__kicker">{kicker}</p>
              <h1>{article.title}</h1>
              <p className="docs__summary">{article.summary}</p>
              {article.meta ? <p className="docs__meta">{article.meta}</p> : null}
            </header>

            <div className="docs__mobile">
              <details>
                <summary>{kicker} pages</summary>
                {pages(`${kicker} pages, short list`)}
              </details>
              {items.length > 0 ? (
                <details>
                  <summary>On this page</summary>
                  {contents('On this page, short list')}
                </details>
              ) : null}
            </div>

            <Blocks blocks={article.blocks} />

            <nav className="docs__pager" aria-label="Previous and next page">
              {previous ? (
                <Link to={previous.to} rel="prev">
                  <span>Previous</span>
                  {previous.label}
                </Link>
              ) : (
                <span />
              )}
              {next ? (
                <Link to={next.to} rel="next" className="docs__pager-next">
                  <span>Next</span>
                  {next.label}
                </Link>
              ) : null}
            </nav>
          </article>

          {items.length > 0 ? (
            <aside className="docs__side docs__side--outline">
              <p className="docs__group-title">On this page</p>
              {contents('On this page')}
            </aside>
          ) : (
            <span className="docs__side docs__side--outline" />
          )}
        </div>
      </div>
    </Page>
  )
}

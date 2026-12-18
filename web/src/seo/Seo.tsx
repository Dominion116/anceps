import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { tagsFor } from './render'
import { metaFor } from './routes'

/** Keeps the title and the description tags right as people move between pages. Renders nothing. */
export function Seo() {
  const { pathname } = useLocation()

  useEffect(() => {
    const meta = metaFor(pathname)
    document.title = meta.title
    for (const { tag, key, id, value, text } of tagsFor(meta)) {
      let element = document.head.querySelector(`${tag}[${key}="${id}"]`)
      if (!element) {
        element = document.createElement(tag)
        element.setAttribute(key, id)
        document.head.appendChild(element)
      }
      element.setAttribute(value, text)
    }
  }, [pathname])

  return null
}

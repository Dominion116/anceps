import type { Block } from './blocks'
import { Inline } from './Inline'
import './Blocks.css'

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="prose">
      {blocks.map((block, index) => {
        switch (block.type) {
          case 'h2':
            return (
              <h2 key={index} id={block.id}>
                <a href={`#${block.id}`} className="prose__anchor" aria-label={`Link to ${block.text}`}>
                  #
                </a>
                {block.text}
              </h2>
            )
          case 'h3':
            return (
              <h3 key={index} id={block.id}>
                {block.text}
              </h3>
            )
          case 'p':
            return (
              <p key={index}>
                <Inline text={block.text} />
              </p>
            )
          case 'ul':
            return (
              <ul key={index} className="prose__list">
                {block.items.map((item, at) => (
                  <li key={at}>
                    <Inline text={item} />
                  </li>
                ))}
              </ul>
            )
          case 'ol':
            return (
              <ol key={index} className="prose__steps">
                {block.items.map((item, at) => (
                  <li key={at}>
                    <Inline text={item} />
                  </li>
                ))}
              </ol>
            )
          case 'code':
            return (
              <figure key={index} className="prose__code">
                {block.label ? <figcaption>{block.label}</figcaption> : null}
                <pre tabIndex={0}>
                  <code>{block.text}</code>
                </pre>
              </figure>
            )
          case 'note':
            return (
              <aside key={index} className={`prose__note prose__note--${block.tone}`}>
                <p className="prose__note-title">{block.title}</p>
                <p>
                  <Inline text={block.text} />
                </p>
              </aside>
            )
          case 'table':
            return (
              <div key={index} className="prose__table" role="region" aria-label={block.caption} tabIndex={0}>
                <table>
                  <caption className="visually-hidden">{block.caption}</caption>
                  <thead>
                    <tr>
                      {block.head.map((cell) => (
                        <th key={cell} scope="col">
                          {cell}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, at) => (
                      <tr key={at}>
                        {row.map((cell, column) => (
                          <td key={column}>
                            <Inline text={cell} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
        }
      })}
    </div>
  )
}

/** The pieces a docs or legal page is written in. Plain data, so the pages can be tested. */

export type Block =
  | { type: 'h2'; id: string; text: string }
  | { type: 'h3'; id: string; text: string }
  | { type: 'p'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'code'; label?: string; text: string }
  | { type: 'note'; tone: 'note' | 'warning'; title: string; text: string }
  | { type: 'table'; head: string[]; rows: string[][]; caption: string }

export interface Article {
  slug: string
  title: string
  summary: string
  /** Shown under the title, for example "Last updated 18 December 2026". */
  meta?: string
  blocks: Block[]
}

export interface OutlineItem {
  id: string
  text: string
  level: 2 | 3
}

export function outline(blocks: Block[]): OutlineItem[] {
  const items: OutlineItem[] = []
  for (const block of blocks) {
    if (block.type === 'h2') items.push({ id: block.id, text: block.text, level: 2 })
    else if (block.type === 'h3') items.push({ id: block.id, text: block.text, level: 3 })
  }
  return items
}

export interface NavGroup {
  label: string
  items: { to: string; label: string }[]
}

/** The words of a block, for counting and for checks. */
export function plainText(block: Block): string {
  switch (block.type) {
    case 'h2':
    case 'h3':
    case 'p':
      return block.text
    case 'ul':
    case 'ol':
      return block.items.join(' ')
    case 'code':
      return block.text
    case 'note':
      return `${block.title} ${block.text}`
    case 'table':
      return [...block.head, ...block.rows.flat()].join(' ')
  }
}

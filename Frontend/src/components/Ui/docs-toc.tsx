import { useMemo, type RefObject } from 'react'
import { ListFilter } from 'lucide-react'
import { DOCS_TOC_OFFSET, type TocEntry } from '../../hooks/use-docs-toc'
import { DocsEmptyState } from './docs-empty-set'
import { RailToc } from './rail-toc'

type DocsTocProps = {
  entries: TocEntry[]
  containerRef: RefObject<HTMLElement | null>
  navigation: { id: string } | null
  onSelect: (id: string) => void
  className: string
}

export function DocsToc({ entries, containerRef, navigation, onSelect, className }: DocsTocProps) {
  const items = useMemo(() => entries.map(({ id, title, depth }) => ({
    id,
    label: title,
    depth: Math.min(depth, 3),
  })), [entries])

  if (!items.length) {
    return (
      <nav aria-label="On this page" className={className}>
        <h2 className="mb-3 flex items-center gap-2 text-xs font-medium text-docs-muted">
          <ListFilter size={12} aria-hidden="true" /> On this page
        </h2>
        <DocsEmptyState variant="sections" size="sm" title="No sections yet" />
      </nav>
    )
  }

  return (
    <RailToc
      items={items}
      containerRef={containerRef}
      offset={DOCS_TOC_OFFSET}
      indent={12}
      navigation={navigation}
      onHeadingSelect={onSelect}
      className={className}
    />
  )
}

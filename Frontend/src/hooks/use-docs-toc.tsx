import { useCallback, useLayoutEffect, useState, type RefObject } from 'react'
import type { Content } from '../lib/docs-data'
import { isMarkdownContent } from '../lib/note-markdown'
import { docsHeadingAnchors } from '../lib/docs-heading'

export type TocEntry = { id: string; title: string; depth: number }
export const DOCS_TOC_OFFSET = 24

export function useDocsToc(scrollRef: RefObject<HTMLElement | null>, content: Content[] | undefined) {
  const [toc, setToc] = useState<TocEntry[]>([])
  const [navigation, setNavigation] = useState<{ id: string; content: Content[] | undefined } | null>(null)

  useLayoutEffect(() => {
    const container = scrollRef.current
    if (!container) return

    const entries: TocEntry[] = []
    for (const item of content ?? []) {
      const section = document.getElementById(`content-${item.id}`)
      if (!section || !container.contains(section)) continue

      const allHeadings = Array.from(section.querySelectorAll<HTMLElement>('.note-preview :is(h1, h2, h3, h4, h5, h6)'))
      const levels = allHeadings.map(heading => Number(heading.tagName.slice(1)))
      const anchors = docsHeadingAnchors(item.id, levels)
      const parents: number[] = []
      const includeHeadings = isMarkdownContent(item) && allHeadings.length > 0

      allHeadings.forEach((heading, index) => {
        heading.id = anchors[index].id
        heading.style.scrollMarginTop = `${DOCS_TOC_OFFSET}px`
        if (!includeHeadings) return

        const level = levels[index]
        while (parents.length && parents[parents.length - 1] >= level) parents.pop()
        entries.push({
          id: heading.id,
          title: heading.textContent?.trim() || item.title,
          depth: parents.length,
        })
        parents.push(level)
      })

      if (!includeHeadings) {
        entries.push({ id: section.id, title: item.title, depth: 0 })
      }
    }

    setToc(entries)
  }, [content, scrollRef])

  const scrollToHeading = useCallback((id: string) => {
    const container = scrollRef.current
    const element = document.getElementById(id)
    if (!container || !element || !container.contains(element)) return

    const targetTop = container.scrollTop + element.getBoundingClientRect().top -
      container.getBoundingClientRect().top - DOCS_TOC_OFFSET
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setNavigation({ id, content })
    container.scrollTo({ top: Math.max(0, targetTop), behavior: reduceMotion ? 'instant' : 'smooth' })
    window.history.replaceState(null, '', `#${id}`)
    element.setAttribute('tabindex', '-1')
    element.focus({ preventScroll: true })
  }, [content, scrollRef])

  return { toc, scrollToHeading, navigation: navigation?.content === content ? navigation : null }
}

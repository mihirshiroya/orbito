import type { Content } from './docs-data'

export { MAX_MARKDOWN_BYTES, safeHttpUrl, videoSource } from '../../../packages/notes/media'
export const CODE_LANGUAGES = ['text', 'javascript', 'typescript', 'jsx', 'tsx', 'python', 'java', 'go', 'rust', 'c', 'cpp', 'csharp', 'bash', 'sql', 'json', 'html', 'css', 'yaml', 'markdown', 'mermaid', 'math', 'video']

export function isMarkdownContent(content: Content) {
  return content.type === 'text' && content.language === 'markdown'
}

export function fencedCode(content: string, language = 'text') {
  const runs = content.match(/`+/g) ?? []
  const fence = '`'.repeat(Math.max(3, ...runs.map(run => run.length + 1)))
  return `${fence}${language}\n${content}\n${fence}`
}

export function contentToMarkdown(content?: Content) {
  if (!content) return ''
  if (isMarkdownContent(content)) return content.content
  const heading = content.title ? `# ${content.title.replace(/\n/g, ' ')}\n\n` : ''
  return heading + (content.type === 'code' ? fencedCode(content.content, content.language) : content.content)
}

export function markdownTitle(markdown: string) {
  let fence = ''
  for (const line of markdown.split('\n')) {
    const marker = line.match(/^\s{0,3}(`{3,}|~{3,})/)
    if (marker) {
      if (!fence) fence = marker[1]
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length) fence = ''
      continue
    }
    if (fence) continue
    const heading = line.match(/^ {0,3}#{1,6}[ \t]+(.+?)\s*$/)
    if (heading) return [...heading[1].replace(/[ \t]+#+[ \t]*$/, '').trim()].slice(0, 200).join('')
  }
  return 'Untitled note'
}

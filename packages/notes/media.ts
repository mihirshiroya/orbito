export const MAX_MARKDOWN_BYTES = 1024 * 1024

export function safeHttpUrl(value: string) {
  try {
    const url = new URL(value.trim())
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null
  } catch { return null }
}

export function videoSource(value: string): { kind: 'embed' | 'video'; url: string } | null {
  const safe = safeHttpUrl(value)
  if (!safe || !safe.startsWith('https:')) return null
  const url = new URL(safe)
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  let id: string | null = null
  if (host === 'youtu.be') id = url.pathname.slice(1)
  if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
    id = url.pathname.match(/^\/(?:embed|shorts)\/([\w-]+)$/)?.[1] ?? url.searchParams.get('v')
  }
  if (id && /^[\w-]{11}$/.test(id)) return { kind: 'embed', url: `https://www.youtube-nocookie.com/embed/${id}` }
  if (['vimeo.com', 'player.vimeo.com'].includes(host)) {
    const vimeoId = url.pathname.match(/^\/(?:video\/)?(\d+)$/)?.[1]
    if (vimeoId) return { kind: 'embed', url: `https://player.vimeo.com/video/${vimeoId}` }
  }
  if (/\.(mp4|webm|ogg)$/i.test(url.pathname)) return { kind: 'video', url: safe }
  return null
}

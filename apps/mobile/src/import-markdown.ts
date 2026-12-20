import { MAX_MARKDOWN_BYTES } from '../../../packages/notes/media'
// Read the picker's temporary copy. Never modify the original document.
export async function pickMarkdown() {
  const { getDocumentAsync } =
    require('expo-document-picker') as typeof import('expo-document-picker')
  const { File, Paths } =
    require('expo-file-system') as typeof import('expo-file-system')
  const result = await getDocumentAsync({
    type: '*/*',
    multiple: false,
    copyToCacheDirectory: true,
  })
  if (result.canceled) return
  const asset = result.assets[0]
  const file = new File(asset.uri)
  try {
    if (!/\.(md|markdown|mdown)$/i.test(asset.name))
      throw new Error(
        'Select a Markdown file ending in .md, .mdown or .markdown.',
      )
    if (file.size > MAX_MARKDOWN_BYTES)
      throw new Error('Choose a file up to 1 MB.')
    const text = (await file.text()).replace(/^\uFEFF/, '')
    if (!text.trim() || text.includes('\0') || text.includes('\uFFFD'))
      throw new Error('Choose a non-empty UTF-8 Markdown file.')
    return text
  } finally {
    if (
      file.uri.startsWith(
        Paths.cache.uri.replace(/\/?$/, '/') + 'DocumentPicker/',
      )
    ) {
      try {
        file.delete()
      } catch {
        /* The OS also clears temporary picker files. */
      }
    }
  }
}

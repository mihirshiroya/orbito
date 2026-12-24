import { memo, type ReactNode } from 'react'
import { NoteImage, NoteVideo } from './media'
import { Text } from 'react-native'
import { marked, type Token, type Tokens } from 'marked'
import { useTheme } from './ui'

// HTML remains literal text. Render opted-in media outside the selectable text.
function renderTokens(tokens: Token[], depth = 0): ReactNode {
  return tokens.map((token, index) => {
    if (depth > 12) return token.raw
    const children = () =>
      'tokens' in token && token.tokens
        ? renderTokens(token.tokens, depth + 1)
        : token.raw
    switch (token.type) {
      case 'heading':
        return (
          <Text
            key={index}
            accessibilityRole="header"
            style={{
              fontWeight: 'bold',
              fontSize: Math.max(17, 26 - token.depth * 2),
            }}
          >
            {children()}
            {'\n'}
          </Text>
        )
      case 'paragraph':
      case 'text':
        return children()
      case 'strong':
        return (
          <Text key={index} style={{ fontWeight: 'bold' }}>
            {children()}
          </Text>
        )
      case 'em':
        return (
          <Text key={index} style={{ fontStyle: 'italic' }}>
            {children()}
          </Text>
        )
      case 'del':
        return (
          <Text key={index} style={{ textDecorationLine: 'line-through' }}>
            {children()}
          </Text>
        )
      case 'code':
      case 'codespan':
        return (
          <Text key={index} style={{ fontFamily: 'Courier' }}>
            {token.text}
          </Text>
        )
      case 'blockquote':
        return (
          <Text key={index} style={{ fontStyle: 'italic' }}>
            │ {children()}
          </Text>
        )
      case 'list':
        return token.items.map((item: Tokens.ListItem, i: number) => (
          <Text key={i}>
            {i ? '\n' : ''}
            {item.task
              ? item.checked
                ? '☑ '
                : '☐ '
              : token.ordered
                ? Number(token.start) + i + '. '
                : '• '}
            {item.tokens && renderTokens(item.tokens, depth + 1)}
          </Text>
        ))
      case 'link':
        return (
          <Text key={index} style={{ textDecorationLine: 'underline' }}>
            {children()} ({token.href})
          </Text>
        )
      case 'image':
        return '[' + (token.text || 'Image') + ']'
      case 'br':
        return '\n'
      default:
        return token.raw
    }
  })
}

export const Markdown = memo(function Markdown({ source }: { source: string }) {
  const theme = useTheme()
  let content: ReactNode = source
  const videos = new Set<string>()
  const images = new Map<string, string>()
  if (source.length <= 50000) {
    try {
      const tokens = marked.lexer(source)
      content = renderTokens(tokens)
      marked.walkTokens(tokens, (token) => {
        if (token.type === 'code' && token.lang === 'video')
          videos.add(token.text.trim())
        if (token.type === 'image')
          images.set(token.href, token.text || 'image')
      })
    } catch {
      // Keep malformed or deeply nested notes readable in source form.
    }
  }
  return (
    <>
      <Text
        selectable
        style={{
          color: theme['text-primary'],
          fontSize: 16,
          fontFamily: 'Inter',
          lineHeight: 26,
        }}
      >
        {content}
      </Text>
      {Array.from(videos, (source) => (
        <NoteVideo key={source} source={source} />
      ))}
      {Array.from(images, ([url, label]) => (
        <NoteImage key={url} url={url} label={label} />
      ))}
    </>
  )
})

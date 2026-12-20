import { videoSource } from '../../../packages/notes/media'
import { useState } from 'react'
import { Image, View } from 'react-native'
import { Action, Body } from './ui'

export function NoteImage({ url, label }: { url: string; label: string }) {
  const [state, change] = useState<'idle' | 'load' | 'error'>('idle')
  let host
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password)
      return null
    host = parsed.host
  } catch {
    return null
  }
  return (
    <View style={{ gap: 8 }}>
      {state === 'load' ? (
        <Image
          source={{ uri: url }}
          resizeMode="contain"
          accessible
          accessibilityLabel={label}
          style={{ height: 220, width: '100%' }}
          onError={() => change('error')}
        />
      ) : (
        <>
          {state === 'error' && <Body>Image unavailable</Body>}
          <Action
            title={'Load ' + label + ' from ' + host}
            onPress={() => change('load')}
          />
        </>
      )}
    </View>
  )
}

function NativeVideo({ url }: { url: string }) {
  const { VideoView, useVideoPlayer } =
    require('expo-video') as typeof import('expo-video')
  const player = useVideoPlayer(url)
  return (
    <VideoView
      player={player}
      nativeControls
      style={{ width: '100%', aspectRatio: 16 / 9 }}
    />
  )
}

function EmbeddedVideo({ url }: { url: string }) {
  const { WebView } =
    require('react-native-webview') as typeof import('react-native-webview')
  return (
    <View style={{ width: '100%', aspectRatio: 16 / 9 }}>
      <WebView
        source={{ uri: url }}
        incognito
        thirdPartyCookiesEnabled={false}
        allowFileAccess={false}
        allowsFullscreenVideo
        allowsInlineMediaPlayback
        javaScriptCanOpenWindowsAutomatically={false}
        onOpenWindow={() => {}}
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={(request) => request.url === url}
      />
    </View>
  )
}
export function NoteVideo({ source }: { source: string }) {
  const [open, setOpen] = useState(false)
  const video = videoSource(source)
  if (!video) return <Body>Unsupported video URL</Body>
  return (
    <>
      <Action
        title={
          open ? 'Close video' : 'Load video from ' + new URL(video.url).host
        }
        onPress={() => setOpen(!open)}
      />
      {open &&
        (video.kind === 'embed' ? (
          <EmbeddedVideo url={video.url} />
        ) : (
          <NativeVideo url={video.url} />
        ))}
    </>
  )
}

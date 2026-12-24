import { router } from 'expo-router'
import { useWindowDimensions } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Dock, FocusPill } from './home-navigation'
import type { Board } from './api'
import { usePalette } from './ui'

export function Running({ board }: { board?: Board }) {
  const c = usePalette()
  const task = board?.tasks.find((t) => t.id === board.activeSession?.taskId)
  return board?.activeSession && task ? (
    <FocusPill session={board.activeSession} task={task} c={c} />
  ) : null
}

export function MobileDock({
  selected,
}: {
  selected: 'Notes' | 'Calendar' | 'More'
}) {
  const c = usePalette()
  const wide = useWindowDimensions().width >= 768
  if (wide && selected === 'Notes') return null
  return (
    <SafeAreaView
      pointerEvents="box-none"
      edges={{ bottom: 'maximum' }}
      style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        paddingBottom: 8,
        backgroundColor: c.bg,
      }}
    >
      <Dock
        selected={selected}
        home={() => router.navigate('/overview')}
        more={() => router.navigate('/menu')}
      />
    </SafeAreaView>
  )
}

export function back() {
  if (router.canGoBack()) router.back()
  else router.replace('/overview')
}

import { useLocalSearchParams } from 'expo-router'
import { BoardView } from '../src/board-view'
export default function Workspace() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <BoardView key={id} workspaceId={id} />
}

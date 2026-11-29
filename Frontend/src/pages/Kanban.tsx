import { BoardView } from "../components/Ui/board-view"

export default function KanbanPage() {
  return (
    <section aria-label="Kanban workspace" className="dashboard-joined dashboard-kanban">
      <BoardView
        title="Kanban"
        description="Tasks from all your workspaces"
        workspaceId={null}
      />
    </section>
  )
}

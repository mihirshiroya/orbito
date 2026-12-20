'use client'

import { useVisibleRefresh } from '../hooks/use-visible-refresh'
import { useEffect, useMemo, useState } from 'react'
import { useAppDispatch } from '../store'
import { useSelector } from 'react-redux'
import { Plus, Search } from 'lucide-react'
import { ThemedSvg } from '../lib/svg-theme'
import journalRaw from '../assets/10-journal.svg?raw'
import noResultsRaw from '../assets/31-no-results.svg?raw'

import {
  addFolder,
  updateFolder,
  deleteFolder,
  selectFolders,
  fetchFolders,
  type StoredFolder,
} from '../store/slices/notesSlice.ts'

import { FolderCard } from '../components/Ui/folder-card'
import { PixelDivider } from '../components/Ui/pixel-divider'

import {
  FolderDialog,
  type FolderDraft,
} from '../components/Ui/folder-dialog'

import { DeleteFolderDialog } from '../components/Ui/delete-folder-dialog'

export function Notes() {
  const dispatch = useAppDispatch()

  const folders = useSelector(selectFolders) as StoredFolder[]

  const [query, setQuery] = useState('')
  const [mounted, setMounted] = useState(false)

  // ---------------------------------------------------------------------------
  // Folder dialog
  // create = create form
  // edit   = rename form
  // ---------------------------------------------------------------------------

  const [dialogMode, setDialogMode] = useState<
    'create' | 'edit' | null
  >(null)

  const [editingFolder, setEditingFolder] = useState<
    StoredFolder | undefined
  >(undefined)

  // ---------------------------------------------------------------------------
  // Delete confirmation
  // ---------------------------------------------------------------------------

  const [deletingFolder, setDeletingFolder] = useState<
    StoredFolder | undefined
  >(undefined)

  useEffect(() => {
  setMounted(true)

  dispatch(fetchFolders())
}, [dispatch])

  // ---------------------------------------------------------------------------
  // Search
  // ---------------------------------------------------------------------------

  useVisibleRefresh(() => dialogMode || deletingFolder ? undefined : dispatch(fetchFolders()))

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    if (!normalizedQuery) {
      return folders
    }

    return folders.filter((folder) =>
      (folder.title ?? '').toLowerCase().includes(normalizedQuery),
    )
  }, [folders, query])

  const isSearching = query.trim().length > 0

  // ---------------------------------------------------------------------------
  // Open create dialog
  // ---------------------------------------------------------------------------

  function openCreateDialog() {
    setEditingFolder(undefined)
    setDialogMode('create')
  }

  // ---------------------------------------------------------------------------
  // Open rename dialog (directly, no actions popup)
  // ---------------------------------------------------------------------------

  function openRenameDialog(folder: StoredFolder) {
    setEditingFolder(folder)
    setDialogMode('edit')
  }

  // ---------------------------------------------------------------------------
  // Create folder
  // ---------------------------------------------------------------------------

  function handleCreateSubmit(draft: FolderDraft) {
    dispatch(
      addFolder({
        title: draft.title,
        tint: draft.tint,
        icon: draft.icon,
      }),
    )

    closeFolderDialog()
  }

  // ---------------------------------------------------------------------------
  // Rename folder
  // ---------------------------------------------------------------------------

  function handleEditSubmit(draft: FolderDraft) {
    if (!editingFolder) {
      return
    }

    dispatch(
      updateFolder({
        id: editingFolder.id,
        title: draft.title,
        tint: draft.tint,
        icon: draft.icon,
      }),
    )

    closeFolderDialog()
  }

  // ---------------------------------------------------------------------------
  // Close create/edit dialog
  // ---------------------------------------------------------------------------

  function closeFolderDialog() {
    setDialogMode(null)
    setEditingFolder(undefined)
  }

  // ---------------------------------------------------------------------------
  // Delete
  // ---------------------------------------------------------------------------

  function handleDeleteConfirm() {
    if (!deletingFolder) {
      return
    }

    dispatch(deleteFolder(deletingFolder.id))

    setDeletingFolder(undefined)
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="dashboard-joined dashboard-notes flex min-h-full w-full bg-background">
      <section aria-label="Notes workspace" className="flex min-w-0 flex-1 flex-col">
        {/* ----------------------------------------------------------------- */}
        {/* Header                                                            */}
        {/* ----------------------------------------------------------------- */}

        <header className="workspace-toolbar workspace-page-heading flex items-center gap-3">
          <div className="min-w-0">
            <h1 className="app-section-title app-page-title">All notes</h1>
            <p className="app-section-subtitle">
              {!mounted
                ? 'Loading folders…'
                : `${filtered.length} ${filtered.length === 1 ? 'folder' : 'folders'}`}
            </p>
          </div>

          <div className="workspace-search workspace-toolbar-control ml-auto min-w-0 flex-1 font-inter! sm:max-w-xs">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />

            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search folders…"
              aria-label="Search folders"
              className="text-foreground placeholder:text-muted-foreground"
            />
          </div>

          {/* CREATE */}
          <button
            type="button"
            onClick={openCreateDialog}
            aria-label="Create folder"
            className="workspace-toolbar-control flex shrink-0 items-center gap-2 bg-primary px-3.5 text-xs font-semibold text-on-primary hover:bg-primary-pressed"
          >
            <Plus className="size-4" />
            <span className="hidden sm:inline">Create folder</span>
          </button>
        </header>
        <PixelDivider />

        {/* ----------------------------------------------------------------- */}
        {/* Folder list                                                       */}
        {/* ----------------------------------------------------------------- */}

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {!mounted ? (
            <div className="dashboard-folder-grid">
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={index}
                  className="h-[124px] animate-pulse border border-soft bg-gray-tint/50"
                />
              ))}
            </div>
          ) : filtered.length ? (
            <div className="dashboard-folder-grid">
              {filtered.map((folder) => (
                <FolderCard
                  key={folder.id}
                  folder={folder}
                  onEdit={() => openRenameDialog(folder)}
                  onDelete={() => setDeletingFolder(folder)}
                />
              ))}
            </div>
          ) : (
            <div className="flex min-h-[320px] flex-1 flex-col items-center justify-center-safe border-b border-soft px-6 py-10 text-center">
              <ThemedSvg
                raw={isSearching ? noResultsRaw : journalRaw}
                className="mb-4 h-32 w-32 [&>svg]:h-full [&>svg]:w-full"
              />
              <h2 className="app-section-title">
                {isSearching ? 'No matching notes' : 'No notes found'}
              </h2>
              <p className="app-section-subtitle max-w-xs">
                {isSearching
                  ? `Nothing matches "${query.trim()}". Try a different search.`
                  : 'Start a note to capture your thoughts and keep them organized.'}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* =================================================================== */}
      {/* CREATE / RENAME DIALOG                                              */}
      {/* =================================================================== */}

      <FolderDialog
        open={dialogMode !== null}
        mode={dialogMode === 'edit' ? 'edit' : 'create'}
        initial={editingFolder}
        onClose={closeFolderDialog}
        onSubmit={
          dialogMode === 'edit'
            ? handleEditSubmit
            : handleCreateSubmit
        }
      />

      {/* =================================================================== */}
      {/* DELETE CONFIRMATION                                                 */}
      {/* =================================================================== */}

      <DeleteFolderDialog
        open={deletingFolder !== undefined}
        folder={deletingFolder}
        onClose={() => setDeletingFolder(undefined)}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  )
}

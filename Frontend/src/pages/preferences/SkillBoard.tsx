import { useRef, useState } from 'react'
import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd'
import { GripVertical, Link2, Plus, X } from 'lucide-react'
import { Progress } from '../../components/Ui/progress'
import {
  entries,
  moveSkill,
  skillColumns,
  skillProgress,
  summary,
  type Entry,
  type Update,
  type Values,
} from './model'
import { SkillDetails } from './SkillControls'

type Props = { values: Values; saving: boolean; commit: Update; editing?: boolean }

function SkillSummary({ item, field }: { item: Entry; field: string }) {
  const percent = skillProgress(item, field)
  return (
    <>
      <div className="pref-skill-name">
        <GripVertical size={16} />
        {item.name}
      </div>
      <div className="pref-meter">
        <Progress variant="gradient" label={item.name + ' progress'} value={percent} />
        <span>{percent}%</span>
      </div>
      {!!item.resources?.length && (
        <ul>
          {item.resources.map((resource, i) => (
            <li key={i}>
              <Link2 size={13} />
              {resource}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export function SkillBoard({ values, saving, commit, editing = false }: Props) {
  const board = useRef<HTMLDivElement>(null)
  const [origin, setOrigin] = useState<string | null>(null)

  function focusCard(field: string, index: number, editName = false) {
    requestAnimationFrame(() => {
      const card = board.current?.querySelectorAll<HTMLElement>('[data-stage="' + field + '"] .pref-skill')[
        index
      ]
      const target = editName ? card?.querySelector('input') : card
      target?.focus({ preventScroll: true })
      target?.scrollIntoView?.({ block: 'nearest' })
    })
  }

  function drop({ source, destination, mode }: DropResult) {
    setOrigin(null)
    if (mode === 'SNAP') {
      const target = destination ?? source
      focusCard(target.droppableId, target.index)
    }
    if (!destination || saving) return
    const changes = moveSkill(
      values,
      source.droppableId,
      source.index,
      destination.droppableId,
      destination.index,
    )
    if (!changes) return
    commit(changes)
  }

  return (
    <div className="pref-skills">
      <p>Drag cards to move or reorder skills. On touchscreens, press and hold to drag.</p>
      <DragDropContext
        autoScrollerOptions={{ startFromPercentage: 0.12, maxScrollAtPercentage: 0.03 }}
        // Handles identify slots. Keep focus on the board during keyboard moves
        // so the library won't restore it to the skill left in the old slot.
        onBeforeCapture={({ mode }) => {
          if (mode === 'SNAP') board.current?.focus({ preventScroll: true })
        }}
        onDragStart={({ source }) => setOrigin(source.droppableId)}
        onDragEnd={drop}
      >
        <div className="pref-board" tabIndex={-1} ref={board} data-dragging={origin !== null}>
          {skillColumns.map(([field, label, hint]) => {
            const items = entries(values, field)
            const full = items.length >= 100
            const disabled = saving || (full && origin !== field)
            function save(next: Entry[]) {
              commit({ [field]: next })
            }
            return (
              <div key={field} className="pref-column" data-stage={field}>
                <h3>
                  {label}
                  <span>{items.length}</span>
                </h3>
                <Droppable droppableId={field} isDropDisabled={disabled}>
                  {(zone, state) => (
                    <div
                      className="pref-drop"
                      ref={zone.innerRef}
                      {...zone.droppableProps}
                      data-over={state.isDraggingOver}
                      data-disabled={disabled}
                    >
                      {items.map((item, index) => {
                        const title = label + ' ' + (index + 1)
                        const replace = (patch: Partial<Entry>) =>
                          save(items.map((row, i) => (i === index ? { ...row, ...patch } : row)))
                        // The drag source is a slot. Renaming a skill must not remount its input.
                        const slot = field + '-' + index
                        return (
                          <Draggable
                            key={slot}
                            draggableId={slot}
                            index={index}
                            isDragDisabled={saving || !item.name.trim()}
                          >
                            {(drag, snapshot) => (
                              <article
                                ref={drag.innerRef}
                                {...drag.draggableProps}
                                {...drag.dragHandleProps}
                                className="pref-skill"
                                data-dragging={snapshot.isDragging}
                                tabIndex={drag.dragHandleProps?.tabIndex ?? -1}
                                aria-label={item.name.trim() ? 'Drag ' + item.name : undefined}
                              >
                                {editing ? (
                                  <>
                                    <div className="pref-line">
                                      <GripVertical size={16} aria-hidden />
                                      <input
                                        aria-label={title}
                                        value={item.name}
                                        maxLength={1500}
                                        placeholder={hint}
                                        required={!!item.resources?.some((r) => r.trim())}
                                        pattern=".*\S.*"
                                        onChange={(event) => replace({ name: event.target.value })}
                                      />
                                      <button
                                        type="button"
                                        aria-label={'Remove ' + title}
                                        onClick={() => save(items.filter((_, i) => i !== index))}
                                      >
                                        <X size={15} />
                                      </button>
                                    </div>
                                    <SkillDetails field={field} title={title} item={item} replace={replace} />
                                  </>
                                ) : (
                                  <SkillSummary item={item} field={field} />
                                )}
                              </article>
                            )}
                          </Draggable>
                        )
                      })}
                      {zone.placeholder}
                      {!items.length && !state.isDraggingOver && (
                        <span className="pref-drop-empty">Drop a skill here</span>
                      )}
                    </div>
                  )}
                </Droppable>
                {editing && (
                  <button
                    type="button"
                    className="pref-add"
                    aria-label={'Add to ' + label}
                    disabled={full || items.some((item) => !item.name.trim())}
                    onClick={() => {
                      save([...items, { name: '' }])
                      focusCard(field, items.length, true)
                    }}
                  >
                    <Plus size={14} />
                    Add {field === 'courses' ? 'course' : 'skill'}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </DragDropContext>
      {values.resources && <p>Previous learning resources · {summary(values, 'resources')}</p>}
    </div>
  )
}

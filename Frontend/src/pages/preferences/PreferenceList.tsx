import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd'
import { CalendarDays, Flame, GripVertical, Link2, Pencil, Plus } from 'lucide-react'
import { format, isValid, parseISO } from 'date-fns'
import { PixelDivider } from '../../components/Ui/pixel-divider'
import { Progress } from '../../components/Ui/progress'
import {
  entries,
  moveSkill,
  sections,
  skillColumns,
  skillProgress,
  summary,
  type Streaks,
  type Values,
} from './model'
import { MoveSkill } from './SkillControls'

type Props = {
  values: Values
  saving: boolean
  commit: (changes: Values) => void
}

function SkillBoard({ values, saving, commit }: Props) {
  function move(from: string, index: number, to: string, position?: number) {
    const changes = moveSkill(values, from, index, to, position)
    if (changes && !saving) commit(changes)
  }
  function drop({ source, destination }: DropResult) {
    if (destination) move(source.droppableId, source.index, destination.droppableId, destination.index)
  }
  return (
    <>
      <p>Drag a skill between lists or use Move to. Edit to update progress and resources.</p>
      <DragDropContext onDragEnd={drop}>
        <div className="pref-board">
          {skillColumns.map(([key, label]) => {
            const items = entries(values, key)
            const occurrences = new Map<string, number>()
            // Droppable renders again while hovering. Calculate IDs outside that callback.
            const ids = items.map(({ name }) => {
              const occurrence = (occurrences.get(name) ?? 0) + 1
              occurrences.set(name, occurrence)
              return key + ':' + occurrence + ':' + encodeURIComponent(name)
            })
            return (
              <div key={key} className="pref-column" data-stage={key}>
                <h3>
                  {label}
                  <span>{items.length}</span>
                </h3>
                <Droppable droppableId={key} isDropDisabled={saving}>
                  {(zone, state) => (
                    <div
                      className="pref-drop"
                      ref={zone.innerRef}
                      {...zone.droppableProps}
                      data-over={state.isDraggingOver}
                    >
                      {items.map((item, index) => {
                        const id = ids[index]
                        const percent = skillProgress(item, key)
                        return (
                          <Draggable key={id} draggableId={id} index={index} isDragDisabled={saving}>
                            {(drag, snapshot) => (
                              <article
                                ref={drag.innerRef}
                                {...drag.draggableProps}
                                className="pref-skill"
                                data-dragging={snapshot.isDragging}
                              >
                                <div
                                  className="pref-skill-name"
                                  {...drag.dragHandleProps}
                                  aria-label={'Drag ' + item.name}
                                >
                                  <GripVertical size={16} />
                                  {item.name}
                                </div>
                                <div className="pref-meter">
                                  <Progress
                                    variant="gradient"
                                    label={item.name + ' progress'}
                                    value={percent}
                                  />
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
                                <MoveSkill
                                  field={key}
                                  name={item.name}
                                  values={values}
                                  disabled={saving}
                                  move={(to) => move(key, index, to)}
                                />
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
              </div>
            )
          })}
        </div>
      </DragDropContext>
      {values.resources && <p>Previous learning resources · {summary(values, 'resources')}</p>}
    </>
  )
}

function Goals({ values, field, saving, commit }: Props & { field: string }) {
  const goals = entries(values, field)
  return goals.map((item, index) => {
    const date = item.date && parseISO(item.date)
    return (
      <label className="pref-goal" key={index}>
        <input
          type="checkbox"
          checked={!!item.completed}
          disabled={saving}
          aria-label={'Completed ' + item.name}
          onChange={(event) => {
            const completed = event.target.checked
            commit({ [field]: goals.map((goal, i) => (i === index ? { ...goal, completed } : goal)) })
          }}
        />
        <span>{item.name}</span>
        {date && isValid(date) && (
          <time dateTime={item.date}>
            <CalendarDays size={13} />
            {format(date, 'MMM d, yyyy')}
          </time>
        )}
      </label>
    )
  })
}

function Habits({ values, field, streaks }: { values: Values; field: string; streaks: Streaks }) {
  return entries(values, field).map((item, index) => {
    const count = streaks[field]?.[index] ?? 0
    return (
      <div className="pref-habit" key={index}>
        <span>{item.name}</span>
        <span className="pref-streak" data-active={count > 0}>
          <Flame size={15} aria-hidden />
          {count} {count === 1 ? 'day' : 'days'}
        </span>
      </div>
    )
  })
}

export function PreferenceList({
  edit,
  streaks,
  ...props
}: Props & { edit: (index: number) => void; streaks: Streaks }) {
  const { values, saving } = props
  function renderSection(index: number) {
    const section = sections[index]
    const filled = section.fields.filter(([key]) => summary(values, key))
    return (
      <section key={section.title} className="pref-section" data-section={index}>
        <header>
          <h2>{section.title}</h2>
          <button aria-label={'Edit ' + section.title} disabled={saving} onClick={() => edit(index)}>
            {filled.length ? (
              <>
                <Pencil size={14} />
                Edit
              </>
            ) : (
              <>
                <Plus size={15} />
                Add
              </>
            )}
          </button>
        </header>
        {index === 4 && filled.length ? (
          <SkillBoard {...props} />
        ) : !filled.length ? (
          <p>
            {section.fields
              .slice(0, 3)
              .map((f) => f[1])
              .join(' · ')}
          </p>
        ) : (
          <>
            {index === 3 && filled.some(([key]) => streaks[key]) && (
              <p>Daily streaks update when you check in at the end of your day.</p>
            )}
            <dl>
              {filled.map(([key, label]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>
                    {index === 1 ? (
                      <Goals {...props} field={key} />
                    ) : ['habits', 'build', 'reduce'].includes(key) ? (
                      <Habits values={values} field={key} streaks={streaks} />
                    ) : (
                      summary(values, key)
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </section>
    )
  }

  return (
    <div className="pref-list">
      {[
        [0, 2],
        [1, 3],
      ].map(([left, right]) => (
        <div key={left}>
          <PixelDivider />
          <div className="pref-row">
            <div className="dashboard-divided-block">
              {renderSection(left)}
              <PixelDivider orientation="vertical" />
            </div>
            {renderSection(right)}
          </div>
        </div>
      ))}
      <PixelDivider />
      {renderSection(4)}
      <PixelDivider />
      {renderSection(5)}
    </div>
  )
}

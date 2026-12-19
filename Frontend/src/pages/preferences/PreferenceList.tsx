import { CalendarDays, Flame, Pencil, Plus } from 'lucide-react'
import { format, isValid, parseISO } from 'date-fns'
import { PixelDivider } from '../../components/Ui/pixel-divider'
import { entries, sections, summary, type Streaks, type Values } from './model'
import { SkillBoard } from './SkillBoard'

type Props = {
  values: Values
  saving: boolean
  commit: (changes: Values) => void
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

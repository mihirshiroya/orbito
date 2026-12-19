import { useId } from 'react'
import { ArrowRight, Check, Link2, Moon, Plus, Sun, X } from 'lucide-react'
import { DateTimePicker } from '../../components/Ui/date-time-picker'
import { Choice, Time } from './Pickers'
import { MoveSkill, SkillProgress } from './SkillControls'
import {
  entries,
  sections,
  skillProgress,
  moveSkill,
  skillColumns,
  type Entry,
  type Update,
  type Values,
} from './model'

type Props = { values: Values; update: Update }
const occupations = [
  'Student',
  'Developer',
  'Designer',
  'Entrepreneur',
  'Freelancer',
  'Educator',
  'Researcher',
  'Manager',
  'Healthcare professional',
  'Writer',
  'Consultant',
  'Job seeker',
]
const interests = [
  'Art',
  'Business',
  'Design',
  'Finance',
  'Fitness',
  'Languages',
  'Literature',
  'Music',
  'Photography',
  'Science',
  'Technology',
  'Travel',
  'Writing',
]

function Routine({ values, update }: Props) {
  return ['weekday', 'weekend'].map((day, index) => {
    const title = index ? 'Weekend' : 'Weekday'
    return (
      <section key={day} className="pref-block">
        <h3>
          {index ? <Moon size={16} /> : <Sun size={16} />}
          {title}s
        </h3>
        <div className="pref-pair">
          {['Wake', 'Sleep'].map((key, i) => {
            const label = i ? 'Bedtime' : 'Wake-up'
            return (
              <div key={key} className="pref-group">
                {label}
                <Time
                  label={title + ' ' + label}
                  placeholder="Set time"
                  value={String(values[day + key] || '')}
                  change={(v) => update({ [day + key]: v })}
                />
              </div>
            )
          })}
        </div>
        {['Work', 'Study'].map((type) => {
          const key = day + type
          const value = String(values[key] || '')
          const legacy = value && !/^(\d\d:\d\d)?–(\d\d:\d\d)?$/.test(value)
          const range = legacy ? [] : value.split('–')
          return (
            <div key={key} className="pref-group">
              {type} hours
              {legacy && <p>Previously saved: {value}</p>}
              <div className="pref-range">
                {['Start', 'End'].map((side, i) => (
                  <Time
                    key={side}
                    placeholder={side}
                    label={title + ' ' + type + ' ' + side}
                    value={range[i] || ''}
                    change={(time) => {
                      const start = i ? range[0] || '' : time
                      const end = i ? time : range[1] || ''
                      update({ [key]: start || end ? start + '–' + end : '' })
                    }}
                  />
                ))}
              </div>
            </div>
          )
        })}
      </section>
    )
  })
}

// Adding or moving an entry can put it beyond the scrollable viewport.
function focusEntry(field: string, index: number) {
  requestAnimationFrame(() => {
    const input = document.getElementById('preference-' + field + '-' + index)
    input?.focus({ preventScroll: true })
    input?.closest('.pref-item')?.scrollIntoView?.({ block: 'center' })
  })
}

function ItemList({
  values,
  update,
  field,
  label,
  hint,
}: Props & { field: string; label: string; hint?: string }) {
  const id = useId()
  const items = entries(values, field)
  const rows = items.length ? items : [{ name: '' }]
  const dated = sections[1].fields.some(([key]) => key === field)
  const skill = skillColumns.some(([key]) => key === field)
  const destination = field === 'acquire' ? 'courses' : field === 'courses' ? 'skills' : ''
  const noun = skill
    ? field === 'courses'
      ? 'course'
      : 'skill'
    : dated
      ? 'goal'
      : field === 'commitments'
        ? 'commitment'
        : 'habit'
  const save = (next: Entry[]) => update({ [field]: next })
  return (
    <section className="pref-block">
      <h3>{label}</h3>
      {rows.map((item, index) => {
        const replace = (patch: Partial<Entry>) =>
          save(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))
        const remaining = rows.filter((_, i) => i !== index)
        const resources = item.resources || []
        function move(to: string, complete = false) {
          const patch = moveSkill(values, field, index, to, undefined, complete)
          if (!patch) return
          update(patch)
          focusEntry(to, patch[to].length - 1)
        }
        const title = label + ' ' + (index + 1)
        return (
          <div key={index} className="pref-item">
            <div className="pref-line">
              {dated && (
                <input
                  type="checkbox"
                  className="pref-check"
                  aria-label={'Completed ' + title}
                  disabled={!item.name.trim()}
                  checked={!!item.completed}
                  onChange={(event) => replace({ completed: event.target.checked })}
                />
              )}
              <input
                id={'preference-' + field + '-' + index}
                aria-label={title}
                value={item.name}
                placeholder={hint}
                maxLength={1500}
                required={!!item.date || resources.some((r) => r.trim())}
                pattern=".*\S.*"
                onChange={(e) => replace({ name: e.target.value })}
              />
              {(item.name || rows.length > 1 || item.date || resources.length > 0) && (
                <button type="button" aria-label={'Remove ' + title} onClick={() => save(remaining)}>
                  <X size={15} />
                </button>
              )}
            </div>
            {dated && (
              <div className="pref-date">
                <span id={id + index}>Target date</span>
                <DateTimePicker
                  labelId={id + index}
                  mode="date"
                  placeholder="Choose date"
                  value={item.date || ''}
                  displayFormat="MMM d, yyyy"
                  onChange={(date) => replace({ date })}
                />
              </div>
            )}
            {skill && (item.name || resources.length > 0) && (
              <>
                <SkillProgress
                  label={title}
                  value={skillProgress(item, field)}
                  change={(progress) => replace({ progress })}
                />
                {resources.map((resource, r) => (
                  <div className="pref-line" key={r}>
                    <Link2 size={15} />
                    <input
                      autoFocus={!resource}
                      aria-label={title + ' resource ' + (r + 1)}
                      value={resource}
                      maxLength={1500}
                      placeholder="Book, course or link"
                      onChange={(e) =>
                        replace({ resources: resources.map((v, j) => (j === r ? e.target.value : v)) })
                      }
                    />
                    <button
                      type="button"
                      aria-label={'Remove resource ' + (r + 1)}
                      onClick={() => replace({ resources: resources.filter((_, j) => j !== r) })}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
                <div className="pref-actions">
                  <button
                    type="button"
                    disabled={resources.length >= 100}
                    onClick={() => replace({ resources: [...resources, ''] })}
                  >
                    <Plus size={14} />
                    Add resource
                  </button>
                  <MoveSkill
                    values={values}
                    field={field}
                    name={item.name}
                    disabled={!item.name.trim()}
                    move={move}
                  />
                  {destination && (
                    <button
                      type="button"
                      disabled={!item.name.trim() || entries(values, destination).length >= 100}
                      onClick={() => move(destination, destination === 'skills')}
                    >
                      {destination === 'courses' ? (
                        <>
                          Start course <ArrowRight size={14} />
                        </>
                      ) : (
                        <>
                          <Check size={14} />
                          Mark complete
                        </>
                      )}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )
      })}
      <button
        className="pref-add"
        type="button"
        aria-label={'Add to ' + label}
        disabled={!rows.at(-1)?.name.trim() || rows.length >= 100}
        onClick={() => {
          save([...rows, { name: '' }])
          focusEntry(field, rows.length)
        }}
      >
        <Plus size={14} />
        Add {noun}
      </button>
    </section>
  )
}

export function Fields({ step, values, update }: Props & { step: number }) {
  if (step === 0)
    return (
      <>
        <label className="pref-group">
          Preferred name
          <input
            placeholder="Your name"
            maxLength={1500}
            value={String(values.name || '')}
            onChange={(e) => update({ name: e.target.value })}
          />
        </label>
        <Choice
          label="Occupation"
          options={occupations}
          selected={values.occupation ? [String(values.occupation)] : []}
          change={(selected) => update({ occupation: selected[0] || '' })}
        />
        <Choice
          multiple
          label="Areas of interest"
          options={interests}
          selected={entries(values, 'interests').map((item) => item.name)}
          change={(selected) => update({ interests: selected.map((name) => ({ name })) })}
        />
      </>
    )
  if (step === 5) {
    const options: Record<string, string[]> = {
      personality: ['Friendly', 'Professional', 'Strict'],
      assistance: ['Proactive', 'On demand'],
      reminders: ['Never', 'Weekly', 'Daily', 'Twice a day', 'Hourly'],
    }
    return sections[step].fields.map(([key, label]) => (
      <fieldset key={key}>
        <legend className="mb-2 font-semibold">{label}</legend>
        <div className="pref-actions pref-ai">
          {['', ...options[key]].map((option) => (
            <button
              type="button"
              key={option}
              aria-pressed={(values[key] || '') === option}
              onClick={() => update({ [key]: option })}
            >
              {option || 'No preference'}
            </button>
          ))}
        </div>
      </fieldset>
    ))
  }
  if (step === 2) return <Routine values={values} update={update} />
  return (
    <>
      {step === 3 && (
        <section className="pref-block">
          <h3>Task reminders</h3>
          <p>Check in while a task is running.</p>
          <div className="pref-interval" role="group" aria-label="Task check-in interval">
            {['5', '10', '15', '30'].map((minutes) => (
              <button
                key={minutes}
                type="button"
                aria-pressed={(values.reminderMinutes || '15') === minutes}
                onClick={() => update({ reminderMinutes: minutes })}
              >
                {minutes} min
              </button>
            ))}
          </div>
        </section>
      )}
      {step === 4 && (
        <p>Move skills between lists at any time. Resources and progress travel with each skill.</p>
      )}
      {sections[step].fields.map(([field, label, hint]) => {
        if (field === 'reminderMinutes') return null
        if (field === 'resources')
          return values.resources ? (
            <p key={field}>
              {label}: {String(values.resources)}
            </p>
          ) : null
        return <ItemList key={field} {...{ field, label, hint, values, update }} />
      })}
    </>
  )
}

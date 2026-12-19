import type { ReactNode } from 'react'
import { Link2, Plus, X, ChevronDown } from 'lucide-react'
import { Progress } from '../../components/Ui/progress'
import { entries, skillColumns, skillProgress, type Entry, type Values } from './model'

export function MoveSkill({
  values,
  field,
  name,
  move,
  disabled,
}: {
  values: Values
  field: string
  name: string
  move: (to: string) => void
  disabled?: boolean
}) {
  return (
    <label className="pref-move">
      Move to <ChevronDown size={13} />
      <select
        aria-label={'Move ' + name + ' to'}
        value=""
        disabled={disabled}
        onChange={(event) => move(event.target.value)}
      >
        <option value="" disabled>
          Move to
        </option>
        {skillColumns
          .filter(([key]) => key !== field)
          .map(([key, label]) => (
            <option key={key} value={key} disabled={entries(values, key).length >= 100}>
              {label}
            </option>
          ))}
      </select>
    </label>
  )
}

function SkillProgress({
  label,
  value,
  change,
}: {
  label: string
  value: number
  change: (progress: number) => void
}) {
  return (
    <div className="pref-skill-progress">
      <span>Progress</span>
      <div className="pref-slider">
        <Progress variant="gradient" value={value} />
        <input
          type="range"
          min="0"
          max="100"
          aria-label={label + ' progress'}
          aria-valuetext={value + '%'}
          value={value}
          onChange={(event) => change(event.target.valueAsNumber)}
        />
      </div>
      <label>
        <input
          type="number"
          aria-label={label + ' percentage'}
          min={0}
          max={100}
          value={value}
          onFocus={(event) => event.target.select()}
          onChange={(event) => change(Math.min(100, Math.max(0, Math.round(Number(event.target.value)))))}
        />
        %
      </label>
    </div>
  )
}

export function SkillDetails({
  title,
  field,
  item,
  replace,
  children,
}: {
  title: string
  field: string
  item: Entry
  replace: (changes: Partial<Entry>) => void
  children?: ReactNode
}) {
  const resources = item.resources ?? []
  return (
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
            onChange={(e) => replace({ resources: resources.map((v, j) => (j === r ? e.target.value : v)) })}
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

        {children}
      </div>
    </>
  )
}

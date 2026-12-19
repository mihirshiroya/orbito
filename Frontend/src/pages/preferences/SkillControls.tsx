import { ChevronDown } from 'lucide-react'
import { Progress } from '../../components/Ui/progress'
import { entries, skillColumns, type Values } from './model'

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

export function SkillProgress({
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

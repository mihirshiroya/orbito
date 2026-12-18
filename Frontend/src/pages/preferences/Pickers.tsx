import { useId, useRef, useState } from 'react'
import { Check, ChevronDown, Clock3, Plus, Search, X } from 'lucide-react'
import { AnchoredPopover } from '../../components/Ui/popup'

export function Choice({
  label,
  options,
  selected,
  change,
  multiple = false,
}: {
  label: string
  options: string[]
  selected: string[]
  change: (values: string[]) => void
  multiple?: boolean
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const id = useId()
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState('')
  const query = filter.trim().toLowerCase()
  const choices = [...new Set([...selected, ...options])]
  const custom = query && !choices.some((choice) => choice.toLowerCase() === query)
  function choose(value: string) {
    const removing = selected.includes(value)
    change(removing ? selected.filter((item) => item !== value) : multiple ? [...selected, value] : [value])
    setFilter('')
    if (!multiple) {
      setOpen(false)
      ref.current?.focus()
    }
  }
  return (
    <div className="pref-group">
      <label htmlFor={id}>{label}</label>
      <button
        id={id}
        type="button"
        ref={ref}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="pref-trigger"
        onClick={() => {
          setFilter('')
          setOpen(!open)
        }}
      >
        <span>
          {multiple
            ? selected.length
              ? selected.length + ' selected'
              : 'Choose one or more'
            : selected[0] || 'Choose an occupation'}
        </span>
        <ChevronDown size={16} />
      </button>
      {multiple && selected.length > 0 && (
        <div className="pref-chips">
          {selected.map((value) => (
            <button key={value} type="button" aria-label={'Remove ' + value} onClick={() => choose(value)}>
              {value}
              <X size={13} />
            </button>
          ))}
        </div>
      )}
      <AnchoredPopover
        anchorRef={ref}
        open={open}
        onClose={() => setOpen(false)}
        matchWidth
        fitViewport
        className="pref-menu"
      >
        <div role="dialog" aria-label={label}>
          <div className="pref-search">
            <Search size={15} />
            <input
              autoFocus
              aria-label={'Search ' + label}
              value={filter}
              maxLength={100}
              placeholder="Search or add your own"
              onChange={(e) => setFilter(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  const match = choices.find((item) => item.toLowerCase() === query)
                  if (query) choose(match || filter.trim())
                }
              }}
            />
          </div>
          <div className="pref-options">
            {choices
              .filter((option) => option.toLowerCase().includes(query))
              .map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={selected.includes(option)}
                  onClick={() => choose(option)}
                >
                  {option}
                  {selected.includes(option) && <Check size={16} />}
                </button>
              ))}
            {custom && (
              <button type="button" onClick={() => choose(filter.trim())}>
                Add “{filter.trim()}” <Plus size={16} />
              </button>
            )}
          </div>
          {multiple && (
            <button
              type="button"
              className="pref-done"
              onClick={() => {
                setOpen(false)
                ref.current?.focus()
              }}
            >
              Done
            </button>
          )}
        </div>
      </AnchoredPopover>
    </div>
  )
}

export function Time({
  label,
  value,
  change,
  placeholder,
}: {
  label: string
  value: string
  change: (time: string) => void
  placeholder: string
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [minutes, setMinutes] = useState(false)
  const [hour, minute] = draft.split(':').map(Number)
  const pad = (n: number) => String(n).padStart(2, '0')
  const setTime = (h: number, m: number) => setDraft(pad(h) + ':' + pad(m))
  const angle = minutes ? minute * 6 : hour * 30
  function choose(n: number) {
    if (minutes) setTime(hour, n)
    else {
      setTime((n % 12) + (hour >= 12 ? 12 : 0), minute)
      setMinutes(true)
    }
  }
  function apply(time: string) {
    change(time)
    setOpen(false)
    ref.current?.focus()
  }
  return (
    <>
      <button
        type="button"
        className="pref-trigger"
        ref={ref}
        aria-label={label + (value ? ' ' + value : '')}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          setMinutes(false)
          setDraft(value || '09:00')
          setOpen(!open)
        }}
      >
        <Clock3 size={14} />
        {value || placeholder}
      </button>
      <AnchoredPopover
        anchorRef={ref}
        open={open}
        onClose={() => setOpen(false)}
        fitViewport
        className="pref-menu pref-clock"
      >
        <div role="dialog" aria-label={label}>
          <strong>{label}</strong>
          <div className="clock-readout">
            <button
              type="button"
              autoFocus
              aria-label="Hour"
              aria-pressed={!minutes}
              onClick={() => setMinutes(false)}
            >
              {pad(hour % 12 || 12)}
            </button>
            :
            <button type="button" aria-label="Minute" aria-pressed={minutes} onClick={() => setMinutes(true)}>
              {pad(minute)}
            </button>
            {['AM', 'PM'].map((period, i) => (
              <button
                key={period}
                type="button"
                aria-pressed={Math.floor(hour / 12) === i}
                onClick={() => setTime((hour % 12) + i * 12, minute)}
              >
                {period}
              </button>
            ))}
          </div>
          <div className="clock-face">
            <span style={{ transform: 'rotate(' + angle + 'deg)' }} />
            {Array.from({ length: 12 }, (_, i) => {
              const n = minutes ? i * 5 : i || 12
              const theta = (i * Math.PI) / 6
              return (
                <button
                  type="button"
                  key={i}
                  aria-pressed={minutes ? minute === n : (hour % 12 || 12) === n}
                  style={{ left: 50 + 39 * Math.sin(theta) + '%', top: 50 - 39 * Math.cos(theta) + '%' }}
                  onClick={() => choose(n)}
                >
                  {minutes ? pad(n) : n}
                </button>
              )
            })}
            <div>
              <button
                type="button"
                aria-label="Decrease time"
                onClick={() => (minutes ? choose((minute + 59) % 60) : setTime((hour + 23) % 24, minute))}
              >
                −
              </button>
              <button
                type="button"
                aria-label="Increase time"
                onClick={() => (minutes ? choose((minute + 1) % 60) : setTime((hour + 1) % 24, minute))}
              >
                +
              </button>
            </div>
          </div>
          <div className="pref-pair">
            <button type="button" onClick={() => apply('')}>
              Clear
            </button>
            <button type="button" className="pref-done" onClick={() => apply(draft)}>
              Apply
            </button>
          </div>
        </div>
      </AnchoredPopover>
    </>
  )
}

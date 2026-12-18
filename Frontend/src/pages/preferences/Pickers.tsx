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
  const [hour, minute] = draft.split(':')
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
          <div className="pref-pair">
            {[24, 60].map((count, index) => (
              <label key={count}>
                {index ? 'Minute' : 'Hour'}
                <select
                  aria-label={index ? 'Minute' : 'Hour'}
                  autoFocus={!index}
                  value={index ? minute : hour}
                  onChange={(e) =>
                    setDraft(index ? hour + ':' + e.target.value : e.target.value + ':' + minute)
                  }
                >
                  {Array.from({ length: count }, (_, n) => (
                    <option key={n}>{String(n).padStart(2, '0')}</option>
                  ))}
                </select>
              </label>
            ))}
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

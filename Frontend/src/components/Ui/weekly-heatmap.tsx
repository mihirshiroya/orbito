import { useMemo, useState, type CSSProperties } from 'react'
import { type HeatCell, formatMinutes, localDayKey } from './analytics-data'
import { HeatmapLegend, heatmapBackground } from './heatmap-legend'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
type Slot = { key: string; date: Date; minutes: number; future: boolean }
function addDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}
const shortDate = (date: Date) => date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

export function WeeklyHeatmap({ cells, weeks = 12 }: { cells: HeatCell[]; weeks?: number }) {
  const [active, setActive] = useState<Slot | null>(null)
  const { columns, rows, max, totalMinutes, activeDays } = useMemo(() => {
    const today = new Date()
    const todayKey = localDayKey(today)
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
    const firstWeek = addDays(monday, -7 * (weeks - 1))
    const minutesByDate = new Map(cells.map(cell => [cell.date, cell.minutes]))
    const columns = Array.from({ length: weeks }, (_, i) => addDays(firstWeek, i * 7))
    const rows: Slot[][] = DAYS.map((_, day) => columns.map(week => {
      const date = addDays(week, day)
      const key = localDayKey(date)
      return { key, date, minutes: Math.max(0, minutesByDate.get(key) ?? 0), future: key > todayKey }
    }))
    const past = rows.flat().filter(slot => !slot.future)
    return { columns, rows, max: Math.max(1, ...past.map(slot => slot.minutes)),
      totalMinutes: past.reduce((sum, slot) => sum + slot.minutes, 0),
      activeDays: past.filter(slot => slot.minutes > 0).length }
  }, [cells, weeks])

  return (
    <section className="workspace-panel focus-heatmap focus-heatmap--weekly flex h-full min-h-0 w-full flex-col" style={{ '--heatmap-columns': weeks } as CSSProperties} aria-labelledby="weekly-heatmap-title">
      <header className="heatmap-header">
        <div>
          <h3 id="weekly-heatmap-title" className="app-section-title">Weekly heatmap</h3>
          <p className="app-section-subtitle" aria-live="polite">
            {active
              ? `${shortDate(active.date)} · ${formatMinutes(active.minutes)} focused`
              : `${activeDays} active ${activeDays === 1 ? 'day' : 'days'} · ${formatMinutes(totalMinutes)} focused in the last ${weeks} weeks`}
          </p>
        </div>
        <HeatmapLegend />
      </header>
      <div className="heatmap-scroll" role="region" aria-label="Scrollable weekly focus calendar" tabIndex={0}>
        <table className="heatmap-tiles heatmap-table" onMouseLeave={() => setActive(null)}>
          <caption className="sr-only">Focus minutes by weekday over the last {weeks} weeks. Outlined tiles indicate future days.</caption>
          <colgroup>
            <col className="heatmap-day-column" />
            {columns.map((date) => <col key={localDayKey(date)} />)}
          </colgroup>
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">Week starting</span></th>
              {columns.map((date, index) => (
                <th key={localDayKey(date)} scope="col">
                  <span className="sr-only">{shortDate(date)}</span>
                  {(index === 0 || date.getMonth() !== columns[index - 1].getMonth()) && (
                    <span className="heatmap-week-label" aria-hidden="true">
                      {date.toLocaleDateString(undefined, { month: 'short' })}
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{rows.map((row, day) => <tr key={DAYS[day]}>
            <th scope="row">{DAYS[day]}</th>
            {row.map(slot => <td key={slot.key}>
              {slot.future ? <span className="heatmap-dot heatmap-dot--future" title={`${shortDate(slot.date)}: future day`} /> : (
                <button type="button" className="heatmap-dot" aria-label={`${DAYS[day]}, ${shortDate(slot.date)}: ${formatMinutes(slot.minutes)} focused`}
                  data-active={active?.key === slot.key || undefined}
                  title={`${shortDate(slot.date)} · ${formatMinutes(slot.minutes)}`} style={{ background: heatmapBackground(slot.minutes, max) }}
                  onMouseEnter={() => setActive(slot)} onFocus={() => setActive(slot)} onBlur={() => setActive(null)} />
              )}
            </td>)}
          </tr>)}</tbody>
        </table>
      </div>
    </section>
  )
}

export function dayKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}
export function monthGrid(date: Date) {
  const year = date.getFullYear(),
    month = date.getMonth()
  const offset = (new Date(year, month, 1).getDay() + 6) % 7
  return Array.from(
    { length: 42 },
    (_, i) => new Date(year, month, i + 1 - offset, 12),
  )
}
export function shiftMonth(date: Date, by: number) {
  const month = date.getMonth() + by,
    year = date.getFullYear()
  return new Date(
    year,
    month,
    Math.min(date.getDate(), new Date(year, month + 1, 0).getDate()),
    12,
  )
}
export function scheduled(date: Date, task: { startDate: number | null }) {
  return (
    task.startDate != null && dayKey(new Date(task.startDate)) === dayKey(date)
  )
}

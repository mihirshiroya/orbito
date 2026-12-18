import { useEffect, useState } from 'react'
import {
  BookOpen,
  Check,
  Circle,
  Columns3,
  LayoutDashboard,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from 'lucide-react'

const pages = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Kanban', icon: Columns3 },
  { name: 'Focus', icon: Timer },
  { name: 'Notes', icon: BookOpen },
] as const

const initialTasks = [
  { title: 'Review interview notes', time: '09:00', status: 'Completed' },
  { title: 'Sketch the new homepage', time: '10:30', status: 'In progress' },
  { title: 'Share the first draft', time: '13:00', status: 'To do' },
  { title: 'Plan a usability test', time: '15:30', status: 'To do' },
]
const columns = ['To do', 'In progress', 'Completed']
const week = [95, 140, 75, 120, 60, 0, 160]
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function clock(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

export type PreviewPage = (typeof pages)[number]['name']
export default function DesktopPreview({
  page,
  setPage,
}: {
  page: PreviewPage
  setPage: (page: PreviewPage) => void
}) {
  const [tasks, setTasks] = useState(initialTasks)
  const [note, setNote] = useState(
    'Lead with the product in use. Show how the first sketch became a working prototype.\n\nQuestions for the review\n\n• Is the main action easy to find?\n• Does the layout work on a phone?',
  )
  const [started, setStarted] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [now, setNow] = useState(0)
  const [selected, setSelected] = useState(1)
  const running = started !== null
  const seconds = elapsed + (started === null ? 0 : Math.floor((now - started) / 1000))
  useEffect(() => {
    if (!running) return
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [running])
  function toggleTimer() {
    if (started === null) {
      const start = Date.now()
      setNow(start)
      setStarted(start)
    } else {
      setElapsed(elapsed + Math.floor((Date.now() - started) / 1000))
      setStarted(null)
    }
  }
  function reset() {
    setStarted(null)
    setElapsed(0)
  }
  function change(index: number, status: string) {
    setTasks((current) => current.map((task, i) => (i === index ? { ...task, status } : task)))
  }
  const complete = tasks.filter((task) => task.status === 'Completed').length
  return (
    <section className="ol-demo" aria-label="Interactive workspace preview">
      <div className="ol-demo-top">
        <div>
          <span className="orbito-mark" />
          Orbito <span>/</span> Design studio
        </div>
        <span className="ol-demo-badge">Interactive demo</span>
      </div>
      <div className="ol-demo-body">
        <nav aria-label="Preview pages">
          {pages.map(({ name, icon: Icon }) => (
            <button key={name} aria-pressed={page === name} onClick={() => setPage(name)}>
              <Icon size={16} />
              {name}
              {name === 'Focus' && running && <i />}
            </button>
          ))}
        </nav>
        <div className="ol-demo-main">
          {page === 'Overview' && (
            <>
              <div className="ol-metrics">
                <div>
                  Tasks completed
                  <strong>
                    {complete} <small>/ {tasks.length}</small>
                  </strong>
                </div>
                <div>
                  Completion rate<strong>{Math.round((complete / tasks.length) * 100)}%</strong>
                </div>
                <div>
                  Focus today<strong>2h 40m</strong>
                </div>
                <div>
                  Sessions today<strong>4</strong>
                </div>
              </div>
              <div className="ol-demo-columns">
                <div>
                  <h3>Today’s tasks</h3>
                  {tasks.map(({ title, status, time }, i) => (
                    <button
                      key={title}
                      aria-pressed={status === 'Completed'}
                      onClick={() => change(i, status === 'Completed' ? 'To do' : 'Completed')}
                    >
                      {status === 'Completed' ? <Check size={16} /> : <Circle size={15} />}
                      <span>{title}</span>
                      <small>{time}</small>
                    </button>
                  ))}
                </div>
                <div>
                  <h3>
                    Daily focus <small>Last 7 days</small>
                  </h3>
                  <div className="ol-bars">
                    {week.map((n, i) => (
                      <div key={i} title={weekdays[i] + ': ' + n + ' min'}>
                        <i style={{ height: (n / 180) * 100 + '%' }} />
                        <small>{weekdays[i]}</small>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
          {page === 'Kanban' && (
            <div className="ol-board">
              {columns.map((col) => (
                <div key={col}>
                  <h3>
                    {col}
                    <small>{tasks.filter((task) => task.status === col).length}</small>
                  </h3>
                  {tasks.map(
                    (task, i) =>
                      task.status === col && (
                        <article key={task.title}>
                          {task.title}
                          <select
                            aria-label={'Status of ' + task.title}
                            value={col}
                            onChange={(e) => change(i, e.target.value)}
                          >
                            {columns.map((name) => (
                              <option key={name}>{name}</option>
                            ))}
                          </select>
                        </article>
                      ),
                  )}
                </div>
              ))}
            </div>
          )}
          {page === 'Focus' && (
            <div className="ol-timer">
              <select
                aria-label="Focus task"
                value={selected}
                disabled={running}
                onChange={(e) => {
                  reset()
                  setSelected(Number(e.target.value))
                }}
              >
                {tasks.map(({ title }, i) => (
                  <option key={title} value={i}>
                    {title}
                  </option>
                ))}
              </select>
              <strong role="timer">{clock(seconds)}</strong>
              <div>
                <button className="ol-cta" onClick={toggleTimer}>
                  {running ? <Pause size={15} /> : <Play size={15} />}
                  {running ? 'Pause session' : seconds ? 'Resume session' : 'Start session'}
                </button>
                <button onClick={reset} aria-label="Reset timer">
                  <RotateCcw size={17} />
                </button>
              </div>
            </div>
          )}
          {page === 'Notes' && (
            <div className="ol-note">
              <small>Design studio / Research</small>
              <h3>Homepage ideas</h3>
              <textarea aria-label="Sample note" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

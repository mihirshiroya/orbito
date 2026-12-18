import type { PreviewPage } from './DesktopPreview'
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  Circle,
  Columns3,
  FolderOpen,
  History,
  ListChecks,
  Plus,
  Timer,
  Target,
} from 'lucide-react'

const tools = [
  [Columns3, 'Kanban'],
  [CalendarDays, 'Calendar'],
  [Timer, 'Focus timer'],
  [BookOpen, 'Notes'],
  [FolderOpen, 'Workspaces'],
  [History, 'Sessions'],
  [ListChecks, 'Habits'],
  [ChartNoAxesCombined, 'Analytics'],
] as const

export function ToolStrip() {
  return (
    <section className="ol-tools" aria-label="Workspace tools">
      <p>Everything you need for a day of focused work</p>
      <div>
        {tools.map(([Icon, name]) => (
          <span key={name}>
            <Icon size={21} strokeWidth={1.7} />
            {name}
          </span>
        ))}
      </div>
    </section>
  )
}

const steps = [
  {
    page: 'Kanban',
    icon: CalendarDays,
    title: 'Make a plan you can see.',
    text: 'Turn a project into tasks. Set priorities on your board and give each task a time on your calendar.',
    illustration: (
      <div className="ol-schedule">
        <strong>
          Morning <small>Monday</small>
        </strong>
        {['Check the brief', 'Draft the proposal', 'Review with Ana'].map((task, i) => (
          <div key={task}>
            <small>{String(i + 9).padStart(2, '0')}:00</small>
            <span>{task}</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    page: 'Focus',
    icon: Timer,
    title: 'Give one task your attention.',
    text: 'Start a focus session on the task at hand. Set your own check-in interval so Orbito can ask if you’re still working.',
    illustration: (
      <div className="ol-dial">
        <div>
          <small>Draft the proposal</small>
          <strong>24:08</strong>
          <span>In focus</span>
        </div>
      </div>
    ),
  },
  {
    page: 'Overview',
    icon: ListChecks,
    title: 'Close out the day.',
    text: 'Check off your habits, review completed tasks, and see exactly how much time you spent on each one.',
    illustration: (
      <div className="ol-summary">
        <strong>
          Today’s summary <small>3h 20m</small>
        </strong>
        {['Check the brief', 'Draft the proposal', 'Review with Ana'].map((task, i) => (
          <div key={task}>
            <Check size={14} />
            {task}
            <small>{['35m', '2h', '45m'][i]}</small>
          </div>
        ))}
      </div>
    ),
  },
] as const

export function HowItWorks({ setPage }: { setPage: (page: PreviewPage) => void }) {
  return (
    <section className="ol-section" id="how-it-works">
      <div className="ol-center">
        <span className="ol-tag">How it works</span>
        <h2>
          From the first task
          <br />
          <em>to the last checkmark.</em>
        </h2>
      </div>
      {steps.map(({ page, icon: Icon, title, text, illustration }, i) => (
        <article className="ol-step" key={title}>
          <div>
            <div className="ol-step-icon">
              <Icon size={19} />
              <span>0{i + 1}</span>
            </div>
            <h3>{title}</h3>
            <p>{text}</p>
            <a href="#workspace" onClick={() => setPage(page)}>
              Try {page} <ArrowUpRight size={15} />
            </a>
          </div>
          <div aria-hidden="true">{illustration}</div>
        </article>
      ))}
    </section>
  )
}

const features = [
  [
    'Separate workspaces',
    'Keep a client project, a course, and a side project on separate boards.',
    <div className="ol-folders">
      {['Studio', 'Learning', 'Personal'].map((label) => (
        <span key={label}>
          <FolderOpen size={16} />
          {label}
        </span>
      ))}
    </div>,
  ],
  [
    'Session history',
    'Look back at the time you spent on a task, even across multiple sessions.',
    <div className="ol-history">
      <strong>2h 45m</strong>
      <div>
        {[23, 41, 28, 56, 42, 75, 51, 64, 88, 58, 75, 99].map((v, i) => (
          <i key={i} style={{ height: v + '%' }} />
        ))}
      </div>
    </div>,
  ],
  [
    'Markdown notes',
    'Collect research in folders and turn rough notes into structured documents.',
    <div className="ol-paper">
      <BookOpen size={16} />
      Research notes
      <span />
      <span />
      <span />
    </div>,
  ],
  [
    'Daily habits',
    'Build a habit for 21 consecutive days and Orbito moves it into your existing routine.',
    <div className="ol-habits">
      <strong>Read a chapter</strong>
      <div>{Array.from({ length: 21 }, (_, i) => (i < 17 ? <Check key={i} /> : <Circle key={i} />))}</div>
    </div>,
  ],
  [
    'Goals and skills',
    'Give goals a target date and keep learning resources with the skills you’re building.',
    <div className="ol-goal">
      <Target size={30} />
    </div>,
  ],
  [
    'Focus patterns',
    'Spot your most productive days and hours with weekly and daily heatmaps.',
    <div className="ol-heat">
      {Array.from({ length: 98 }, (_, i) => (
        <i key={i} style={{ opacity: 0.09 + ((i * 37 + i * i) % 17) / 23 }} />
      ))}
    </div>,
  ],
] as const

export function FeatureSections() {
  return (
    <section className="ol-section" id="features">
      <div className="ol-heading">
        <div>
          <span className="ol-tag">Features</span>
          <h2>
            Beyond the
            <br />
            <em>to-do list.</em>
          </h2>
        </div>
        <p>
          Keep the notes behind a project, the habits that support it, and a record of the time you put in.
        </p>
      </div>
      <div className="ol-grid">
        {features.map(([title, description, visual]) => (
          <article key={title}>
            <div aria-hidden="true">{visual}</div>
            <h3>{title}</h3>
            <p>{description}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

const questions = [
  [
    'How do I get started?',
    'Create an account and add a workspace using the plus beside Workspaces. Add a task to your Kanban board, then start your day from the profile menu to enable focus sessions.',
  ],
  [
    'Can I use Orbito in a browser?',
    'Yes. You can plan tasks, take notes, and run focus sessions on the web. The desktop app also offers a floating timer, tray controls, and keyboard shortcuts.',
  ],
  [
    'What happens if I step away during a session?',
    'Orbito checks in at your chosen interval. If you miss a check-in, the task goes on hold. You can resume it when you’re ready.',
  ],
  [
    'Can I change my routine later?',
    'Open Preferences from your profile menu to update your schedule, habits, goals, and check-in interval. You can also skip the initial setup.',
  ],
  [
    'What happens when I end my day?',
    'Orbito pauses your running task, offers a habit check-in if you have habits, and shows a summary of focus time, sessions, and completed tasks.',
  ],
]
export function FaqSection() {
  return (
    <section id="faq" className="ol-section ol-faq">
      <div>
        <span className="ol-tag">FAQ</span>
        <h2>
          Common
          <br />
          <em>questions.</em>
        </h2>
      </div>
      <div>
        {questions.map(([title, text]) => (
          <details key={title}>
            <summary>
              {title}
              <Plus size={17} />
            </summary>
            <p>{text}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

import { useMemo, useState } from 'react'

import { Link } from 'react-router-dom'
import david from '../../assets/goggins-banner.png'
import { PixelShape } from '../../components/Ui/pixel-shape'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '../../components/Ui/empty'
import { ThemedSvg } from '../../lib/svg-theme'
import checklistRaw from '../../assets/02-checklist.svg?raw'
import { ACTIVITY_GLYPHS, ARROW_DOWN, ARROW_UP, CHECK_GLYPH, MOON_GLYPH, OVERVIEW, PALETTE } from '../../lib/consistency'

import {

  Check,

  ChevronDown,

  ChevronRight,

  FolderKanban,

  LockKeyhole,

  Pencil,

} from 'lucide-react'

import type { User } from '../../types'

import type { Achievement, ProfileAnalytics, ProjectSummary } from '../../components/Ui/analytics-data'

import { FOLDER_ICONS, type IconKey } from '../../components/Ui/folder-data'
import { FOLDER_TINTS, normalizeTint } from '../../components/Ui/project-data'
import { FunnelChartCard } from '../../components/Ui/funnel-chart'
import { AchievementMedallion } from '../../components/Ui/achievement-medallion'
import { Progress } from '../../components/Ui/progress'
import { useTaskStore } from '../../store/slices/taskSlice'



/* --------------------------------- shared -------------------------------- */



const eyebrow = 'flex items-center gap-1.5 text-[9px] font-medium tracking-[1.7px]'

const sectionTitle = 'mt-2.5 text-[26px] font-medium leading-[1.35] tracking-[-0.7px]'



/* ------------------------------ achievements ------------------------------ */



export function getAchievements(data: ProfileAnalytics | null) {

  const heatmapHours = (data?.heatmap.reduce((sum, day) => sum + day.minutes, 0) ?? 0) / 60

  const hours = Math.max(data?.totalFocusHours ?? 0, heatmapHours)

  const achievements = (data?.achievements ?? []).map((tier) => {

    const unlocked = tier.unlocked || hours >= tier.requiredHours

    return {

      ...tier,

      unlocked,

      progress: unlocked ? 100 : Math.max(tier.progress, Math.min(100, Math.round((hours / tier.requiredHours) * 100))),

    }

  })

  const current =

    [...achievements].filter((tier) => tier.unlocked).sort((a, b) => b.requiredHours - a.requiredHours)[0] ??

    null

  return { hours, achievements, current }

}



export function ProfileHeader({

  user,

  current,

  onEdit,

}: {

  user: User | null

  current: Achievement | null

  onEdit: () => void

}) {

  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.toUpperCase() || '?'

  const joined = user?.createdAt

    ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })

    : '—'



  return (

    <header className="overflow-hidden border border-soft bg-background">

      <div className="relative h-[150px] overflow-hidden bg-[#131316] sm:h-[170px]">

        <img
          src={david}
          alt="Illustration of David Goggins running through the rain"
          className="absolute inset-0 size-full object-cover object-[85%_center]"
        />

        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#131316]/95 via-[#131316]/55 to-transparent" />

        <figure className="relative flex h-full max-w-[65%] flex-col justify-center gap-2 px-[26px] pb-8 sm:max-w-[55%]">

          <blockquote className="text-pretty text-[15px] font-bold capitalize leading-[1.15] tracking-tight text-white sm:text-xl">
            {"Don't stop when you're tired. Stop when you're done."}
          </blockquote>

          <figcaption className="flex items-center gap-2 text-[10px] font-semibold capitalize text-[#b9a6ff]">
            <span aria-hidden="true" className="h-px w-5 bg-[#6d4aff]" />
            David Goggins
          </figcaption>

        </figure>

      </div>



      <div className="px-[26px]">

        <div className="relative -mt-[37px] size-[82px] rounded-3xl border-[5px] border-[var(--color-background)] shadow-[var(--color-primary)]">

          {user?.avatar ? (

            <img

              src={user.avatar}

              alt={`${user.firstName} ${user.lastName}`}

              referrerPolicy="no-referrer"

              className="size-full rounded-[19px] object-cover"

            />

          ) : (

            <span className="grid size-full place-items-center rounded-[19px] bg-[#e7ddee] text-[25px] font-semibold text-[#705379]">

              {initials}

            </span>

          )}

          {current && (

            <span

              title={`Current earned badge: ${current.title}`}

              role="img"

              aria-label={`Current earned badge: ${current.title}`}

              className="profile-avatar-achievement absolute -right-[8px] -bottom-[3px] inline-flex"

            >

              <AchievementMedallion tier={current} compact />

            </span>

          )}

        </div>



        <div className="mt-[15px] flex items-center justify-between gap-4 mb-[15px]">

          <div>

            <div className="flex flex-wrap items-center gap-[11px]">

              <h1 className="app-section-title app-page-title">

                {user ? `${user.firstName} ${user.lastName}` : 'Your profile'}

              </h1>

              {current && (

                <span className="profile-current-achievement">
                  <AchievementMedallion tier={current} compact />
                  {current.title}

                </span>

              )}

            </div>

            <p className="app-section-subtitle [overflow-wrap:anywhere]">

              {user?.email ?? 'Your own little corner of progress.'}

              <span> · Joined {joined}</span>

            </p>

          </div>

          <button

            type="button"

            onClick={onEdit}

            disabled={!user}

            className="flex items-center gap-[7px] border border-soft px-[11px] py-2 text-[11px] font-medium whitespace-nowrap text-primary transition-colors disabled:opacity-55"

          >

            <Pencil size={13} /> Edit profile

          </button>

        </div>



     

      </div>

    </header>

  )

}



const ACHIEVEMENT_FILTERS = ['All', 'Unlocked', 'In progress', 'Locked'] as const
type AchievementFilter = (typeof ACHIEVEMENT_FILTERS)[number]

const EMPTY_ACHIEVEMENTS: Record<AchievementFilter, string> = {
  All: 'No achievements yet.',
  Unlocked: 'No badges unlocked yet.',
  'In progress': 'No milestone in progress.',
  Locked: 'No locked badges.',
}

export function AchievementsSection({ data, loading }: { data: ProfileAnalytics | null; loading: boolean }) {
  const [filter, setFilter] = useState<AchievementFilter>('All')
  const { hours, achievements } = getAchievements(data)
  const unlockedCount = achievements.filter((tier) => tier.unlocked).length
  const next = achievements.find((tier) => !tier.unlocked)
  const nextProgress = next
    ? Math.min(99, Math.max(next.progress, (hours / next.requiredHours) * 100))
    : 0
  const inProgressId = nextProgress > 0 ? next?.id : undefined
  const badges = achievements.map((tier) => ({
    tier,
    status: tier.unlocked ? 'Unlocked' : tier.id === inProgressId ? 'In progress' : 'Locked',
  }))
  const visible = filter === 'All' ? badges : badges.filter((badge) => badge.status === filter)
  const busy = loading && !data

  return (
    <section
      aria-labelledby="profile-achievements-title"
      aria-busy={busy}
      className="workspace-panel profile-achievement-section"
    >
      <div className="profile-achievement-header">
        <div>
          <h3 id="profile-achievements-title" className="app-section-title">
            Achievements
          </h3>
          {achievements.length > 0 && (
            <p className="app-section-subtitle">
              {unlockedCount} of {achievements.length} unlocked
            </p>
          )}
        </div>
        {achievements.length > 0 && (
          <div className="profile-achievement-filters" role="group" aria-label="Filter achievements">
            {ACHIEVEMENT_FILTERS.map((tab) => (
              <button
                key={tab}
                type="button"
                aria-pressed={filter === tab}
                onClick={() => setFilter(tab)}
                className="profile-achievement-filter"
              >
                {tab}
              </button>
            ))}
          </div>
        )}
      </div>

      {visible.length > 0 ? (
        <ul className="profile-achievement-shelf" data-filter={filter}>
          {visible.map(({ tier, status }) => (
            <li
              key={tier.id}
              data-status={status}
              className="profile-achievement-tile"
            >
              <AchievementMedallion tier={tier} progress={status === 'In progress' ? nextProgress : 0} />
              <h4 className="app-section-title profile-achievement-name">{tier.title}</h4>
              <p className="app-section-subtitle profile-achievement-threshold">
                {tier.requiredHours.toLocaleString()}h of focus
              </p>
              <div className="profile-achievement-status">
                {status === 'In progress' ? (
                  <>
                    <progress aria-label={`${tier.title} progress`} value={nextProgress} max={100} />
                    <span aria-hidden="true">{nextProgress < 1 ? '<1% complete' : `${Math.floor(nextProgress)}% complete`}</span>
                  </>
                ) : (
                  <span>
                    {status === 'Unlocked' ? <Check aria-hidden="true" /> : <LockKeyhole aria-hidden="true" />}
                    {status}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p role="status" className="profile-achievement-empty">
          {busy ? 'Loading achievements…' : !data ? 'Achievements are unavailable.' : EMPTY_ACHIEVEMENTS[filter]}
        </p>
      )}
    </section>
  )
}

/* -------------------------------- projects -------------------------------- */

/* Redesigned: one list of rows instead of a grid of cards + progress rings.   */






type ProjectFilter = 'All' | ProjectSummary['status']



const STATUS_META: Record<ProjectSummary['status'], { label: string; dot: string }> = {

  'In progress': { label: 'In progress', dot: '#8b6fd6' },

  Done: { label: 'Completed', dot: '#3f9a70' },

  Planning: { label: 'Planning', dot: '#c4892b' },

}



const PREVIEW_COUNT = 5



const percent = (done: number, total: number) => (total ? Math.min(100, Math.round((done / total) * 100)) : 0)



/** Tints a colour so it works on light and dark surfaces. */

const mix = (color: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, transparent)`



const projectFocusRing =

  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'



function ProjectRow({ project }: { project: ProjectSummary }) {

    const tint = FOLDER_TINTS[normalizeTint(project.tint)].fg

  const Icon = FOLDER_ICONS[project.icon as IconKey] ?? FolderKanban

  const meta = STATUS_META[project.status]

  const pct = percent(project.done, project.total)

  const progressLabel = `${project.name} progress`



  return (

    <li className="border-t border-soft first:border-t-0">

      <Link

        to={`/projects/${project.id}`}

        className={`group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-primary/[0.04] sm:gap-4 sm:px-5 focus-visible:-outline-offset-2 ${projectFocusRing}`}

      >

        <span

          aria-hidden="true"

          className="grid size-10 shrink-0 place-items-center rounded-xl"

          style={{ background: mix(tint, 14), color: tint }}

        >

          <Icon className="size-5" />

        </span>



        <div className="min-w-0 flex-1">

          <h3 className="app-section-title truncate">{project.name}</h3>

          <p className="app-section-subtitle flex items-center gap-1.5">

            <span aria-hidden="true" className="size-1.5 rounded-full" style={{ background: meta.dot }} />

            {meta.label}

          </p>

          {project.total > 0 && (

            <Progress
              value={pct}
              label={progressLabel}
              size="sm"
              className="mt-2.5 sm:hidden"
            />

          )}

        </div>



        {/* Desktop progress */}

        <div className="hidden w-48 shrink-0 sm:block">

          {project.total === 0 ? (

            <p className="text-right text-xs text-primary/50">No tasks yet</p>

          ) : (

            <>

              <div className="mb-1.5 flex justify-between text-xs text-primary/60 tabular-nums">

                <span>

                  {project.done} of {project.total} tasks

                </span>

                <span>{pct}%</span>

              </div>

              <Progress value={pct} label={progressLabel} size="sm" />

            </>

          )}

        </div>



        {/* Mobile percentage */}

        <span className="text-xs text-primary/60 tabular-nums sm:hidden">{project.total ? `${pct}%` : '—'}</span>



        <ChevronRight

          aria-hidden="true"

          className="size-4 shrink-0 text-primary/30 transition-all group-hover:translate-x-0.5 group-hover:text-primary/60 motion-reduce:transition-none"

        />

      </Link>

    </li>

  )

}



export function ProfileProjects({ projects }: { projects: ProjectSummary[] | null }) {

  const [filter, setFilter] = useState<ProjectFilter>('All')

  const [showAll, setShowAll] = useState(false)

  const list = useMemo(() => projects ?? [], [projects])
  console.log('list', list)



  const summary = useMemo(() => {

    const counts = { 'In progress': 0, Done: 0, Planning: 0 } as Record<ProjectSummary['status'], number>

    let done = 0

    let total = 0

    for (const project of list) {

      counts[project.status] += 1

      done += project.done

      total += project.total

    }

    return { counts, done, total, pct: percent(done, total) }

  }, [list])



  
  const { tasks, status: tasksStatus } = useTaskStore()

  const taskCounts = useMemo(() => {
    let notStarted = 0
    let started = 0
    let completed = 0
    for (const task of tasks) {
      if (task.status === 'TODO') notStarted += 1
      else if (task.status === 'COMPLETED') completed += 1
      else started += 1
    }
    return { total: tasks.length, notStarted, started, completed }
  }, [tasks])

  const stages = useMemo(
    () => [
      { name: 'Total tasks', value: taskCounts.total },
      { name: 'Not started', value: taskCounts.notStarted },
      { name: 'Started', value: taskCounts.started },
      { name: 'Completed', value: taskCounts.completed },
    ],
    [taskCounts],
  )

  const tasksReady = tasksStatus === 'succeeded' || tasksStatus === 'failed'


  const filtered = filter === 'All' ? list : list.filter((project) => project.status === filter)

  const visible = showAll ? filtered : filtered.slice(0, PREVIEW_COUNT)



  const filters: { key: ProjectFilter; label: string; count: number }[] = [

    { key: 'All', label: 'All', count: list.length },

    { key: 'In progress', label: 'In progress', count: summary.counts['In progress'] },

    { key: 'Done', label: 'Completed', count: summary.counts.Done },

    { key: 'Planning', label: 'Planning', count: summary.counts.Planning },

  ]



  return (

   <section
  className="profile-projects mt-9"
  aria-label="Projects"
  aria-busy={!projects}
>


  {/* Task completion summary */}
  {tasksReady && taskCounts.total === 0 ? (
    <Empty size="md" className="mt-6 border border-soft rounded-none">
      <EmptyHeader>
        <EmptyMedia variant="illustration">
          <ThemedSvg raw={checklistRaw} ariaLabel="No tasks yet" />
        </EmptyMedia>
        <EmptyTitle>No tasks yet</EmptyTitle>
        <EmptyDescription className="text-steel">
          Create your first task and your progress from start to finish will show up here.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  ) : tasksReady ? (
    <div className="mt-1">

      <div className="mt-5">
        <FunnelChartCard
          title="Projects"
          stages={stages}
          subtitle={`${taskCounts.total} ${taskCounts.total === 1 ? 'task' : 'tasks'}`}
        />
      </div>
    </div>
  ) : (
    <div
      className="mt-5 rounded-2xl border border-soft p-5 text-sm text-primary/60"
      role="status"
    >
      Loading task progress…
    </div>
  )}

  {/* Loading skeleton */}
  {!projects && (
    <ul
      className="mt-4 overflow-hidden rounded-2xl border border-soft"
      aria-hidden="true"
    >
      {[0, 1, 2].map((i) => (
        <li
          key={i}
          className="flex items-center gap-4 border-t border-soft px-5 py-4 first:border-t-0"
        >
          <span className="size-10 animate-pulse rounded-xl bg-primary/10 motion-reduce:animate-none" />
          <span className="h-4 w-40 animate-pulse rounded bg-primary/10 motion-reduce:animate-none" />
        </li>
      ))}
    </ul>
  )}
</section>

  )

}

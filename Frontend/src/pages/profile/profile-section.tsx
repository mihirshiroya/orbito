import { useMemo, useState } from 'react'
import { Check, LockKeyhole, Pencil } from 'lucide-react'
import profileHalftone from '../../assets/profile-halftone.jpg'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '../../components/Ui/empty'
import { ThemedSvg } from '../../lib/svg-theme'
import checklistRaw from '../../assets/02-checklist.svg?raw'
import type { User } from '../../types'
import { getAchievements, type Achievement, type ProfileAnalytics } from '../../components/Ui/analytics-data'
import { FunnelChartCard } from '../../components/Ui/funnel-chart'
import { AchievementMedallion } from '../../components/Ui/achievement-medallion'
import { useTaskStore } from '../../store/slices/taskSlice'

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

      <div className="profile-cover relative isolate h-[210px] overflow-hidden bg-[#101416] sm:h-[240px] xl:h-[260px]">
        <img
          src={profileHalftone}
          alt=""
          className="absolute inset-y-0 right-0 size-full object-cover object-[78%_center] sm:w-[82%] sm:object-center sm:[mask-image:linear-gradient(to_right,transparent,black_35%)] lg:w-3/4"
        />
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
        <ul className="profile-achievement-shelf">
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

export function ProfileTasks() {
  const { tasks, status } = useTaskStore()
  const stages = useMemo(() => {
    let notStarted = 0
    let started = 0
    let completed = 0
    for (const task of tasks) {
      if (task.status === 'TODO') notStarted++
      else if (task.status === 'COMPLETED') completed++
      else started++
    }
    return [
      { name: 'Total tasks', value: tasks.length },
      { name: 'Not started', value: notStarted },
      { name: 'Started', value: started },
      { name: 'Completed', value: completed },
    ]
  }, [tasks])

  if (status === 'failed') return <p className="p-6" role="alert">Could not load task counts.</p>
  if (status !== 'succeeded' && !tasks.length) return <p className="p-6" role="status">Loading task counts…</p>
  if (tasks.length) {
    return (
      <div className="profile-projects">
        <FunnelChartCard title="Projects" subtitle="Total tasks" stages={stages} />
      </div>
    )
  }
  return (
    <Empty size="md">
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
  )
}

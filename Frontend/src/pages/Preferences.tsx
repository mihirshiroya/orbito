import { useState, type ReactNode } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, ChevronDown, Pencil } from 'lucide-react'
import AuthLayout, { authOutlineButton, authPrimaryButton } from '../components/Ui/auth-Layout'
import api from '../api/config'
import { useAppSelector } from '../store'
import { RobotHead } from '../components/Ui/robot-head'
import './preferences.css'

type Field = [key: string, label: string, hint?: string | string[], half?: boolean]
type Section = { title: string, tip: string, fields: Field[] }
type Values = Record<string, string>
type Profile = { fields: Values, onboardingComplete: boolean }

const routine = (prefix: string, label: string): Field[] => [
  [prefix+'Wake', label+' wake-up', 'time', true],
  [prefix+'Sleep', label+' bedtime', 'time', true],
  [prefix+'Work', label+' work hours', '9 am to 5 pm', true],
  [prefix+'Study', label+' study hours', '6 pm to 7 pm', true],
]

const sections: Section[] = [
  { title: 'Personal identity', tip: 'What do you like to be called? A nickname is fine.', fields: [
    ['name', 'Preferred name', 'Your name'],
    ['occupation', 'Occupation', 'Student, developer, entrepreneur or freelancer'],
    ['interests', 'Areas of interest', 'Design, astronomy, music…'],
  ] },
  { title: 'Goals and ambitions', tip: 'Pick one thing you can measure. For example, finish three chapters by Friday.', fields: [
    ['shortGoal', 'Short-term goal', 'This month', true], ['shortDate', 'Target date', 'date', true],
    ['longGoal', 'Long-term goal', 'This year and beyond', true], ['longDate', 'Target date', 'date', true],
    ['career', 'Career goals', 'Lead a project', true], ['financial', 'Financial goals', 'Build a savings fund', true],
    ['learning', 'Learning goals', 'Learn Spanish', true], ['personal', 'Personal goals', 'Run a 5K', true],
    ['milestones', 'Measurable milestones', 'Complete two lessons each week'],
  ] },
  { title: 'Daily routine', tip: 'Weekends can look different. Leave any hours you don’t know yet blank.', fields: [
    ...routine('weekday','Weekday'), ...routine('weekend','Weekend'),
  ] },
  { title: 'Habits and behaviours', tip: 'Small changes count. What would you like to do more often?', fields: [
    ['habits','Existing habits','Morning walk, journaling'],
    ['build','Habits to develop','Read before bed'],
    ['reduce','Habits to reduce','Late-night scrolling'],
    ['commitments','Daily commitments','School pickup, evening classes'],
  ] },
  { title: 'Skills and knowledge', tip: 'Include informal learning too, like a favourite podcast or book.', fields: [
    ['skills','Current skills','Writing, JavaScript'],
    ['acquire','Skills to acquire','Public speaking'],
    ['courses','Current courses','Introduction to statistics'],
    ['resources','Learning resources','Books, websites or courses'],
  ] },
  { title: 'AI companion preferences', tip: 'How much encouragement feels right? You can change your mind in Preferences.', fields: [
    ['personality','Personality',['Friendly','Professional','Strict']],
    ['assistance','Assistance',['Proactive','On demand']],
    ['reminders','Reminder frequency',['Never','Weekly','Daily','Twice a day','Hourly']],
    ['accountability','Accountability level',['Light','Moderate','High']],
  ] },
]

function usePreferences() {
  const id = useAppSelector(s => s.auth.user?.id)
  return useQuery({
    queryKey: ['preferences', id],
    queryFn: async () => (await api.get<Profile>('/preferences')).data,
    staleTime: 60_000, retry: 1, enabled: !!id,
  })
}

export function OnboardingGate({ children }: { children: ReactNode }) {
  const { data, isLoading } = usePreferences()
  if (isLoading) return <div className="p-8" role="status">Loading your workspace…</div>
  return data?.onboardingComplete === false ? <Navigate replace to="/onboarding" /> : children
}

export function Preferences({ onboarding = false }: { onboarding?: boolean }) {
  const query = usePreferences()
  const id = useAppSelector(s => s.auth.user?.id)
  const cache = useQueryClient()
  const navigate = useNavigate()
  const [step, setStep] = useState(onboarding ? 0 : -1)
  const [draft, setDraft] = useState<Values>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const section = sections[step]
  const last = step === sections.length - 1
  const fields = query.data?.fields ?? {}
  const values = { ...fields, ...draft }

  function jump(index: number) {
    setStep(index)
    setError('')
    document.querySelector('.pref-setup, #workspace-content')?.scrollTo?.(0,0)
  }

  async function save(skip = false) {
    setSaving(true)
    setError('')
    try {
      const patch = onboarding ? { ...(skip ? {} : draft), onboardingComplete: true } : draft
      const { data } = await api.patch<Profile>('/preferences', patch)
      cache.setQueryData(['preferences', id], data)
      setDraft({})
      if (onboarding) navigate('/overview', { replace: true })
      else jump(-1)
    } catch {
      setError('Could not save your preferences. Check your connection and try again.')
    } finally { setSaving(false) }
  }

  if (!query.data) return <div className="p-8" role="status">{query.isError
    ? <button className="work-button" onClick={() => query.refetch()}>Could not load preferences. Retry</button>
    : 'Loading preferences…'}</div>
  if (onboarding && query.data.onboardingComplete) return <Navigate replace to="/overview" />

  const content = (
    <div className="pref-page">
      {!onboarding && <header className="workspace-page-heading">
        <h1>Preferences</h1>
        {!section && <p>Add as much or as little as you like. You can change any answer here.</p>}
      </header>}
      {onboarding && <>
        <div className="pref-steps">
          <span>Getting started</span>
          <label>Step {step+1} of {sections.length} <ChevronDown size={15}/>
            <select aria-label="Jump to step" value={step} disabled={saving} onChange={e => jump(Number(e.target.value))}>
              {sections.map((s,i) => <option value={i} key={s.title}>{i+1}. {s.title}</option>)}
            </select>
          </label>
        </div>
        <progress value={step+1} max={sections.length} aria-label="Setup progress" />
      </>}
      {section ? <div className="pref-layout">
        <form key={step} onSubmit={e => { e.preventDefault(); if (!saving) { if (onboarding && !last) jump(step+1); else void save() } }}>
          <h2>{onboarding && step === 0 ? 'Personal information' : section.title}</h2>
          <p>All fields are optional.{onboarding && ' You can edit these later in Preferences.'}</p>
          <fieldset className="pref-grid" disabled={saving}>
            {section.fields.map(([key,label,hint,half]) => {
              const props = { value: values[key] ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
                setDraft({ ...draft, [key]: e.target.value }) }
              return <label key={key} className={half ? '' : 'pref-wide'}>{label}
                {Array.isArray(hint) ? <select {...props}><option value="">No preference</option>
                  {hint.map(v => <option key={v}>{v}</option>)}</select>
                  : !half && !['name','occupation'].includes(key) ? <textarea rows={2} maxLength={1500} placeholder={hint} {...props}/>
                  : <input type={hint === 'time' || hint === 'date' ? hint : 'text'} placeholder={hint} maxLength={1500} {...props}/>}
              </label>
            })}
          </fieldset>
          {error && <p className="text-red-500" role="alert">{error}</p>}
          <footer>
            {!onboarding ? <button type="button" disabled={saving} onClick={() => {setDraft({}); jump(-1)}}>Cancel</button>
            : step > 0 && <button type="button" className={authOutlineButton} disabled={saving} onClick={() => jump(step-1)}><ArrowLeft size={15}/> Back</button>}
            <button className={onboarding ? authPrimaryButton : "pref-next"} disabled={saving}>{saving ? 'Saving…' : !onboarding ? 'Save changes' : last ? 'Finish setup' : 'Continue'} <ArrowRight size={16}/></button>
          </footer>
        </form>
        {!onboarding && <aside>
          <RobotHead size={138} state={last ? 'happy' : 'idle'} followCursor />
          <p>{section.tip}</p>
        </aside>}
      </div> : <>
        <div className="pref-list">{sections.map((s,i) => {
          const filled = s.fields.filter(([key]) => fields[key])
          return <section key={s.title}>
            <header><h2>{s.title}</h2>
              <button aria-label={'Edit '+s.title} onClick={() => jump(i)}><Pencil size={14}/>{filled.length ? 'Edit' : 'Add'}</button>
            </header>
            {filled.length ? <dl>{filled.map(([key,label]) => <div key={key}><dt>{key==='shortDate'?'Short-term target date':key==='longDate'?'Long-term target date':label}</dt><dd>{fields[key]}</dd></div>)}</dl>
              : <p>{s.fields.slice(0,3).map(f=>f[1]).join(' · ')}</p>}
          </section>
        })}</div>
      </>}
    </div>
  )

  if (!onboarding) return <div className="dashboard-joined dashboard-preferences">{content}</div>

  return <div className="pref-setup">
    <AuthLayout
      eyebrow="Welcome to Orbito"
      headline="Make Orbito your own"
      points={[
        'Choose what you want to work towards',
        'Fit your plans around your routine',
        'Change your answers in Preferences anytime',
      ]}
      title={section.title}
      footer={<button type="button" disabled={saving} onClick={() => save(true)}>Skip setup</button>}
    >
      {content}
    </AuthLayout>
  </div>
}

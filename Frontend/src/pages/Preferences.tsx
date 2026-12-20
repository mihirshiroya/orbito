import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import AuthLayout, { authOutlineButton, authPrimaryButton } from '../components/Ui/auth-Layout'
import api from '../api/config'
import { useAppDispatch, useAppSelector } from '../store'
import { AppDialog, AppDialogButton } from '../components/Ui/app-dialog'
import { SkillBoard } from './preferences/SkillBoard'
import { PreferenceList } from './preferences/PreferenceList'
import './preferences.css'

import { Fields } from './preferences/Fields'
import { sections, clean, type Streaks, type Values } from './preferences/model'
import { ProductTour } from './preferences/ProductTour'
import { checkIntervalChanged } from '../store/slices/taskSlice'

type Profile = {
  fields: Values
  habitStreaks?: Streaks
  onboardingComplete: boolean
  firstCompletion?: boolean
}

function localTimeZone() {
  return { params: { tz: new Date().getTimezoneOffset() } }
}

function usePreferences() {
  const id = useAppSelector((s) => s.auth.user?.id)
  return useQuery({
    queryKey: ['preferences', id],
    queryFn: async () => (await api.get<Profile>('/preferences', localTimeZone())).data,
    staleTime: 60_000,
    refetchOnWindowFocus: 'always',
    refetchInterval: 60_000,
    retry: 1,
    enabled: !!id,
  })
}

export function OnboardingGate({ children }: { children: ReactNode }) {
  const { data, isLoading } = usePreferences()
  const dispatch = useAppDispatch()
  const interval = data?.fields.reminderMinutes
  useEffect(() => {
    dispatch(checkIntervalChanged(Number(interval || 15)))
  }, [dispatch, interval])
  if (isLoading)
    return (
      <div className="p-8" role="status">
        Loading your workspace…
      </div>
    )
  return data?.onboardingComplete === false ? (
    <Navigate replace to="/onboarding" />
  ) : (
    <>
      {children}
      {data?.firstCompletion && <ProductTour />}
    </>
  )
}

export function Preferences({ onboarding = false }: { onboarding?: boolean }) {
  const query = usePreferences()
  const id = useAppSelector((s) => s.auth.user?.id)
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

  // Re-evaluate a streak at local midnight even when the page stays open.
  useEffect(() => {
    if (onboarding) return
    let timer: number
    function schedule() {
      const midnight = new Date()
      midnight.setHours(24, 0, 1, 0)
      timer = window.setTimeout(() => {
        void cache.invalidateQueries({ queryKey: ['preferences', id] })
        schedule()
      }, midnight.getTime() - Date.now())
    }
    schedule()
    return () => window.clearTimeout(timer)
  }, [cache, id, onboarding])

  function jump(index: number) {
    setStep(index)
    setError('')
  }

  function cancel() {
    setDraft({})
    jump(-1)
  }

  async function save(skip = false, inline?: Values) {
    if (saving) return
    if (inline) setDraft(inline)
    setSaving(true)
    setError('')
    try {
      const patch = onboarding
        ? { ...(skip ? {} : clean(inline ?? draft)), onboardingComplete: true }
        : clean(inline ?? draft)
      await cache.cancelQueries({ queryKey: ['preferences', id] })
      const { data } = await api.patch<Profile>('/preferences', patch, localTimeZone())
      cache.setQueryData(['preferences', id], { ...data, firstCompletion: !skip && data.firstCompletion })
      setDraft({})
      if (onboarding) navigate('/overview', { replace: true })
      else jump(-1)
    } catch {
      if (inline) setDraft({})
      setError('Could not save your preferences. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  if (!query.data)
    return (
      <div className="p-8" role="status">
        {query.isError ? (
          <button className="work-button" onClick={() => query.refetch()}>
            Could not load preferences. Retry
          </button>
        ) : (
          'Loading preferences…'
        )}
      </div>
    )
  if (onboarding && query.data.onboardingComplete) return <Navigate replace to="/overview" />

  const editingSkills = !onboarding && step === 4
  function updateDraft(changes: Values) {
    setDraft((current) => ({ ...current, ...changes }))
  }
  const editor = section && (
    <fieldset className="pref-grid" disabled={saving}>
      {editingSkills ? (
        <SkillBoard values={values} saving={saving} commit={updateDraft} editing />
      ) : (
        <Fields step={step} values={values} update={updateDraft} />
      )}
    </fieldset>
  )
  const message = error && (
    <p className="text-red-500" role="alert">
      {error}
    </p>
  )

  if (!onboarding)
    return (
      <div className="dashboard-joined dashboard-preferences">
        <div className="pref-page">
          <header className="workspace-page-heading">
            <h1>Preferences</h1>
          </header>
          {!section && message}
          <PreferenceList
            values={section ? fields : values}
            streaks={query.data.habitStreaks ?? {}}
            edit={jump}
            saving={saving}
            commit={(changes) => void save(false, changes)}
          />
        </div>
        {section && (
          <AppDialog
            open
            title={section.title}
            size="lg"
            onClose={cancel}
            dismissible={!saving}
            className={editingSkills ? 'pref-dialog pref-board-dialog' : 'pref-dialog'}
            onSubmit={(event) => {
              event.preventDefault()
              if (event.currentTarget.reportValidity()) void save()
            }}
            footer={
              <>
                <AppDialogButton variant="secondary" disabled={saving} onClick={cancel}>
                  Cancel
                </AppDialogButton>
                <AppDialogButton type="submit" disabled={saving}>
                  {saving ? 'Saving…' : 'Save changes'}
                </AppDialogButton>
              </>
            }
          >
            <div className="pref-page pref-editor">
              {editor}
              {message}
            </div>
          </AppDialog>
        )}
      </div>
    )

  const content = (
    <div className="pref-page">
      <div className="pref-steps">
        <span>Getting started</span>
        <span aria-live="polite">
          Step {step + 1} of {sections.length}
        </span>
      </div>
      <div
        className="pref-progress"
        role="progressbar"
        aria-label="Setup progress"
        aria-valuemin={0}
        aria-valuenow={step + 1}
        aria-valuemax={sections.length}
      >
        {sections.map((item, index) => (
          <span key={item.title} data-active={index <= step} />
        ))}
      </div>

      <div className="pref-layout">
        <form
          key={step}
          onSubmit={(event) => {
            event.preventDefault()
            if (saving) return
            if (last) void save()
            else jump(step + 1)
          }}
        >
          <h2>{step === 0 ? 'Personal information' : section.title}</h2>
          <div className="pref-scroll">{editor}</div>
          {message}
          <footer>
            {step > 0 && (
              <button
                type="button"
                className={authOutlineButton}
                disabled={saving}
                onClick={() => jump(step - 1)}
              >
                <ArrowLeft size={15} /> Back
              </button>
            )}
            <button className={authPrimaryButton} disabled={saving}>
              {saving ? 'Saving…' : last ? 'Finish setup' : 'Continue'} <ArrowRight size={16} />
            </button>
          </footer>
        </form>
      </div>
    </div>
  )

  return (
    <div className="pref-setup">
      <AuthLayout
        eyebrow="Welcome to Orbito"
        headline="Make Orbito your own"
        points={[
          'Choose what you want to work towards',
          'Fit your plans around your routine',
          'Change your answers in Preferences anytime',
        ]}
        title={section.title}
        footer={
          <button type="button" disabled={saving} onClick={() => save(true)}>
            Skip setup
          </button>
        }
      >
        {content}
      </AuthLayout>
    </div>
  )
}

import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Pencil } from 'lucide-react'
import AuthLayout, { authOutlineButton, authPrimaryButton } from '../components/Ui/auth-Layout'
import api from '../api/config'
import { useAppDispatch, useAppSelector } from '../store'
import { RobotHead } from '../components/Ui/robot-head'
import './preferences.css'

import { Fields } from './preferences/Fields'
import { sections, clean, summary, type Values } from './preferences/model'
import { ProductTour } from './preferences/ProductTour'
import { checkIntervalChanged } from '../store/slices/taskSlice'

type Profile = { fields: Values; onboardingComplete: boolean; firstCompletion?: boolean }

function usePreferences() {
  const id = useAppSelector((s) => s.auth.user?.id)
  return useQuery({
    queryKey: ['preferences', id],
    queryFn: async () => (await api.get<Profile>('/preferences')).data,
    staleTime: 60_000,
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

  function jump(index: number) {
    setStep(index)
    setError('')
    if (!onboarding) document.querySelector('#workspace-content')?.scrollTo?.(0, 0)
  }

  async function save(skip = false) {
    setSaving(true)
    setError('')
    try {
      const patch = onboarding ? { ...(skip ? {} : clean(draft)), onboardingComplete: true } : clean(draft)
      const { data } = await api.patch<Profile>('/preferences', patch)
      cache.setQueryData(['preferences', id], { ...data, firstCompletion: !skip && data.firstCompletion })
      setDraft({})
      if (onboarding) navigate('/overview', { replace: true })
      else jump(-1)
    } catch {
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

  const content = (
    <div className="pref-page">
      {!onboarding && (
        <header className="workspace-page-heading">
          <h1>Preferences</h1>
          {!section && <p>Add as much or as little as you like. You can change any answer here.</p>}
        </header>
      )}
      {onboarding && (
        <>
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
        </>
      )}
      {section ? (
        <div className="pref-layout">
          <form
            key={step}
            onSubmit={(e) => {
              e.preventDefault()
              if (!saving) {
                if (onboarding && !last) jump(step + 1)
                else void save()
              }
            }}
          >
            <h2>{onboarding && step === 0 ? 'Personal information' : section.title}</h2>
            <div className="pref-scroll">
              <fieldset className="pref-grid" disabled={saving}>
                <Fields
                  step={step}
                  values={values}
                  update={(changes) => setDraft((current) => ({ ...current, ...changes }))}
                />
              </fieldset>
            </div>
            {error && (
              <p className="text-red-500" role="alert">
                {error}
              </p>
            )}
            <footer>
              {!onboarding ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setDraft({})
                    jump(-1)
                  }}
                >
                  Cancel
                </button>
              ) : (
                step > 0 && (
                  <button
                    type="button"
                    className={authOutlineButton}
                    disabled={saving}
                    onClick={() => jump(step - 1)}
                  >
                    <ArrowLeft size={15} /> Back
                  </button>
                )
              )}
              <button className={onboarding ? authPrimaryButton : 'pref-next'} disabled={saving}>
                {saving ? 'Saving…' : !onboarding ? 'Save changes' : last ? 'Finish setup' : 'Continue'}{' '}
                <ArrowRight size={16} />
              </button>
            </footer>
          </form>
          {!onboarding && (
            <aside>
              <RobotHead size={138} state={last ? 'happy' : 'idle'} followCursor />
              <p>{section.tip}</p>
            </aside>
          )}
        </div>
      ) : (
        <>
          <div className="pref-list">
            {sections.map((s, i) => {
              const filled = s.fields.filter(([key]) => summary(fields, key))
              return (
                <section key={s.title}>
                  <header>
                    <h2>{s.title}</h2>
                    <button aria-label={'Edit ' + s.title} onClick={() => jump(i)}>
                      <Pencil size={14} />
                      {filled.length ? 'Edit' : 'Add'}
                    </button>
                  </header>
                  {filled.length ? (
                    <dl>
                      {filled.map(([key, label]) => (
                        <div key={key}>
                          <dt>{label}</dt>
                          <dd>{summary(fields, key)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p>
                      {s.fields
                        .slice(0, 3)
                        .map((f) => f[1])
                        .join(' · ')}
                    </p>
                  )}
                </section>
              )
            })}
          </div>
        </>
      )}
    </div>
  )

  if (!onboarding) return <div className="dashboard-joined dashboard-preferences">{content}</div>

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

import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUp, Menu, X } from 'lucide-react'
import { useAppSelector } from '../store'
import DesktopPreview, { type PreviewPage } from '../components/Landing/DesktopPreview'
import { FeatureSections, FaqSection, HowItWorks, ToolStrip } from '../components/Landing/LandingSections'
import { Orbit } from '../components/Landing/Orbit'
import '@fontsource-variable/manrope'
import './Landing.css'

const links = [
  ['Workspace', '#workspace'],
  ['How it works', '#how-it-works'],
  ['Features', '#features'],
  ['FAQ', '#faq'],
]

function Brand() {
  return (
    <a className="ol-brand" href="#top" aria-label="Orbito home">
      <span className="orbito-mark" />
      Orbito
    </a>
  )
}

export default function Landing() {
  const [page, setPage] = useState<PreviewPage>('Overview')
  const menu = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const signedIn = useAppSelector((state) => state.auth.isAuthenticated)
  const action = (
    <Link className="ol-cta" to={signedIn ? '/overview' : '/register'}>
      {signedIn ? 'Open workspace' : 'Get started'} <ArrowRight size={17} />
    </Link>
  )
  const account = (
    <Link className="ol-login" to={signedIn ? '/overview' : '/login'}>
      {signedIn ? 'Open app' : 'Log in'}
    </Link>
  )
  return (
    <div className="orbito-landing" id="top">
      <a className="ol-skip" href="#main">
        Skip to content
      </a>
      <header
        className="ol-nav"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && open) {
            setOpen(false)
            menu.current?.focus()
          }
        }}
      >
        <Brand />
        <button
          ref={menu}
          type="button"
          className="ol-menu"
          aria-expanded={open}
          aria-controls="ol-navigation"
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
        <nav id="ol-navigation" aria-label="Main navigation" data-open={open}>
          {links.map(([label, path]) => (
            <a key={path} href={path} onClick={() => setOpen(false)}>
              {label}
            </a>
          ))}
        </nav>
        {account}
      </header>
      <main id="main">
        <section className="ol-hero" aria-labelledby="ol-title">
          <Orbit />
          <div className="ol-copy">
            <h1 id="ol-title">
              Plan your day.
              <br />
              Protect your focus.
            </h1>
            <p>Bring tasks, notes, and focus sessions together in one quiet workspace.</p>
            {action}
          </div>
        </section>
        <ToolStrip />
        <section className="ol-section" id="workspace">
          <div className="ol-heading">
            <div>
              <span className="ol-tag">Workspace</span>
              <h2>
                One place to see
                <br />
                <em>what needs you next.</em>
              </h2>
            </div>
            <p>
              Try a sample day in Orbito. Check off a task, run the timer, or jot down a note. Nothing here
              changes your account.
            </p>
          </div>
          <DesktopPreview page={page} setPage={setPage} />
        </section>
        <HowItWorks setPage={setPage} />
        <FeatureSections />
        <FaqSection />
        <section className="ol-hero ol-closing" id="get-started">
          <Orbit />
          <div className="ol-copy">
            <h2>Start with one task.</h2>
            <p>Give it a place on your calendar and a little uninterrupted time.</p>
            {action}
          </div>
        </section>
      </main>
      <footer className="ol-footer">
        <div>
          <Brand />
          {links.map(([label, path]) => (
            <a key={path} href={path}>
              {label}
            </a>
          ))}
          {account}
          <a href="#top" aria-label="Back to top">
            <ArrowUp size={18} />
          </a>
        </div>
        <div>
          <small>© {new Date().getFullYear()} Orbito</small>
          <small>Built for focused work</small>
        </div>
        <span aria-hidden="true">Orbito</span>
      </footer>
    </div>
  )
}

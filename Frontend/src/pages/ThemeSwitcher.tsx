import { Moon, Sun } from "lucide-react"
import { useRef } from "react"
import { flushSync } from "react-dom"
import { useTheme } from "../context/ThemeContext"
import "./theme-switcher.css"

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme()
  const activeTransition = useRef<ViewTransition | null>(null)
  const isDark = theme === "dark"
  const ThemeIcon = isDark ? Moon : Sun

  const toggleTheme = () => {
    const changeTheme = () => setTheme((current) => current === "dark" ? "light" : "dark")
    if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      changeTheme()
      return
    }

    const root = document.documentElement
    root.classList.add("workspace-theme-transition")
    const transition = document.startViewTransition(() => flushSync(changeTheme))
    activeTransition.current = transition

    const finish = () => {
      if (activeTransition.current === transition) {
        activeTransition.current = null
        root.classList.remove("workspace-theme-transition")
      }
    }
    void transition.finished.then(finish, finish)
  }

  return (
    <button
      type="button"
      role="switch"
      aria-label="Dark mode"
      aria-checked={isDark}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="workspace-theme-switch"
      onClick={toggleTheme}
    >
      <span className="workspace-theme-switch-track" aria-hidden="true">
        <span className="workspace-theme-switch-thumb">
          <ThemeIcon size={13} strokeWidth={1.8} />
        </span>
      </span>
    </button>
  )
}

export default ThemeSwitcher

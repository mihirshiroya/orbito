import { useState, type ReactNode } from "react"
import { Loader2 } from "lucide-react"
import { IS_DESKTOP } from "../lib/api-origin"
import { DatabaseSetup } from "./DatabaseSetup"
import { restartBackend, useDesktopStatus } from "./desktop-api"
import { errorMessage, isTauri } from "./tauri"

/** Chooses the desktop database setup or workspace after the native splash. */
export function DesktopGate({ children }: { children: ReactNode }) {
  if (!IS_DESKTOP) return <>{children}</>
  return <DesktopGateInner>{children}</DesktopGateInner>
}

function DesktopGateInner({ children }: { children: ReactNode }) {
  const status = useDesktopStatus()
  const [reconnecting, setReconnecting] = useState(false)
  const [error, setError] = useState<string>()
  const canRestart = isTauri()

  const retry = async () => {
    setReconnecting(true)
    setError(undefined)
    try {
      if (canRestart) await restartBackend()
      await status.refetch({ throwOnError: true })
    } catch (cause) {
      setError(errorMessage(cause, "Could not reconnect to the local backend."))
    } finally {
      setReconnecting(false)
    }
  }

  if (status.data?.mode === "setup") {
    return <DatabaseSetup variant="first-run" />
  }
  if (status.data?.mode === "error") {
    return <DatabaseSetup variant="unavailable" startupError={status.data.error} />
  }
  if (status.data) return <>{children}</>
  if (status.isError || reconnecting) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background px-6 text-center" data-tauri-drag-region>
        <div className="flex max-w-sm flex-col items-center gap-4">
          <h1 className="app-section-title">The local backend is not responding.</h1>
          {error && <p className="text-sm text-error" role="alert">{error}</p>}
          <button
            type="button"
            className="rounded-md border border-soft px-4 py-2 text-sm text-primary disabled:opacity-50"
            disabled={reconnecting}
            onClick={() => void retry()}
          >
            {reconnecting ? "Reconnecting…" : canRestart ? "Restart backend" : "Retry connection"}
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-6" data-tauri-drag-region>
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <Loader2 size={16} className="motion-safe:animate-spin" aria-hidden="true" />
        Connecting to your workspace…
      </p>
    </main>
  )
}

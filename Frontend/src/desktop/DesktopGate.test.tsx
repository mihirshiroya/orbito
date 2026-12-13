// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { DesktopGate } from "./DesktopGate"

const { environment, status, restartBackend, refetch } = vi.hoisted(() => ({
  environment: { desktop: true, tauri: true },
  status: vi.fn(),
  restartBackend: vi.fn(),
  refetch: vi.fn(),
}))

vi.mock("../lib/api-origin", () => ({
  get IS_DESKTOP() {
    return environment.desktop
  },
}))
vi.mock("./desktop-api", () => ({ useDesktopStatus: status, restartBackend }))
vi.mock("./tauri", async (importOriginal) => ({
  ...await importOriginal<typeof import("./tauri")>(),
  isTauri: () => environment.tauri,
}))
vi.mock("./DatabaseSetup", () => ({
  DatabaseSetup: ({ variant, startupError }: { variant: string; startupError?: { message: string } }) => (
    <p>{startupError?.message ?? variant}</p>
  ),
}))

const workspace = <DesktopGate><h1>Your workspace</h1></DesktopGate>

beforeEach(() => {
  vi.resetAllMocks()
  environment.desktop = true
  environment.tauri = true
  status.mockReturnValue({ data: undefined, isError: false, refetch })
})
afterEach(cleanup)

describe("desktop startup handoff", () => {
  it("routes through pending, database setup, database error and ready without another branded splash", () => {
    const { container, rerender } = render(workspace)
    expect(screen.getByRole("status").textContent).toBe("Connecting to your workspace…")
    expect(container.querySelector(".orbito-startup")).toBeNull()

    status.mockReturnValue({ data: { mode: "setup" } })
    rerender(<DesktopGate><h1>Your workspace</h1></DesktopGate>)
    expect(screen.getByText("first-run")).toBeTruthy()

    status.mockReturnValue({ data: { mode: "error", error: { message: "Database unavailable" } } })
    rerender(<DesktopGate><h1>Your workspace</h1></DesktopGate>)
    expect(screen.getByText("Database unavailable")).toBeTruthy()

    status.mockReturnValue({ data: { mode: "ready" } })
    rerender(<DesktopGate><h1>Your workspace</h1></DesktopGate>)
    expect(screen.getByRole("heading", { name: "Your workspace" })).toBeTruthy()
    expect(container.querySelector(".orbito-startup")).toBeNull()
  })

  it("keeps a failed native restart recoverable and can retry the backend status", async () => {
    status.mockReturnValue({ data: undefined, isError: true, refetch })
    restartBackend.mockRejectedValueOnce("Could not start the local backend")
    render(workspace)

    fireEvent.click(screen.getByRole("button", { name: "Restart backend" }))
    expect((await screen.findByRole("alert")).textContent).toBe("Could not start the local backend")
    expect(refetch).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole("button", { name: "Restart backend" }))
    await waitFor(() => expect(refetch).toHaveBeenCalledWith({ throwOnError: true }))
    expect(restartBackend).toHaveBeenCalledTimes(2)
  })

  it("does not use native restart in desktop browser development or gate regular web builds", async () => {
    environment.tauri = false
    status.mockReturnValue({ data: undefined, isError: true, refetch })
    const { rerender } = render(workspace)

    fireEvent.click(screen.getByRole("button", { name: "Retry connection" }))
    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1))
    expect(restartBackend).not.toHaveBeenCalled()

    environment.desktop = false
    rerender(<DesktopGate><h1>Your workspace</h1></DesktopGate>)
    expect(screen.getByRole("heading", { name: "Your workspace" })).toBeTruthy()
  })
})

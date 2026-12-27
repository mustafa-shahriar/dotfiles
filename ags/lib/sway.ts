import { execAsync, subprocess } from "ags/process"
import { createState } from "ags"
import { timeout } from "ags/time"

export type SwayWorkspace = { num: number; focused: boolean }

const [workspaces, setWorkspaces] = createState<SwayWorkspace[]>([])
let workspaceRequest = 0

function isWorkspace(value: unknown): value is SwayWorkspace {
  return typeof value === "object" &&
    value !== null &&
    "num" in value &&
    typeof value.num === "number" &&
    "focused" in value &&
    typeof value.focused === "boolean"
}

function readWorkspaces() {
  const request = ++workspaceRequest
  execAsync(["swaymsg", "-t", "get_workspaces"])
    .then((out) => {
      const parsed: unknown = JSON.parse(out)
      if (!Array.isArray(parsed)) {
        throw new TypeError("sway get_workspaces returned a non-array response")
      }

      const next = parsed.filter(isWorkspace)
      if (next.length !== parsed.length) {
        throw new TypeError("sway get_workspaces returned an invalid workspace")
      }

      if (request === workspaceRequest) {
        setWorkspaces(next.sort((a, b) => a.num - b.num))
      }
    })
    .catch((error) => console.error("sway get_workspaces failed:", error))
}

function updateFocusedWorkspace(num: number) {
  setWorkspaces((current) => {
    const exists = current.some((item) => item.num === num)
    const next = current.map((item) => ({ ...item, focused: item.num === num }))
    if (!exists) next.push({ num, focused: true })
    return next.sort((a, b) => a.num - b.num)
  })
}

let subscription: ReturnType<typeof subprocess> | null = null

function startSubscription() {
  if (subscription) subscription.kill()

  subscription = subprocess({
    cmd: ["swaymsg", "-t", "subscribe", "-m", '["workspace"]'],
    out: (chunk) => {
      for (const line of chunk.split("\n").filter(Boolean)) {
        try {
          const event = JSON.parse(line) as {
            change?: string
            current?: { num?: number } | null
          }
          if (
            event.change === "focus" &&
            typeof event.current?.num === "number"
          ) {
            updateFocusedWorkspace(event.current.num)
          }
          readWorkspaces()
        } catch (error) {
          console.error("invalid sway workspace event:", error)
        }
      }
    },
  })

  subscription.connect("exit", () => {
    timeout(1000, startSubscription)
  })
}

export function focusWorkspace(num: number) {
  execAsync(["swaymsg", "workspace", "number", `${num}`])
    .catch((error) => console.error(`sway focus workspace ${num} failed:`, error))
}

export function logoutSwaySession() {
  execAsync(["swaymsg", "exit"])
    .catch((error) => console.error("sway logout failed:", error))
}

readWorkspaces()
startSubscription()

export { workspaces }

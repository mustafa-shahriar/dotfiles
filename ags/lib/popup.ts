import { Gdk } from "ags/gtk3"
import { createState } from "ags"

export type PopupKind = "wifi" | "audio" | "clock" | "notifications" | "power"

type ActivePopup = { gdkmonitor: Gdk.Monitor; kind: PopupKind } | null

const [activePopup, setActivePopup] = createState<ActivePopup>(null)

export function togglePopup(gdkmonitor: Gdk.Monitor, kind: PopupKind) {
  const current = activePopup.peek()
  setActivePopup(
    current !== null &&
      current.gdkmonitor === gdkmonitor &&
      current.kind === kind
      ? null
      : { gdkmonitor, kind },
  )
}

export function closePopup() {
  setActivePopup(null)
}

export function popupVisible(gdkmonitor: Gdk.Monitor, kind: PopupKind) {
  return activePopup(
    (current) =>
      current !== null &&
      current.gdkmonitor === gdkmonitor &&
      current.kind === kind,
  )
}

export function anyPopupVisible() {
  return activePopup((current) => current !== null)
}

export function popupVisibleOnMonitor(
  gdkmonitor: Gdk.Monitor,
  kinds?: readonly PopupKind[],
) {
  return activePopup(
    (current) =>
      current !== null &&
      current.gdkmonitor === gdkmonitor &&
      (!kinds || kinds.includes(current.kind)),
  )
}

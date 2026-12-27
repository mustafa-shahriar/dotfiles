import AstalNotifd from "gi://AstalNotifd?version=0.1"
import GLib from "gi://GLib"
import { createState } from "ags"
import { timeout } from "ags/time"

export type NotificationItem = AstalNotifd.Notification

const notifd = AstalNotifd.get_default()
const [history, setHistory] = createState<NotificationItem[]>([])
const [dnd, setDnd] = createState(notifd.dontDisturb)
const [popups, setPopups] = createState<NotificationItem[]>([])

const activeNotifications = new Set<number>()
const popupTimers = new Map<number, ReturnType<typeof timeout>>()

function clearPopupTimer(id: number) {
  popupTimers.get(id)?.cancel()
  popupTimers.delete(id)
}

function removePopup(id: number) {
  clearPopupTimer(id)
  setPopups((items) => items.filter((item) => item.id !== id))
}

function upsertNotification(
  items: NotificationItem[],
  notification: NotificationItem,
  replaced: boolean,
): NotificationItem[] {
  return replaced
    ? items.map((item) => item.id === notification.id ? notification : item)
    : [notification, ...items.filter((item) => item.id !== notification.id)]
}

notifd.connect("notified", (_self, id: number, replaced: boolean) => {
  const notification = notifd.get_notification(id)
  if (!notification) return

  activeNotifications.add(id)
  removePopup(id)
  setHistory((items) => upsertNotification(items, notification, replaced))

  if (!dnd.peek()) {
    setPopups((items) => upsertNotification(items, notification, replaced))

    const timeoutMs = notification.expireTimeout === -1
      ? 5000
      : notification.expireTimeout
    if (timeoutMs > 0) {
      popupTimers.set(
        id,
        timeout(timeoutMs, () => {
          popupTimers.delete(id)
          setPopups((items) => items.filter((item) => item.id !== id))
        }),
      )
    }
  }
})

notifd.connect("resolved", (_self, id: number) => {
  activeNotifications.delete(id)
  removePopup(id)
})

export const unreadCount = history((items) => items.length)
export const hasHistory = history((items) => items.length > 0)

export function toggleDnd() {
  const next = !dnd.peek()
  notifd.dontDisturb = next
  setDnd(next)
  if (next) {
    for (const timer of popupTimers.values()) timer.cancel()
    popupTimers.clear()
    setPopups([])
  }
}

export function clearHistory() {
  setHistory((items) => {
    for (const notification of items) {
      if (activeNotifications.has(notification.id)) notification.dismiss()
    }
    return []
  })
}

export function dismissHistory(notification: NotificationItem) {
  setHistory((items) => items.filter((item) => item.id !== notification.id))
  if (activeNotifications.has(notification.id)) notification.dismiss()
}

export function dismissPopup(notification: NotificationItem) {
  removePopup(notification.id)
  if (activeNotifications.has(notification.id)) notification.dismiss()
}

export function formatNotificationTime(unixSeconds: number): string {
  if (!unixSeconds || unixSeconds <= 0) return ""
  return GLib.DateTime.new_from_unix_local(unixSeconds)?.format("%I:%M %p") ??
    ""
}

export function urgencyClass(notification: NotificationItem): string {
  if (notification.urgency === AstalNotifd.Urgency.CRITICAL) {
    return "urgency-critical"
  }
  if (notification.urgency === AstalNotifd.Urgency.LOW) {
    return "urgency-low"
  }
  return "urgency-normal"
}

export { dnd, history, popups }

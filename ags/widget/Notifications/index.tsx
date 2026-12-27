import { Gdk, Gtk } from "ags/gtk3"
import { createComputed } from "ags"
import { dnd, unreadCount } from "../../lib/notifications"
import { popupVisible, togglePopup } from "../../lib/popup"

export { NotificationHistory } from "./History"
export { NotificationPopups } from "./Popups"

export function Notifications({ gdkmonitor }: { gdkmonitor: Gdk.Monitor }) {
  const isOpen = popupVisible(gdkmonitor, "notifications")
  const buttonClass = createComputed(() => {
    const classes = ["bar-btn", "notifications"]
    if (isOpen()) classes.push("active")
    if (dnd()) classes.push("is-dnd")
    return classes.join(" ")
  })

  return (
    <button
      class={buttonClass}
      tooltipText={dnd((active) =>
        active ? "Notifications (Do Not Disturb)" : "Notifications"
      )}
      onClicked={() => togglePopup(gdkmonitor, "notifications")}
    >
      <box spacing={4} valign={Gtk.Align.CENTER}>
        <Gtk.Image
          iconName={dnd((active) =>
            active
              ? "notifications-disabled-symbolic"
              : "preferences-system-notifications-symbolic"
          )}
          pixelSize={13}
        />
        <label
          class="notification-badge"
          visible={unreadCount((count) => count > 0)}
          label={unreadCount((count) =>
            count > 99 ? "99+" : count > 0 ? `${count}` : ""
          )}
        />
      </box>
    </button>
  )
}

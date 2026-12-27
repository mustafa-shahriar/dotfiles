import { Astal, Gdk, Gtk } from "ags/gtk3"
import { For } from "ags"
import app from "ags/gtk3/app"
import {
  dismissPopup,
  NotificationItem,
  popups,
} from "../../lib/notifications"
import NotificationCard from "./NotificationCard"

export function NotificationPopups({
  gdkmonitor,
}: {
  gdkmonitor?: Gdk.Monitor
}) {
  return (
    <window
      class="notification-popups"
      visible={popups((items) => items.length > 0)}
      gdkmonitor={gdkmonitor}
      application={app}
      layer={Astal.Layer.OVERLAY}
      namespace="ags-notification-popups"
      exclusivity={Astal.Exclusivity.IGNORE}
      anchor={Astal.WindowAnchor.TOP | Astal.WindowAnchor.RIGHT}
      marginTop={30}
      marginRight={10}
    >
      <box class="toast-stack" orientation={Gtk.Orientation.VERTICAL} spacing={8}>
        <For each={popups}>
          {(notification: NotificationItem) => (
            <eventbox
              onButtonPressEvent={() => {
                dismissPopup(notification)
                return true
              }}
            >
              <NotificationCard
                notification={notification}
                variant="toast"
                onDismiss={() => dismissPopup(notification)}
              />
            </eventbox>
          )}
        </For>
      </box>
    </window>
  )
}

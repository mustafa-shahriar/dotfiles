import { Gtk } from "ags/gtk3"
import {
  formatNotificationTime,
  NotificationItem,
  urgencyClass,
} from "../../lib/notifications"

function resolveAppIcon(notification: NotificationItem): string | null {
  const candidate = notification.appIcon
  if (!candidate) return null
  const theme = Gtk.IconTheme.get_default()
  return theme?.has_icon(candidate) ? candidate : null
}

type NotificationCardProps = {
  notification: NotificationItem
  variant: "history" | "toast"
  onDismiss: () => void
}

export default function NotificationCard({
  notification,
  variant,
  onDismiss,
}: NotificationCardProps) {
  const appIcon = resolveAppIcon(notification)
  const timestamp = formatNotificationTime(notification.time)
  const classes = [
    "notification-card",
    `notification-${variant}`,
    urgencyClass(notification),
  ].join(" ")

  return (
    <box class={classes} orientation={Gtk.Orientation.VERTICAL} spacing={6}>
      <box class="notification-meta" spacing={6} valign={Gtk.Align.CENTER}>
        {appIcon && (
          <Gtk.Image
            class="notification-app-icon"
            iconName={appIcon}
            pixelSize={14}
          />
        )}
        <label
          class="notification-app"
          hexpand
          xalign={0}
          truncate
          label={notification.appName || "Notification"}
        />
        {timestamp && (
          <label class="notification-time" label={timestamp} />
        )}
        <button
          class="icon-close-btn"
          tooltipText="Dismiss"
          onClicked={onDismiss}
        >
          <Gtk.Image iconName="window-close-symbolic" pixelSize={12} />
        </button>
      </box>

      <box orientation={Gtk.Orientation.VERTICAL} spacing={2}>
        <label
          class="notification-summary"
          xalign={0}
          wrap
          label={notification.summary}
        />
        {notification.body && (
          <label
            class="notification-body"
            xalign={0}
            wrap
            label={notification.body}
          />
        )}
      </box>

      {notification.actions.length > 0 && (
        <box class="notification-actions" spacing={6}>
          {notification.actions.map((action) => (
            <button
              class="pill-button notification-action-btn"
              onClicked={() => {
                notification.invoke(action.id)
                onDismiss()
              }}
            >
              <label label={action.label} />
            </button>
          ))}
        </box>
      )}
    </box>
  )
}

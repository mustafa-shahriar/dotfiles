import { For } from "ags"
import { Gtk } from "ags/gtk3"
import {
  clearHistory,
  dismissHistory,
  dnd,
  hasHistory,
  history,
  NotificationItem,
  toggleDnd,
  unreadCount,
} from "../../lib/notifications"
import NotificationCard from "./NotificationCard"

export function NotificationHistory() {
  return (
    <box
      class="popup-card notification-history"
      orientation={Gtk.Orientation.VERTICAL}
      spacing={10}
    >
      <box class="popup-header" spacing={8} valign={Gtk.Align.CENTER}>
        <box hexpand spacing={6} valign={Gtk.Align.CENTER}>
          <label class="popup-title" label="Notifications" xalign={0} />
          <label
            class="count-pill"
            visible={hasHistory}
            label={unreadCount((count) => `${count}`)}
          />
        </box>
        <button
          class={dnd((active) =>
            active ? "pill-button dnd-toggle active" : "pill-button dnd-toggle"
          )}
          tooltipText={dnd((active) =>
            active ? "Disable Do Not Disturb" : "Enable Do Not Disturb"
          )}
          onClicked={toggleDnd}
        >
          <box spacing={5}>
            <Gtk.Image
              iconName={dnd((active) =>
                active
                  ? "notifications-disabled-symbolic"
                  : "preferences-system-notifications-symbolic"
              )}
              pixelSize={12}
            />
            <label label="DND" />
          </box>
        </button>
        <button
          class="pill-button clear-button"
          sensitive={hasHistory}
          onClicked={clearHistory}
        >
          <label label="Clear" />
        </button>
      </box>

      <box class="popup-divider" />

      <Gtk.ScrolledWindow
        class="notification-list"
        visible={hasHistory}
        hscrollbarPolicy={Gtk.PolicyType.NEVER}
        vscrollbarPolicy={Gtk.PolicyType.AUTOMATIC}
        minContentHeight={280}
        maxContentHeight={520}
        propagateNaturalHeight
      >
        <box
          class="notification-list-inner"
          orientation={Gtk.Orientation.VERTICAL}
          spacing={8}
        >
          <For each={history}>
            {(notification: NotificationItem) => (
              <NotificationCard
                notification={notification}
                variant="history"
                onDismiss={() => dismissHistory(notification)}
              />
            )}
          </For>
        </box>
      </Gtk.ScrolledWindow>

      <box
        class="empty-state"
        visible={history((items) => items.length === 0)}
        orientation={Gtk.Orientation.VERTICAL}
        halign={Gtk.Align.CENTER}
        valign={Gtk.Align.CENTER}
        spacing={6}
      >
        <Gtk.Image
          class="empty-state-icon"
          iconName="preferences-system-notifications-symbolic"
          pixelSize={24}
        />
        <label class="empty-state-title" label="All caught up" />
        <label
          class="empty-state-subtitle"
          label={dnd((active) =>
            active ? "Do Not Disturb is active" : "No notifications yet"
          )}
        />
      </box>
    </box>
  )
}

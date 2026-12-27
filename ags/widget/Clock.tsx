import GLib from "gi://GLib"
import { Gdk, Gtk } from "ags/gtk3"
import { createPoll } from "ags/time"
import { popupVisible, togglePopup } from "../lib/popup"

const dateLabel = createPoll("", 60_000, () =>
  GLib.DateTime.new_now_local().format("%a %-d %b") ?? "",
)
const timeLabel = createPoll("", 1000, () =>
  GLib.DateTime.new_now_local().format("%I:%M %p") ?? "",
)
const fullDateLabel = createPoll("", 60_000, () =>
  GLib.DateTime.new_now_local().format("%A, %B %-d") ?? "",
)

export default function Clock({ gdkmonitor }: { gdkmonitor: Gdk.Monitor }) {
  const isOpen = popupVisible(gdkmonitor, "clock")

  return (
    <button
      class={isOpen((active) => (active ? "clock active" : "clock"))}
      tooltipText="Calendar"
      onClicked={() => togglePopup(gdkmonitor, "clock")}
    >
      <box class="clock-content" spacing={8} valign={Gtk.Align.CENTER}>
        <label class="clock-date" label={dateLabel} />
        <label class="clock-time" label={timeLabel} />
      </box>
    </button>
  )
}

export function CalendarPopup() {
  let calendar: Gtk.Calendar | null = null

  function jumpToToday() {
    if (!calendar) return
    const now = GLib.DateTime.new_now_local()
    calendar.select_month(now.get_month() - 1, now.get_year())
    calendar.select_day(now.get_day_of_month())
  }

  return (
    <box
      class="popup-card calendar-card"
      orientation={Gtk.Orientation.VERTICAL}
      spacing={10}
    >
      <box class="popup-header" spacing={8} valign={Gtk.Align.CENTER}>
        <label
          class="popup-title"
          hexpand
          xalign={0}
          label={fullDateLabel}
        />
        <button class="pill-button" onClicked={jumpToToday}>
          <label label="Today" />
        </button>
      </box>
      <box class="popup-divider" />
      <Gtk.Calendar
        class="calendar-grid"
        halign={Gtk.Align.FILL}
        valign={Gtk.Align.CENTER}
        $={(self) => {
          calendar = self
        }}
      />
    </box>
  )
}

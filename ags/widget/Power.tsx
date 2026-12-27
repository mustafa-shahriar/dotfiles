import { Gdk, Gtk } from "ags/gtk3"
import { execAsync } from "ags/process"
import { closePopup, popupVisible, togglePopup } from "../lib/popup"
import { logoutSwaySession } from "../lib/sway"

type SystemPowerAction = "poweroff" | "suspend"

function runSystemPowerAction(action: SystemPowerAction) {
  closePopup()
  execAsync(["systemctl", action]).catch((error) =>
    console.error(`systemctl ${action} failed:`, error)
  )
}

function logout() {
  closePopup()
  logoutSwaySession()
}

export default function Power({ gdkmonitor }: { gdkmonitor: Gdk.Monitor }) {
  const isOpen = popupVisible(gdkmonitor, "power")

  return (
    <button
      class={isOpen((active) =>
        active ? "bar-btn power active" : "bar-btn power"
      )}
      tooltipText="Power"
      onClicked={() => togglePopup(gdkmonitor, "power")}
    >
      <Gtk.Image iconName="system-shutdown-symbolic" pixelSize={13} />
    </button>
  )
}

type PowerRowProps = {
  icon: string
  title: string
  subtitle: string
  className?: string
  onClicked: () => void
}

function PowerRow({
  icon,
  title,
  subtitle,
  className,
  onClicked,
}: PowerRowProps) {
  return (
    <button
      class={["menu-row", "power-action", className].filter(Boolean).join(" ")}
      onClicked={onClicked}
    >
      <box spacing={10} valign={Gtk.Align.CENTER}>
        <box
          class="icon-badge"
          hexpand={false}
          vexpand={false}
          halign={Gtk.Align.CENTER}
          valign={Gtk.Align.CENTER}
        >
          <Gtk.Image
            iconName={icon}
            pixelSize={14}
            hexpand
            vexpand
            halign={Gtk.Align.CENTER}
            valign={Gtk.Align.CENTER}
          />
        </box>
        <box orientation={Gtk.Orientation.VERTICAL} hexpand spacing={1}>
          <label class="menu-row-title" xalign={0} label={title} />
          <label class="menu-row-caption" xalign={0} label={subtitle} />
        </box>
      </box>
    </button>
  )
}

export function PowerPopup() {
  return (
    <box
      class="popup-card power-menu"
      orientation={Gtk.Orientation.VERTICAL}
      spacing={10}
    >
      <box class="popup-header" valign={Gtk.Align.CENTER}>
        <label class="popup-title" hexpand xalign={0} label="Power" />
      </box>
      <box class="popup-divider" />
      <box orientation={Gtk.Orientation.VERTICAL} spacing={4}>
        <PowerRow
          icon="weather-clear-night-symbolic"
          title="Sleep"
          subtitle="Suspend session"
          onClicked={() => runSystemPowerAction("suspend")}
        />
        <PowerRow
          icon="system-log-out-symbolic"
          title="Log Out"
          subtitle="Exit Sway session"
          onClicked={logout}
        />
      </box>
      <box class="popup-divider" />
      <PowerRow
        icon="system-shutdown-symbolic"
        title="Shut Down"
        subtitle="Power off system"
        className="power-shutdown"
        onClicked={() => runSystemPowerAction("poweroff")}
      />
    </box>
  )
}

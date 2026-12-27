import AstalWp from "gi://AstalWp?version=0.1"
import { Gdk, Gtk } from "ags/gtk3"
import { Accessor, createBinding, createComputed, For, With } from "ags"
import {
  defaultSpeaker,
  outputIcon,
  routeIcon,
  routeLabel,
  selectOutput,
  selectRoute,
  setEndpointVolume,
  speakers,
  toggleEndpointMute,
} from "../lib/audio"
import { popupVisible, togglePopup } from "../lib/popup"

export default function Audio({ gdkmonitor }: { gdkmonitor: Gdk.Monitor }) {
  const isOpen = popupVisible(gdkmonitor, "audio")
  const buttonClass = createComputed(() => {
    const classes = ["bar-btn", "audio"]
    if (isOpen()) classes.push("active")
    if (outputIcon() === "audio-volume-muted-symbolic") classes.push("is-muted")
    return classes.join(" ")
  })

  return (
    <button
      class={buttonClass}
      tooltipText="Audio output"
      onClicked={() => togglePopup(gdkmonitor, "audio")}
    >
      <Gtk.Image iconName={outputIcon} pixelSize={13} />
    </button>
  )
}

function VolumeSection({ endpoint }: { endpoint: AstalWp.Endpoint }) {
  const muted = createBinding(endpoint, "mute")
  const volume = createBinding(endpoint, "volume")

  return (
    <box class="volume-row" spacing={10} valign={Gtk.Align.CENTER}>
      <button
        class={muted((value) =>
          value ? "icon-badge mute-btn is-muted" : "icon-badge mute-btn"
        )}
        hexpand={false}
        vexpand={false}
        halign={Gtk.Align.CENTER}
        valign={Gtk.Align.CENTER}
        tooltipText={muted((value) => value ? "Unmute" : "Mute")}
        onClicked={() => toggleEndpointMute(endpoint)}
      >
        <Gtk.Image
          iconName={muted((value) =>
            value
              ? "audio-volume-muted-symbolic"
              : "audio-volume-high-symbolic"
          )}
          pixelSize={14}
          halign={Gtk.Align.CENTER}
          valign={Gtk.Align.CENTER}
        />
      </button>
      <slider
        class="volume-slider"
        hexpand
        valign={Gtk.Align.CENTER}
        min={0}
        max={1.5}
        value={volume}
        onChangeValue={(_scale, _scroll, value) => {
          setEndpointVolume(endpoint, value)
          return false
        }}
      />
      <label
        class="volume-value"
        xalign={1}
        widthChars={5}
        label={createComputed(() =>
          muted() ? "Muted" : `${Math.round(volume() * 100)}%`
        )}
      />
    </box>
  )
}

type OutputRowProps = {
  icon: string
  title: string | Accessor<string>
  subtitle: string | Accessor<string>
  active: Accessor<boolean>
  onClicked: () => void
}

function OutputRow({
  icon,
  title,
  subtitle,
  active,
  onClicked,
}: OutputRowProps) {
  return (
    <button
      class={active((isActive) =>
        isActive ? "menu-row output-row active" : "menu-row output-row"
      )}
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
          <label
            class="menu-row-title"
            xalign={0}
            truncate
            label={title}
          />
          <label
            class="menu-row-caption"
            xalign={0}
            truncate
            label={subtitle}
          />
        </box>
        <Gtk.Image
          class="row-check"
          iconName="object-select-symbolic"
          pixelSize={13}
          valign={Gtk.Align.CENTER}
          visible={active}
        />
      </box>
    </button>
  )
}

export function AudioPopup() {
  return (
    <box
      class="popup-card audio-popup"
      orientation={Gtk.Orientation.VERTICAL}
      spacing={10}
    >
      <box class="popup-header" valign={Gtk.Align.CENTER}>
        <label class="popup-title" hexpand xalign={0} label="Sound" />
      </box>

      <box class="popup-divider" />

      <With value={defaultSpeaker}>
        {(active) => active && <VolumeSection endpoint={active} />}
      </With>

      <box
        class="popup-divider"
        visible={defaultSpeaker((active) => active !== null)}
      />

      <box orientation={Gtk.Orientation.VERTICAL} spacing={4}>
        <box
          class="empty-state"
          visible={speakers((items) => items.length === 0)}
          orientation={Gtk.Orientation.VERTICAL}
          halign={Gtk.Align.CENTER}
          spacing={4}
        >
          <Gtk.Image
            class="empty-state-icon"
            iconName="audio-volume-muted-symbolic"
            pixelSize={22}
          />
          <label class="empty-state-title" label="No output devices" />
        </box>

        <For each={speakers}>
          {(endpoint: AstalWp.Endpoint) => {
            const isDefault = createBinding(endpoint, "is-default")
            const routeId = createBinding(endpoint, "route-id")
            const routes = createBinding(endpoint, "routes")
            const description = createBinding(endpoint, "description")
            const hasMultipleRoutes = routes((items) => items.length > 1)

            return (
              <box orientation={Gtk.Orientation.VERTICAL} spacing={4}>
                <box visible={hasMultipleRoutes((multi) => !multi)}>
                  <OutputRow
                    icon={routeIcon(endpoint.route, endpoint.description)}
                    title={description}
                    subtitle="Audio output"
                    active={isDefault}
                    onClicked={() => selectOutput(endpoint)}
                  />
                </box>

                <box
                  orientation={Gtk.Orientation.VERTICAL}
                  spacing={4}
                  visible={hasMultipleRoutes}
                >
                  <For each={routes}>
                    {(route: AstalWp.Route) => (
                      <OutputRow
                        icon={routeIcon(route)}
                        title={routeLabel(route)}
                        subtitle={description}
                        active={createComputed(
                          () => isDefault() && routeId() === route.index,
                        )}
                        onClicked={() => selectRoute(endpoint, route)}
                      />
                    )}
                  </For>
                </box>
              </box>
            )
          }}
        </For>
      </box>
    </box>
  )
}

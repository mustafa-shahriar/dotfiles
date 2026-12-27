import GLib from "gi://GLib"
import { Gdk, Gtk } from "ags/gtk3"
import { createComputed, createState, For, With } from "ags"
import {
  activeNetwork,
  busySsid,
  busyWiredIface,
  clearWifiError,
  closePasswordPrompt,
  connectToNetwork,
  disconnectWifi,
  disconnectWired,
  errorMessage,
  forgetNetwork,
  formatLinkSpeed,
  isScanning,
  isWiredPrimary,
  networks,
  promptError,
  promptNetwork,
  scanWifi,
  setWifiRadioEnabled,
  signalIconForStrength,
  wifiAvailable,
  wifiEnabled,
  wifiHwEnabled,
  wifiIcon,
  wifiStatusText,
  WifiNetwork,
  wiredNetwork,
} from "../lib/wifi"
import { popupVisible, togglePopup } from "../lib/popup"

const availableNetworks = networks((items) =>
  items.filter((item) => !item.isActive),
)

export default function Wifi({ gdkmonitor }: { gdkmonitor: Gdk.Monitor }) {
  const isOpen = popupVisible(gdkmonitor, "wifi")

  const buttonClass = createComputed(() => {
    const classes = ["bar-btn", "wifi"]
    const wired = wiredNetwork()
    const wifiUp = activeNetwork() !== null
    if (isOpen()) classes.push("active")
    if (wired?.isConnected && (isWiredPrimary() || !wifiUp)) {
      classes.push("is-wired")
    } else if (wired?.isConnecting && !wifiUp) {
      classes.push("is-connecting")
    } else if (!wifiEnabled() || !wifiHwEnabled() || !wifiAvailable()) {
      classes.push("is-off")
    } else if (busySsid() !== null) {
      classes.push("is-connecting")
    }
    return classes.join(" ")
  })

  const tooltip = createComputed(() => {
    const lines: string[] = []
    const wired = wiredNetwork()
    const active = activeNetwork()

    if (wired) {
      const details = [
        formatLinkSpeed(wired.speedMbps),
        wired.ipAddress ?? "",
      ]
        .filter(Boolean)
        .join(", ")
      const status = wired.isConnected ? wired.connectionName : "Connecting…"
      lines.push(
        details ? `Ethernet: ${status} (${details})` : `Ethernet: ${status}`,
      )
    }

    if (active) {
      lines.push(`Wi-Fi: ${active.ssid} (${active.strength}%)`)
    } else if (busySsid()) {
      lines.push(`Wi-Fi: Connecting to ${busySsid()}…`)
    } else if (!wired || wifiAvailable()) {
      lines.push(`Wi-Fi: ${wifiStatusText()}`)
    }

    return lines.join("\n")
  })

  return (
    <button
      class={buttonClass}
      tooltipText={tooltip}
      onClicked={() => {
        const opening = !isOpen.peek()
        if (!opening) closePasswordPrompt()
        togglePopup(gdkmonitor, "wifi")
        if (opening && wifiEnabled.peek() && wifiHwEnabled.peek()) {
          scanWifi()
        }
      }}
    >
      <Gtk.Image iconName={wifiIcon} pixelSize={13} />
    </button>
  )
}

function PasswordPromptCard({ network }: { network: WifiNetwork }) {
  const [password, setPassword] = createState("")
  const [showPassword, setShowPassword] = createState(false)

  const isConnecting = busySsid((ssid) => ssid === network.ssid)
  const canConnect = createComputed(
    () => !isConnecting() && password().length > 0,
  )

  function submit() {
    if (isConnecting.peek()) return
    connectToNetwork(network, password.peek())
  }

  return (
    <box
      class="wifi-password-card"
      orientation={Gtk.Orientation.VERTICAL}
      spacing={8}
    >
      <box spacing={8} valign={Gtk.Align.CENTER}>
        <box
          class="icon-badge wifi-password-badge"
          hexpand={false}
          vexpand={false}
          halign={Gtk.Align.CENTER}
          valign={Gtk.Align.CENTER}
        >
          <Gtk.Image
            iconName="dialog-password-symbolic"
            pixelSize={14}
            halign={Gtk.Align.CENTER}
            valign={Gtk.Align.CENTER}
          />
        </box>
        <box orientation={Gtk.Orientation.VERTICAL} hexpand spacing={1}>
          <label
            class="menu-row-title"
            xalign={0}
            truncate
            label={`Join "${network.ssid}"`}
          />
          <label
            class="menu-row-caption"
            xalign={0}
            truncate
            label={[network.securityLabel, network.band]
              .filter(Boolean)
              .join(" · ")}
          />
        </box>
        <button
          class="icon-close-btn"
          tooltipText="Cancel"
          onClicked={closePasswordPrompt}
        >
          <Gtk.Image iconName="window-close-symbolic" pixelSize={12} />
        </button>
      </box>

      <box class="wifi-password-input-row" spacing={6} valign={Gtk.Align.CENTER}>
        <entry
          class="wifi-password-entry"
          hexpand
          placeholderText="Enter password"
          visibility={showPassword}
          inputPurpose={Gtk.InputPurpose.PASSWORD}
          sensitive={isConnecting((busy) => !busy)}
          onChanged={(self) => setPassword(self.get_text())}
          onActivate={submit}
          $={(self) => {
            GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
              self.grab_focus()
              return GLib.SOURCE_REMOVE
            })
          }}
        />
        <button
          class="wifi-eye-btn"
          tooltipText={showPassword((shown) =>
            shown ? "Hide password" : "Show password",
          )}
          onClicked={() => setShowPassword((shown) => !shown)}
        >
          <Gtk.Image
            iconName={showPassword((shown) =>
              shown ? "view-conceal-symbolic" : "view-reveal-symbolic",
            )}
            pixelSize={14}
          />
        </button>
      </box>

      <label
        class="wifi-inline-error"
        visible={promptError((msg) => msg !== null)}
        xalign={0}
        wrap
        label={promptError((msg) => msg ?? "")}
      />

      <box spacing={6} halign={Gtk.Align.END}>
        <button
          class="pill-button"
          sensitive={isConnecting((busy) => !busy)}
          onClicked={closePasswordPrompt}
        >
          <label label="Cancel" />
        </button>
        <button
          class="pill-button wifi-connect-btn"
          sensitive={canConnect}
          onClicked={submit}
        >
          <box spacing={5} valign={Gtk.Align.CENTER}>
            <Gtk.Spinner
              visible={isConnecting}
              active={isConnecting}
            />
            <label
              label={isConnecting((busy) => (busy ? "Connecting…" : "Connect"))}
            />
          </box>
        </button>
      </box>
    </box>
  )
}

function WiredConnectionCard() {
  return (
    <With value={wiredNetwork}>
      {(wired) =>
        wired && (
          <box
            class={
              wired.isConnected
                ? "wifi-active-card wifi-wired-card"
                : "wifi-active-card wifi-wired-card is-connecting"
            }
            orientation={Gtk.Orientation.VERTICAL}
            spacing={8}
          >
            <box spacing={10} valign={Gtk.Align.CENTER}>
              <box
                class="icon-badge wifi-wired-badge"
                hexpand={false}
                vexpand={false}
                halign={Gtk.Align.CENTER}
                valign={Gtk.Align.CENTER}
              >
                <Gtk.Image
                  iconName={
                    wired.isConnected
                      ? "network-wired-symbolic"
                      : "network-wired-acquiring-symbolic"
                  }
                  pixelSize={15}
                  halign={Gtk.Align.CENTER}
                  valign={Gtk.Align.CENTER}
                />
              </box>
              <box orientation={Gtk.Orientation.VERTICAL} hexpand spacing={1}>
                <box spacing={6} valign={Gtk.Align.CENTER}>
                  <label
                    class="menu-row-title wifi-wired-title"
                    xalign={0}
                    truncate
                    label={wired.connectionName}
                  />
                  <label
                    class={
                      wired.isConnected
                        ? "wifi-connected-pill"
                        : "wifi-connecting-pill"
                    }
                    label={wired.isConnected ? "Connected" : "Connecting…"}
                  />
                </box>
                <label
                  class="menu-row-caption"
                  xalign={0}
                  truncate
                  label={[
                    "Ethernet",
                    wired.iface,
                    formatLinkSpeed(wired.speedMbps),
                    wired.ipAddress ?? "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                />
              </box>
              <Gtk.Spinner
                visible={wired.isConnecting}
                active={wired.isConnecting}
              />
            </box>

            <box spacing={6} halign={Gtk.Align.END}>
              <button
                class="pill-button wifi-action-disconnect"
                sensitive={busyWiredIface((iface) => iface !== wired.iface)}
                onClicked={() => disconnectWired(wired.iface)}
              >
                <label
                  label={busyWiredIface((iface) =>
                    iface === wired.iface ? "Disconnecting…" : "Disconnect",
                  )}
                />
              </button>
            </box>
          </box>
        )
      }
    </With>
  )
}

function ActiveConnectionCard() {
  return (
    <With value={activeNetwork}>
      {(active) =>
        active && (
          <box
            class="wifi-active-card"
            orientation={Gtk.Orientation.VERTICAL}
            spacing={8}
          >
            <box spacing={10} valign={Gtk.Align.CENTER}>
              <box
                class="icon-badge wifi-active-badge"
                hexpand={false}
                vexpand={false}
                halign={Gtk.Align.CENTER}
                valign={Gtk.Align.CENTER}
              >
                <Gtk.Image
                  iconName={signalIconForStrength(active.strength)}
                  pixelSize={15}
                  halign={Gtk.Align.CENTER}
                  valign={Gtk.Align.CENTER}
                />
              </box>
              <box orientation={Gtk.Orientation.VERTICAL} hexpand spacing={1}>
                <box spacing={6} valign={Gtk.Align.CENTER}>
                  <label
                    class="menu-row-title wifi-active-ssid"
                    xalign={0}
                    truncate
                    label={active.ssid}
                  />
                  <label class="wifi-connected-pill" label="Connected" />
                </box>
                <label
                  class="menu-row-caption"
                  xalign={0}
                  truncate
                  label={[
                    active.band,
                    active.securityLabel,
                    active.ipAddress ?? "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                />
              </box>
            </box>

            <box spacing={6} halign={Gtk.Align.END}>
              <button
                class="pill-button wifi-action-forget"
                tooltipText="Forget this network"
                visible={Boolean(active.connectionUuid)}
                onClicked={() => forgetNetwork(active.ssid)}
              >
                <label label="Forget" />
              </button>
              <button
                class="pill-button wifi-action-disconnect"
                sensitive={busySsid((ssid) => ssid !== active.ssid)}
                onClicked={disconnectWifi}
              >
                <label
                  label={busySsid((ssid) =>
                    ssid === active.ssid ? "Disconnecting…" : "Disconnect",
                  )}
                />
              </button>
            </box>
          </box>
        )
      }
    </With>
  )
}

function NetworkRow({ network }: { network: WifiNetwork }) {
  const isBusy = busySsid((ssid) => ssid === network.ssid)
  const isPrompted = promptNetwork((item) => item?.ssid === network.ssid)
  const rowClass = createComputed(() => {
    const classes = ["wifi-network-row-wrap"]
    if (isPrompted()) classes.push("is-selected")
    if (isBusy()) classes.push("is-busy")
    return classes.join(" ")
  })

  const metaParts = [
    network.isSaved ? "Saved" : "",
    network.band,
    network.securityLabel,
  ].filter(Boolean)

  return (
    <box class={rowClass} spacing={4} valign={Gtk.Align.CENTER}>
      <button
        class="menu-row wifi-network-row"
        hexpand
        sensitive={isBusy((busy) => !busy)}
        onClicked={() => connectToNetwork(network)}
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
              iconName={signalIconForStrength(network.strength)}
              pixelSize={14}
              halign={Gtk.Align.CENTER}
              valign={Gtk.Align.CENTER}
            />
          </box>
          <box orientation={Gtk.Orientation.VERTICAL} hexpand spacing={1}>
            <label
              class="menu-row-title"
              xalign={0}
              truncate
              label={network.ssid}
            />
            <label
              class="menu-row-caption"
              xalign={0}
              truncate
              label={isBusy((busy) =>
                busy ? "Connecting…" : metaParts.join(" · "),
              )}
            />
          </box>
          <Gtk.Spinner
            class="wifi-row-spinner"
            visible={isBusy}
            active={isBusy}
          />
          <box
            spacing={4}
            valign={Gtk.Align.CENTER}
            visible={isBusy((busy) => !busy)}
          >
            {network.isSecure && (
              <Gtk.Image
                class="wifi-lock-icon"
                iconName="changes-prevent-symbolic"
                pixelSize={11}
              />
            )}
            <label
              class="wifi-signal-pct"
              label={`${network.strength}%`}
            />
          </box>
        </box>
      </button>

      {network.isSaved && (
        <button
          class="icon-close-btn wifi-forget-btn"
          tooltipText={`Forget ${network.ssid}`}
          valign={Gtk.Align.CENTER}
          onClicked={() => forgetNetwork(network.ssid)}
        >
          <Gtk.Image iconName="edit-delete-symbolic" pixelSize={12} />
        </button>
      )}
    </box>
  )
}

export function WifiPopup() {
  const canUseWifi = createComputed(
    () => wifiAvailable() && wifiHwEnabled() && wifiEnabled(),
  )
  const showEmptyScanning = createComputed(
    () =>
      canUseWifi() &&
      availableNetworks().length === 0 &&
      activeNetwork() === null &&
      isScanning(),
  )
  const showEmptyIdle = createComputed(
    () =>
      canUseWifi() &&
      availableNetworks().length === 0 &&
      activeNetwork() === null &&
      !isScanning(),
  )
  const headerSubtitle = createComputed(() => {
    const wired = wiredNetwork()
    const active = activeNetwork()
    if (isScanning() && canUseWifi()) {
      return wired?.isConnected ? "Ethernet connected · Scanning…" : "Scanning…"
    }
    if (wired?.isConnected && active) return "Ethernet & Wi-Fi connected"
    if (wired?.isConnected) return "Connected via Ethernet"
    if (wired?.isConnecting && !active) return "Connecting to Ethernet…"
    return wifiStatusText()
  })

  return (
    <box
      class="popup-card wifi-popup"
      orientation={Gtk.Orientation.VERTICAL}
      spacing={10}
    >
      <box class="popup-header" spacing={8} valign={Gtk.Align.CENTER}>
        <box orientation={Gtk.Orientation.VERTICAL} hexpand spacing={1}>
          <label class="popup-title" xalign={0} label="Network" />
          <label
            class="popup-subtitle"
            xalign={0}
            label={headerSubtitle}
          />
        </box>
        <button
          class={isScanning((scanning) =>
            scanning ? "wifi-scan-btn is-scanning" : "wifi-scan-btn",
          )}
          tooltipText="Scan for Wi-Fi networks"
          visible={canUseWifi}
          sensitive={isScanning((scanning) => !scanning)}
          onClicked={scanWifi}
        >
          <box halign={Gtk.Align.CENTER} valign={Gtk.Align.CENTER}>
            <Gtk.Spinner
              visible={isScanning}
              active={isScanning}
            />
            <Gtk.Image
              visible={isScanning((scanning) => !scanning)}
              iconName="view-refresh-symbolic"
              pixelSize={13}
            />
          </box>
        </button>
        <switch
          class="wifi-switch"
          tooltipText={wifiEnabled((enabled) =>
            enabled ? "Turn off Wi-Fi" : "Turn on Wi-Fi",
          )}
          valign={Gtk.Align.CENTER}
          visible={wifiAvailable}
          sensitive={createComputed(() => wifiAvailable() && wifiHwEnabled())}
          active={wifiEnabled}
          state={wifiEnabled}
          onStateSet={(_self, next) => {
            if (next !== wifiEnabled.peek()) {
              setWifiRadioEnabled(next)
            }
            return true
          }}
        />
      </box>

      <box class="popup-divider" />

      <box
        class="wifi-error-banner"
        visible={errorMessage((msg) => msg !== null)}
        spacing={8}
        valign={Gtk.Align.CENTER}
      >
        <Gtk.Image
          class="wifi-error-icon"
          iconName="dialog-error-symbolic"
          pixelSize={14}
        />
        <label
          class="wifi-error-text"
          hexpand
          xalign={0}
          wrap
          label={errorMessage((msg) => msg ?? "")}
        />
        <button
          class="icon-close-btn"
          tooltipText="Dismiss"
          onClicked={clearWifiError}
        >
          <Gtk.Image iconName="window-close-symbolic" pixelSize={11} />
        </button>
      </box>

      <WiredConnectionCard />

      <box
        class="empty-state"
        visible={createComputed(
          () => !wifiAvailable() && wiredNetwork() === null,
        )}
        orientation={Gtk.Orientation.VERTICAL}
        halign={Gtk.Align.CENTER}
        spacing={6}
      >
        <Gtk.Image
          class="empty-state-icon"
          iconName="network-wireless-offline-symbolic"
          pixelSize={24}
        />
        <label class="empty-state-title" label="No network connected" />
        <label
          class="empty-state-subtitle"
          label="Connect an Ethernet cable or Wi-Fi adapter"
        />
      </box>

      <box
        class="empty-state"
        visible={createComputed(
          () =>
            wifiAvailable() &&
            !wifiHwEnabled() &&
            wiredNetwork() === null,
        )}
        orientation={Gtk.Orientation.VERTICAL}
        halign={Gtk.Align.CENTER}
        spacing={6}
      >
        <Gtk.Image
          class="empty-state-icon"
          iconName="network-wireless-hardware-disabled-symbolic"
          pixelSize={24}
        />
        <label class="empty-state-title" label="Wi-Fi disabled by hardware" />
        <label
          class="empty-state-subtitle"
          label="Turn off airplane mode or flip the wireless switch"
        />
      </box>

      <box
        class="empty-state"
        visible={createComputed(
          () =>
            wifiAvailable() &&
            wifiHwEnabled() &&
            !wifiEnabled() &&
            wiredNetwork() === null,
        )}
        orientation={Gtk.Orientation.VERTICAL}
        halign={Gtk.Align.CENTER}
        spacing={6}
      >
        <Gtk.Image
          class="empty-state-icon"
          iconName="network-wireless-disabled-symbolic"
          pixelSize={24}
        />
        <label class="empty-state-title" label="Wi-Fi is turned off" />
        <label
          class="empty-state-subtitle"
          label="Turn on Wi-Fi to see nearby networks"
        />
      </box>

      <box
        class="wifi-off-note"
        visible={createComputed(
          () =>
            wifiAvailable() &&
            (!wifiEnabled() || !wifiHwEnabled()) &&
            wiredNetwork() !== null,
        )}
        spacing={8}
        valign={Gtk.Align.CENTER}
      >
        <Gtk.Image
          class="wifi-off-note-icon"
          iconName={wifiHwEnabled((hw) =>
            hw
              ? "network-wireless-disabled-symbolic"
              : "network-wireless-hardware-disabled-symbolic",
          )}
          pixelSize={14}
        />
        <label
          class="wifi-off-note-text"
          xalign={0}
          label={wifiHwEnabled((hw) =>
            hw ? "Wi-Fi is turned off" : "Wi-Fi disabled by hardware",
          )}
        />
      </box>

      <box
        orientation={Gtk.Orientation.VERTICAL}
        spacing={10}
        visible={canUseWifi}
      >
        <ActiveConnectionCard />

        <With value={promptNetwork}>
          {(network) => network && <PasswordPromptCard network={network} />}
        </With>

        <box
          class="wifi-section-header"
          spacing={6}
          valign={Gtk.Align.CENTER}
          visible={createComputed(
            () => availableNetworks().length > 0 || isScanning(),
          )}
        >
          <label
            class="section-label"
            hexpand
            xalign={0}
            label="NETWORKS"
          />
          <box
            class="wifi-scanning-pill"
            spacing={5}
            valign={Gtk.Align.CENTER}
            visible={isScanning}
          >
            <Gtk.Spinner active={isScanning} />
            <label class="wifi-scanning-label" label="Scanning…" />
          </box>
        </box>

        <box
          class="empty-state"
          visible={showEmptyScanning}
          orientation={Gtk.Orientation.VERTICAL}
          halign={Gtk.Align.CENTER}
          spacing={8}
        >
          <Gtk.Spinner active={showEmptyScanning} />
          <label class="empty-state-title" label="Scanning for networks…" />
        </box>

        <box
          class="empty-state"
          visible={showEmptyIdle}
          orientation={Gtk.Orientation.VERTICAL}
          halign={Gtk.Align.CENTER}
          spacing={6}
        >
          <Gtk.Image
            class="empty-state-icon"
            iconName="network-wireless-offline-symbolic"
            pixelSize={22}
          />
          <label class="empty-state-title" label="No networks found" />
          <button class="pill-button" onClicked={scanWifi}>
            <label label="Scan Again" />
          </button>
        </box>

        <Gtk.ScrolledWindow
          class="wifi-network-list"
          visible={availableNetworks((items) => items.length > 0)}
          hscrollbarPolicy={Gtk.PolicyType.NEVER}
          vscrollbarPolicy={Gtk.PolicyType.AUTOMATIC}
          minContentHeight={120}
          maxContentHeight={340}
          propagateNaturalHeight
        >
          <box
            class="wifi-network-list-inner"
            orientation={Gtk.Orientation.VERTICAL}
            spacing={3}
          >
            <For each={availableNetworks}>
              {(network: WifiNetwork) => <NetworkRow network={network} />}
            </For>
          </box>
        </Gtk.ScrolledWindow>
      </box>
    </box>
  )
}

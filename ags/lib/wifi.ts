import GLib from "gi://GLib"
import NM from "gi://NM?version=1.0"
import { createState } from "ags"
import { timeout } from "ags/time"

export type WifiSecurity = "open" | "wep" | "wpa" | "wpa3" | "owe" | "enterprise"

export type WifiNetwork = {
  ssid: string
  bssid: string
  path: string
  strength: number
  frequency: number
  band: string
  security: WifiSecurity
  securityLabel: string
  isSecure: boolean
  isActive: boolean
  isSaved: boolean
  connectionUuid: string | null
  ap: NM.AccessPoint
}

export type ActiveWifiInfo = {
  ssid: string
  bssid: string
  strength: number
  band: string
  securityLabel: string
  ipAddress: string | null
  connectionUuid: string | null
  isSecure: boolean
}

export type WiredInfo = {
  iface: string
  connectionName: string
  state: NM.DeviceState
  isConnected: boolean
  isConnecting: boolean
  speedMbps: number
  ipAddress: string | null
}

const SCAN_MIN_MS = 1200
const SCAN_TIMEOUT_MS = 12000

const [wifiAvailable, setWifiAvailable] = createState(false)
const [wifiEnabled, setWifiEnabled] = createState(false)
const [wifiHwEnabled, setWifiHwEnabled] = createState(true)
const [wifiState, setWifiState] = createState<NM.DeviceState>(
  NM.DeviceState.UNKNOWN,
)
const [wifiStatusText, setWifiStatusText] = createState("Unavailable")
const [wifiIcon, setWifiIcon] = createState("network-wireless-offline-symbolic")
const [isScanning, setIsScanning] = createState(false)
const [busySsid, setBusySsid] = createState<string | null>(null)
const [networks, setNetworks] = createState<WifiNetwork[]>([])
const [activeNetwork, setActiveNetwork] = createState<ActiveWifiInfo | null>(
  null,
)
const [wiredNetwork, setWiredNetwork] = createState<WiredInfo | null>(null)
const [busyWiredIface, setBusyWiredIface] = createState<string | null>(null)
const [isWiredPrimary, setIsWiredPrimary] = createState(false)
const [errorMessage, setErrorMessage] = createState<string | null>(null)
const [promptNetwork, setPromptNetwork] = createState<WifiNetwork | null>(null)
const [promptError, setPromptError] = createState<string | null>(null)

let client: NM.Client | null = null
let wifiDevice: NM.DeviceWifi | null = null
let deviceHandlers: number[] = []
const wiredHandlers = new Map<NM.DeviceEthernet, number[]>()
let activeApRef: NM.AccessPoint | null = null
let activeApHandler: number | null = null
let scanTimer: ReturnType<typeof timeout> | null = null
let scanMinTimer: ReturnType<typeof timeout> | null = null
let scanStartedAt = 0
let lastObservedScan = 0
let lastAttemptedSsid: string | null = null
let pendingAutoConnectClear = false

function clearScanTimers() {
  scanTimer?.cancel()
  scanTimer = null
  scanMinTimer?.cancel()
  scanMinTimer = null
}

function finishScanIndicator() {
  if (!isScanning.peek()) return
  const elapsed = Date.now() - scanStartedAt
  const remaining = Math.max(0, SCAN_MIN_MS - elapsed)
  if (remaining === 0) {
    clearScanTimers()
    setIsScanning(false)
    return
  }
  scanMinTimer?.cancel()
  scanMinTimer = timeout(remaining, () => {
    clearScanTimers()
    setIsScanning(false)
  })
}

function decodeSsid(ap: NM.AccessPoint): string | null {
  const bytes = ap.get_ssid()
  if (!bytes) return null
  const data = bytes.get_data()
  if (!data || data.length === 0) return null
  const text = NM.utils_ssid_to_utf8(data)?.trim()
  return text ? text : null
}

function getBand(frequency: number): string {
  if (frequency >= 5925) return "6 GHz"
  if (frequency >= 4900) return "5 GHz"
  if (frequency >= 2400) return "2.4 GHz"
  return ""
}

function detectSecurity(ap: NM.AccessPoint): WifiSecurity {
  const flags = ap.get_flags()
  const wpa = ap.get_wpa_flags()
  const rsn = ap.get_rsn_flags()
  const Sec = NM["80211ApSecurityFlags"]
  const ApFlags = NM["80211ApFlags"]

  const hasPrivacy = (flags & ApFlags.PRIVACY) !== 0
  const allSec = wpa | rsn

  if ((allSec & Sec.KEY_MGMT_802_1X) !== 0 || (allSec & Sec.KEY_MGMT_EAP_SUITE_B_192) !== 0) {
    return "enterprise"
  }
  if ((rsn & Sec.KEY_MGMT_SAE) !== 0 && (allSec & Sec.KEY_MGMT_PSK) === 0) {
    return "wpa3"
  }
  if ((allSec & Sec.KEY_MGMT_PSK) !== 0 || (rsn & Sec.KEY_MGMT_SAE) !== 0) {
    return "wpa"
  }
  if ((rsn & Sec.KEY_MGMT_OWE) !== 0 || (rsn & Sec.KEY_MGMT_OWE_TM) !== 0) {
    return "owe"
  }
  if (hasPrivacy) {
    return allSec === 0 ? "wep" : "wpa"
  }
  return "open"
}

function securityLabelFor(security: WifiSecurity): string {
  switch (security) {
    case "wpa3":
      return "WPA3"
    case "wpa":
      return "WPA/WPA2"
    case "wep":
      return "WEP"
    case "enterprise":
      return "802.1X"
    case "owe":
      return "Enhanced Open"
    case "open":
    default:
      return "Open"
  }
}

export function signalIconForStrength(strength: number): string {
  if (strength >= 80) return "network-wireless-signal-excellent-symbolic"
  if (strength >= 60) return "network-wireless-signal-good-symbolic"
  if (strength >= 40) return "network-wireless-signal-ok-symbolic"
  if (strength >= 20) return "network-wireless-signal-weak-symbolic"
  return "network-wireless-signal-none-symbolic"
}

function getSavedWifiConnections(): Map<string, NM.RemoteConnection> {
  const map = new Map<string, NM.RemoteConnection>()
  if (!client) return map

  for (const conn of client.get_connections()) {
    const sWifi = conn.get_setting_wireless()
    if (!sWifi) continue
    const bytes = sWifi.get_ssid()
    const data = bytes?.get_data()
    if (!data || data.length === 0) continue
    const ssid = NM.utils_ssid_to_utf8(data)?.trim()
    if (ssid && !map.has(ssid)) map.set(ssid, conn)
  }
  return map
}

function getActiveIpAddress(device: NM.Device): string | null {
  const ip4 = device.get_ip4_config()
  const addresses = ip4?.get_addresses() ?? []
  if (addresses.length > 0) {
    return addresses[0].get_address() ?? null
  }
  return null
}

function isDeviceConnecting(state: NM.DeviceState): boolean {
  return (
    state === NM.DeviceState.PREPARE ||
    state === NM.DeviceState.CONFIG ||
    state === NM.DeviceState.NEED_AUTH ||
    state === NM.DeviceState.IP_CONFIG ||
    state === NM.DeviceState.IP_CHECK ||
    state === NM.DeviceState.SECONDARIES
  )
}

export function formatLinkSpeed(speedMbps: number): string {
  if (!speedMbps || speedMbps <= 0) return ""
  if (speedMbps >= 1000) {
    const gbps = speedMbps / 1000
    return `${Number.isInteger(gbps) ? gbps : gbps.toFixed(1)} Gbps`
  }
  return `${speedMbps} Mbps`
}

function readWiredInfo(): { info: WiredInfo | null; primary: boolean } {
  if (!client) return { info: null, primary: false }

  const ethernetDevices = client
    .get_devices()
    .filter(
      (d): d is NM.DeviceEthernet =>
        d.get_device_type() === NM.DeviceType.ETHERNET,
    )

  const activated = ethernetDevices.find(
    (d) => d.get_state() === NM.DeviceState.ACTIVATED,
  )
  const connecting = ethernetDevices.find((d) =>
    isDeviceConnecting(d.get_state()),
  )
  const target = activated ?? connecting ?? null
  if (!target) return { info: null, primary: false }

  const state = target.get_state()
  const activeConn = target.get_active_connection()
  const primaryConn = client.get_primary_connection()
  const isPrimary = Boolean(
    activeConn &&
      primaryConn &&
      activeConn.get_path() === primaryConn.get_path(),
  )

  return {
    info: {
      iface: target.get_iface() ?? "",
      connectionName: activeConn?.get_id() || "Wired",
      state,
      isConnected: state === NM.DeviceState.ACTIVATED,
      isConnecting: isDeviceConnecting(state),
      speedMbps: target.get_speed(),
      ipAddress: getActiveIpAddress(target),
    },
    primary: isPrimary,
  }
}

function describeState(
  available: boolean,
  enabled: boolean,
  hwEnabled: boolean,
  state: NM.DeviceState,
  active: ActiveWifiInfo | null,
): string {
  if (!available) return "No Wi-Fi adapter"
  if (!hwEnabled) return "Hardware disabled"
  if (!enabled) return "Wi-Fi off"

  switch (state) {
    case NM.DeviceState.PREPARE:
    case NM.DeviceState.CONFIG:
      return "Connecting…"
    case NM.DeviceState.NEED_AUTH:
      return "Authenticating…"
    case NM.DeviceState.IP_CONFIG:
    case NM.DeviceState.IP_CHECK:
    case NM.DeviceState.SECONDARIES:
      return "Getting IP address…"
    case NM.DeviceState.ACTIVATED:
      return active?.ssid ? `Connected` : "Connected"
    case NM.DeviceState.DEACTIVATING:
      return "Disconnecting…"
    case NM.DeviceState.FAILED:
      return "Connection failed"
    case NM.DeviceState.UNAVAILABLE:
      return "Unavailable"
    case NM.DeviceState.UNMANAGED:
      return "Unmanaged"
    case NM.DeviceState.DISCONNECTED:
    default:
      return "Not connected"
  }
}

function describeFailureReason(reason: NM.DeviceStateReason): string {
  const R = NM.DeviceStateReason
  switch (reason) {
    case R.NO_SECRETS:
      return "Password required to connect."
    case R.SUPPLICANT_DISCONNECT:
    case R.SUPPLICANT_CONFIG_FAILED:
    case R.SUPPLICANT_FAILED:
      return "Authentication failed. Check the password and try again."
    case R.SUPPLICANT_TIMEOUT:
      return "Connection timed out. Please try again."
    case R.SSID_NOT_FOUND:
      return "Network is out of range or no longer visible."
    case R.IP_CONFIG_UNAVAILABLE:
    case R.DHCP_START_FAILED:
    case R.DHCP_FAILED:
      return "Could not obtain an IP address from the network."
    default:
      return "Could not connect to the network."
  }
}

function isAuthFailure(reason: NM.DeviceStateReason): boolean {
  const R = NM.DeviceStateReason
  return (
    reason === R.NO_SECRETS ||
    reason === R.SUPPLICANT_DISCONNECT ||
    reason === R.SUPPLICANT_CONFIG_FAILED
  )
}

function syncBarIcon(
  available: boolean,
  enabled: boolean,
  hwEnabled: boolean,
  state: NM.DeviceState,
  active: ActiveWifiInfo | null,
  wired: WiredInfo | null,
  wiredPrimary: boolean,
) {
  if (wired?.isConnected && (wiredPrimary || !active)) {
    setWifiIcon("network-wired-symbolic")
    return
  }
  if (wired?.isConnecting && !active) {
    setWifiIcon("network-wired-acquiring-symbolic")
    return
  }
  if (!available) {
    setWifiIcon("network-wireless-offline-symbolic")
    return
  }
  if (!hwEnabled) {
    setWifiIcon("network-wireless-hardware-disabled-symbolic")
    return
  }
  if (!enabled) {
    setWifiIcon("network-wireless-disabled-symbolic")
    return
  }
  if (isDeviceConnecting(state)) {
    setWifiIcon("network-wireless-acquiring-symbolic")
    return
  }
  if (state === NM.DeviceState.ACTIVATED && active) {
    setWifiIcon(signalIconForStrength(active.strength))
    return
  }
  setWifiIcon("network-wireless-offline-symbolic")
}

function refreshState() {
  if (!client) return

  const hwEnabled = client.wireless_hardware_get_enabled()
  const enabled = client.wireless_get_enabled()
  const available = wifiDevice !== null
  const { info: wired, primary: wiredPrimary } = readWiredInfo()

  setWiredNetwork(wired)
  setIsWiredPrimary(wiredPrimary)
  setWifiAvailable(available)
  setWifiHwEnabled(hwEnabled)
  setWifiEnabled(enabled)

  if (!wifiDevice || !available) {
    setWifiState(NM.DeviceState.UNAVAILABLE)
    setActiveNetwork(null)
    setNetworks([])
    setWifiStatusText(describeState(false, enabled, hwEnabled, NM.DeviceState.UNAVAILABLE, null))
    syncBarIcon(
      false,
      enabled,
      hwEnabled,
      NM.DeviceState.UNAVAILABLE,
      null,
      wired,
      wiredPrimary,
    )
    return
  }

  const state = wifiDevice.get_state()
  setWifiState(state)

  if (!enabled || !hwEnabled) {
    clearScanTimers()
    setIsScanning(false)
    setBusySsid(null)
    setPromptNetwork(null)
    setPromptError(null)
    setActiveNetwork(null)
    setNetworks([])
    setWifiStatusText(describeState(true, enabled, hwEnabled, state, null))
    syncBarIcon(true, enabled, hwEnabled, state, null, wired, wiredPrimary)
    return
  }

  const savedMap = getSavedWifiConnections()
  const activeAp = wifiDevice.get_active_access_point()
  watchActiveAp(activeAp)
  const activeApPath = activeAp?.get_path() ?? null
  const activeConn = wifiDevice.get_active_connection()
  const activeConnUuid = activeConn?.get_uuid() ?? null

  const bySsid = new Map<string, WifiNetwork>()

  for (const ap of wifiDevice.get_access_points()) {
    const ssid = decodeSsid(ap)
    if (!ssid) continue

    const path = ap.get_path()
    const isApActive =
      activeApPath !== null &&
      path === activeApPath &&
      state === NM.DeviceState.ACTIVATED
    const strength = ap.get_strength()
    const frequency = ap.get_frequency()
    const security = detectSecurity(ap)
    const savedConn = savedMap.get(ssid)

    const existing = bySsid.get(ssid)
    if (existing) {
      if (existing.isActive) continue
      if (!isApActive && strength <= existing.strength) continue
    }

    bySsid.set(ssid, {
      ssid,
      bssid: ap.get_bssid() ?? "",
      path,
      strength,
      frequency,
      band: getBand(frequency),
      security,
      securityLabel: securityLabelFor(security),
      isSecure: security !== "open" && security !== "owe",
      isActive: isApActive,
      isSaved: Boolean(savedConn),
      connectionUuid: savedConn?.get_uuid() ?? null,
      ap,
    })
  }

  const sorted = Array.from(bySsid.values()).sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1
    if (a.isSaved !== b.isSaved) return a.isSaved ? -1 : 1
    return b.strength - a.strength || a.ssid.localeCompare(b.ssid)
  })

  let activeInfo: ActiveWifiInfo | null = null
  if (state === NM.DeviceState.ACTIVATED) {
    const activeEntry = sorted.find((n) => n.isActive)
    if (activeEntry) {
      activeInfo = {
        ssid: activeEntry.ssid,
        bssid: activeEntry.bssid,
        strength: activeEntry.strength,
        band: activeEntry.band,
        securityLabel: activeEntry.securityLabel,
        ipAddress: getActiveIpAddress(wifiDevice),
        connectionUuid: activeConnUuid ?? activeEntry.connectionUuid,
        isSecure: activeEntry.isSecure,
      }
    } else if (activeConn) {
      const id = activeConn.get_id()
      if (id) {
        activeInfo = {
          ssid: id,
          bssid: "",
          strength: activeAp?.get_strength() ?? 0,
          band: activeAp ? getBand(activeAp.get_frequency()) : "",
          securityLabel: activeAp ? securityLabelFor(detectSecurity(activeAp)) : "",
          ipAddress: getActiveIpAddress(wifiDevice),
          connectionUuid: activeConnUuid,
          isSecure: true,
        }
      }
    }
  }

  if (
    state === NM.DeviceState.ACTIVATED ||
    state === NM.DeviceState.DISCONNECTED ||
    state === NM.DeviceState.FAILED
  ) {
    if (pendingAutoConnectClear || state === NM.DeviceState.ACTIVATED) {
      setBusySsid(null)
      pendingAutoConnectClear = false
    }
    if (state === NM.DeviceState.ACTIVATED && promptNetwork.peek()?.ssid === activeInfo?.ssid) {
      setPromptNetwork(null)
      setPromptError(null)
      setErrorMessage(null)
    }
  }

  setActiveNetwork(activeInfo)
  setNetworks(sorted)
  setWifiStatusText(describeState(true, enabled, hwEnabled, state, activeInfo))
  syncBarIcon(true, enabled, hwEnabled, state, activeInfo, wired, wiredPrimary)
}

function handleStateChanged(
  _device: NM.Device,
  newState: NM.DeviceState,
  oldState: NM.DeviceState,
  reason: NM.DeviceStateReason,
) {
  if (newState === NM.DeviceState.FAILED) {
    const failedSsid = lastAttemptedSsid
    const message = describeFailureReason(reason)
    setBusySsid(null)
    pendingAutoConnectClear = false

    if (failedSsid && isAuthFailure(reason)) {
      const match = networks.peek().find((n) => n.ssid === failedSsid) ?? null
      if (match && match.isSecure && match.security !== "enterprise") {
        setPromptNetwork(match)
        setPromptError(message)
        setErrorMessage(null)
      } else {
        setErrorMessage(message)
      }
    } else if (reason !== NM.DeviceStateReason.USER_REQUESTED) {
      setErrorMessage(message)
    }
  } else if (
    newState === NM.DeviceState.DISCONNECTED &&
    oldState === NM.DeviceState.NEED_AUTH &&
    reason === NM.DeviceStateReason.NO_SECRETS
  ) {
    const failedSsid = lastAttemptedSsid
    setBusySsid(null)
    const match = failedSsid
      ? networks.peek().find((n) => n.ssid === failedSsid) ?? null
      : null
    if (match && match.isSecure && match.security !== "enterprise") {
      setPromptNetwork(match)
      setPromptError("Password required to connect.")
    } else {
      setErrorMessage("Password required to connect.")
    }
  } else if (newState === NM.DeviceState.ACTIVATED) {
    setBusySsid(null)
    setErrorMessage(null)
    setPromptError(null)
    lastAttemptedSsid = null
    if (promptNetwork.peek()) {
      setPromptNetwork(null)
    }
  } else if (
    newState === NM.DeviceState.DISCONNECTED &&
    reason === NM.DeviceStateReason.USER_REQUESTED
  ) {
    setBusySsid(null)
    pendingAutoConnectClear = false
  }

  refreshState()
}

function unwatchActiveAp() {
  if (activeApRef && activeApHandler !== null) {
    activeApRef.disconnect(activeApHandler)
  }
  activeApRef = null
  activeApHandler = null
}

function watchActiveAp(ap: NM.AccessPoint | null) {
  if (activeApRef === ap) return
  unwatchActiveAp()
  if (!ap) return
  activeApRef = ap
  activeApHandler = ap.connect("notify::strength", refreshState)
}

function detachDevice() {
  unwatchActiveAp()
  if (wifiDevice) {
    for (const id of deviceHandlers) {
      wifiDevice.disconnect(id)
    }
  }
  deviceHandlers = []
  wifiDevice = null
}

function attachDevice(device: NM.DeviceWifi | null) {
  if (wifiDevice === device) return
  detachDevice()
  wifiDevice = device
  if (!wifiDevice) {
    refreshState()
    return
  }

  lastObservedScan = wifiDevice.get_last_scan()
  deviceHandlers = [
    wifiDevice.connect("access-point-added", refreshState),
    wifiDevice.connect("access-point-removed", refreshState),
    wifiDevice.connect("notify::active-access-point", refreshState),
    wifiDevice.connect("notify::ip4-config", refreshState),
    wifiDevice.connect("notify::last-scan", () => {
      const currentScan = wifiDevice?.get_last_scan() ?? 0
      if (currentScan !== lastObservedScan) {
        lastObservedScan = currentScan
        refreshState()
        finishScanIndicator()
      }
    }),
    wifiDevice.connect("state-changed", handleStateChanged),
  ]

  refreshState()
}

function syncWiredWatchers() {
  if (!client) return
  const current = new Set(
    client
      .get_devices()
      .filter(
        (d): d is NM.DeviceEthernet =>
          d.get_device_type() === NM.DeviceType.ETHERNET,
      ),
  )

  for (const [device, handlers] of wiredHandlers.entries()) {
    if (!current.has(device)) {
      for (const id of handlers) device.disconnect(id)
      wiredHandlers.delete(device)
    }
  }

  for (const device of current) {
    if (wiredHandlers.has(device)) continue
    wiredHandlers.set(device, [
      device.connect("state-changed", refreshState),
      device.connect("notify::ip4-config", refreshState),
      device.connect("notify::speed", refreshState),
      device.connect("notify::active-connection", refreshState),
    ])
  }
}

function resolveDevices() {
  if (!client) return
  syncWiredWatchers()
  const devices = client.get_devices()
  const found = devices.find(
    (d): d is NM.DeviceWifi => d.get_device_type() === NM.DeviceType.WIFI,
  ) ?? null
  if (found === wifiDevice) {
    refreshState()
    return
  }
  attachDevice(found)
}

function buildWifiConnection(
  network: WifiNetwork,
  password?: string,
  existingUuid?: string | null,
): NM.SimpleConnection {
  const conn = NM.SimpleConnection.new()
  conn.add_setting(
    new NM.SettingConnection({
      id: network.ssid,
      type: "802-11-wireless",
      uuid: existingUuid || GLib.uuid_string_random(),
      autoconnect: true,
    }),
  )

  const ssidBytes = new TextEncoder().encode(network.ssid)
  conn.add_setting(
    new NM.SettingWireless({
      ssid: GLib.Bytes.new(ssidBytes),
      mode: "infrastructure",
    }),
  )

  if (network.security === "wpa3") {
    conn.add_setting(
      new NM.SettingWirelessSecurity({
        key_mgmt: "sae",
        psk: password ?? "",
        psk_flags: NM.SettingSecretFlags.NONE,
      }),
    )
  } else if (network.security === "wpa") {
    conn.add_setting(
      new NM.SettingWirelessSecurity({
        key_mgmt: "wpa-psk",
        psk: password ?? "",
        psk_flags: NM.SettingSecretFlags.NONE,
      }),
    )
  } else if (network.security === "wep") {
    conn.add_setting(
      new NM.SettingWirelessSecurity({
        key_mgmt: "none",
        wep_key_type: NM.WepKeyType.PASSPHRASE,
        wep_key0: password ?? "",
        wep_key_flags: NM.SettingSecretFlags.NONE,
      }),
    )
  }

  conn.add_setting(new NM.SettingIP4Config({ method: "auto" }))
  conn.add_setting(new NM.SettingIP6Config({ method: "auto" }))
  return conn
}

export function clearWifiError() {
  setErrorMessage(null)
}

export function openPasswordPrompt(network: WifiNetwork) {
  setErrorMessage(null)
  setPromptError(null)
  setPromptNetwork(network)
}

export function closePasswordPrompt() {
  setPromptError(null)
  setPromptNetwork(null)
}

export function setWifiRadioEnabled(enabled: boolean) {
  if (!client) return
  if (!client.wireless_hardware_get_enabled()) {
    setErrorMessage("Wi-Fi is disabled by a hardware switch.")
    refreshState()
    return
  }
  setErrorMessage(null)
  try {
    client.wireless_set_enabled(enabled)
  } catch (error) {
    console.error("Failed to toggle Wi-Fi:", error)
    setErrorMessage("Could not change Wi-Fi state.")
  }
}

export function scanWifi() {
  if (!wifiDevice || !client || !client.wireless_get_enabled()) return
  if (isScanning.peek()) return

  setErrorMessage(null)
  scanStartedAt = Date.now()
  lastObservedScan = wifiDevice.get_last_scan()
  setIsScanning(true)

  clearScanTimers()
  scanTimer = timeout(SCAN_TIMEOUT_MS, () => {
    clearScanTimers()
    setIsScanning(false)
    refreshState()
  })

  wifiDevice.request_scan_async(null, (device, result) => {
    try {
      device?.request_scan_finish(result)
    } catch (error) {
      // NetworkManager rejects rapid back-to-back scans with a rate-limit error;
      // keep the indicator brief and refresh cached access points instead of scaring the user.
      const msg = String(error)
      if (!msg.toLowerCase().includes("not allowed") && !msg.toLowerCase().includes("too soon")) {
        console.error("Wi-Fi scan failed:", error)
      }
      refreshState()
      finishScanIndicator()
    }
  })
}

function activateSavedConnection(
  conn: NM.RemoteConnection,
  network: WifiNetwork,
) {
  if (!client || !wifiDevice) return
  setBusySsid(network.ssid)
  setErrorMessage(null)
  setPromptError(null)
  lastAttemptedSsid = network.ssid
  pendingAutoConnectClear = true

  client.activate_connection_async(
    conn,
    wifiDevice,
    network.path,
    null,
    (c, result) => {
      try {
        c?.activate_connection_finish(result)
      } catch (error) {
        console.error(`Failed to activate ${network.ssid}:`, error)
        setBusySsid(null)
        pendingAutoConnectClear = false
        setErrorMessage(`Could not connect to ${network.ssid}.`)
      }
    },
  )
}

export function connectToNetwork(network: WifiNetwork, password?: string) {
  if (!client || !wifiDevice) return
  if (!client.wireless_get_enabled()) {
    setErrorMessage("Turn on Wi-Fi to connect.")
    return
  }

  // Enterprise networks need EAP identity/certs beyond a single passphrase.
  if (network.security === "enterprise" && !network.isSaved) {
    setErrorMessage(
      `${network.ssid} uses 802.1X Enterprise auth. Configure it in NetworkManager settings.`,
    )
    return
  }

  const savedMap = getSavedWifiConnections()
  const savedConn = savedMap.get(network.ssid) ?? null

  // Connecting to an already-saved network without a new password.
  if (savedConn && password === undefined) {
    activateSavedConnection(savedConn, network)
    return
  }

  // Secured network requires a password before connecting.
  if (network.isSecure && password === undefined) {
    openPasswordPrompt(network)
    return
  }

  const trimmedPassword = password ?? ""
  if (network.isSecure) {
    if (!trimmedPassword) {
      setPromptError("Please enter the network password.")
      return
    }
    if (
      (network.security === "wpa" || network.security === "wpa3") &&
      (trimmedPassword.length < 8 || trimmedPassword.length > 63)
    ) {
      setPromptError("Wi-Fi password must be 8–63 characters.")
      return
    }
  }

  setBusySsid(network.ssid)
  setErrorMessage(null)
  setPromptError(null)
  lastAttemptedSsid = network.ssid
  pendingAutoConnectClear = true

  // Update existing profile in place if the user is supplying a new password.
  if (savedConn && network.isSecure) {
    const updated = buildWifiConnection(
      network,
      trimmedPassword,
      savedConn.get_uuid(),
    )
    try {
      savedConn.replace_settings_from_connection(updated)
    } catch (error) {
      console.error("Failed to prepare updated Wi-Fi settings:", error)
      setBusySsid(null)
      pendingAutoConnectClear = false
      setPromptError("Invalid password format for this network.")
      return
    }

    savedConn.commit_changes_async(true, null, (rc, result) => {
      try {
        rc?.commit_changes_finish(result)
        activateSavedConnection(savedConn, network)
      } catch (error) {
        console.error("Failed to update saved Wi-Fi password:", error)
        setBusySsid(null)
        pendingAutoConnectClear = false
        setPromptError("Could not save the new password.")
      }
    })
    return
  }

  const profile = buildWifiConnection(network, trimmedPassword)
  client.add_and_activate_connection_async(
    profile,
    wifiDevice,
    network.path,
    null,
    (c, result) => {
      try {
        c?.add_and_activate_connection_finish(result)
      } catch (error) {
        console.error(`Failed to connect to ${network.ssid}:`, error)
        setBusySsid(null)
        pendingAutoConnectClear = false
        if (network.isSecure) {
          setPromptNetwork(network)
          setPromptError("Connection failed. Check the password and try again.")
        } else {
          setErrorMessage(`Could not connect to ${network.ssid}.`)
        }
      }
    },
  )
}

export function disconnectWired(iface: string) {
  if (!client) return
  const device = client
    .get_devices()
    .find(
      (d): d is NM.DeviceEthernet =>
        d.get_device_type() === NM.DeviceType.ETHERNET &&
        d.get_iface() === iface,
    )
  const activeConn = device?.get_active_connection()
  if (!activeConn) return

  setBusyWiredIface(iface)
  setErrorMessage(null)

  client.deactivate_connection_async(activeConn, null, (c, result) => {
    try {
      c?.deactivate_connection_finish(result)
    } catch (error) {
      console.error(`Failed to disconnect Ethernet (${iface}):`, error)
      setErrorMessage("Could not disconnect the wired network.")
    } finally {
      setBusyWiredIface(null)
    }
  })
}

export function disconnectWifi() {
  if (!client || !wifiDevice) return
  const activeConn = wifiDevice.get_active_connection()
  if (!activeConn) return

  setBusySsid(activeConn.get_id() ?? "")
  setErrorMessage(null)

  client.deactivate_connection_async(activeConn, null, (c, result) => {
    try {
      c?.deactivate_connection_finish(result)
    } catch (error) {
      console.error("Failed to disconnect Wi-Fi:", error)
      setErrorMessage("Could not disconnect from the network.")
    } finally {
      setBusySsid(null)
    }
  })
}

export function forgetNetwork(ssid: string) {
  if (!client) return
  const savedConn = getSavedWifiConnections().get(ssid)
  if (!savedConn) return

  setErrorMessage(null)
  if (promptNetwork.peek()?.ssid === ssid) {
    closePasswordPrompt()
  }

  savedConn.delete_async(null, (rc, result) => {
    try {
      rc?.delete_finish(result)
      refreshState()
    } catch (error) {
      console.error(`Failed to forget ${ssid}:`, error)
      setErrorMessage(`Could not forget ${ssid}.`)
    }
  })
}

// Initialize NetworkManager client asynchronously so bar startup stays fast.
NM.Client.new_async(null, (_source, result) => {
  try {
    client = NM.Client.new_finish(result)
  } catch (error) {
    console.error("Failed to connect to NetworkManager:", error)
    setWifiStatusText("NetworkManager unavailable")
    setWifiIcon("network-wireless-offline-symbolic")
    return
  }

  client.connect("notify::wireless-enabled", refreshState)
  client.connect("notify::wireless-hardware-enabled", refreshState)
  client.connect("device-added", resolveDevices)
  client.connect("device-removed", resolveDevices)
  client.connect("connection-added", refreshState)
  client.connect("connection-removed", refreshState)
  client.connect("notify::active-connections", refreshState)
  client.connect("notify::primary-connection", refreshState)

  resolveDevices()
})

export {
  activeNetwork,
  busySsid,
  busyWiredIface,
  errorMessage,
  isScanning,
  isWiredPrimary,
  networks,
  promptError,
  promptNetwork,
  wifiAvailable,
  wifiEnabled,
  wifiHwEnabled,
  wifiIcon,
  wifiState,
  wifiStatusText,
  wiredNetwork,
}

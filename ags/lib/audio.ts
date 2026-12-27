import AstalWp from "gi://AstalWp?version=0.1"
import { createState } from "ags"

const wp = AstalWp.get_default()
const audio = wp?.audio

const [speakers, setSpeakers] = createState<AstalWp.Endpoint[]>(
  audio?.get_speakers() ?? [],
)
const [defaultSpeaker, setDefaultSpeaker] = createState<AstalWp.Endpoint | null>(
  null,
)
const [outputIcon, setOutputIcon] = createState("audio-speakers-symbolic")

const endpointHandlers = new Map<AstalWp.Endpoint, number[]>()

function isHeadphoneText(text: string): boolean {
  const lower = text.toLowerCase()
  return lower.includes("headphone") ||
    lower.includes("earphone") ||
    lower.includes("headset")
}

export function routeLabel(route: AstalWp.Route): string {
  const text = `${route.name ?? ""} ${route.description ?? ""}`.toLowerCase()
  if (isHeadphoneText(text)) return "Headphones"
  if (
    text.includes("speaker") ||
    text.includes("lineout") ||
    text.includes("line-out")
  ) return "Speakers"
  return route.description || "Other output"
}

export function routeIcon(
  route: AstalWp.Route | null,
  description?: string | null,
): string {
  const text = `${route?.name ?? ""} ${route?.description ?? ""} ${
    description ?? ""
  }`
  return isHeadphoneText(text)
    ? "audio-headphones-symbolic"
    : "audio-speakers-symbolic"
}

function resolveDefault(outputs: AstalWp.Endpoint[]): AstalWp.Endpoint | null {
  return audio?.defaultSpeaker ?? outputs.find((item) => item.isDefault) ?? null
}

function isEndpointReady(active: AstalWp.Endpoint): boolean {
  return Boolean(wp?.connected) && active.state !== AstalWp.NodeState.CREATING
}

function syncOutputIcon(active: AstalWp.Endpoint | null) {
  if (!active) {
    setOutputIcon("audio-speakers-symbolic")
    return
  }
  const muted = isEndpointReady(active) && active.mute
  setOutputIcon(
    muted
      ? "audio-volume-muted-symbolic"
      : routeIcon(active.route, active.description),
  )
}

function syncCurrentOutputIcon() {
  if (!audio) {
    setOutputIcon("audio-speakers-symbolic")
    return
  }
  syncOutputIcon(resolveDefault(audio.get_speakers()))
}

function refreshOutputs() {
  if (!audio) return
  const outputs = audio.get_speakers()
  outputs.forEach(watchEndpoint)
  const active = resolveDefault(outputs)
  setSpeakers(outputs)
  setDefaultSpeaker(active)
  syncOutputIcon(active)
}

function watchEndpoint(endpoint: AstalWp.Endpoint) {
  if (endpointHandlers.has(endpoint)) return
  const handlers = [
    endpoint.connect("notify::route", refreshOutputs),
    endpoint.connect("notify::route-id", refreshOutputs),
    endpoint.connect("notify::is-default", refreshOutputs),
    endpoint.connect("notify::description", refreshOutputs),
    endpoint.connect("notify::mute", syncCurrentOutputIcon),
    endpoint.connect("notify::volume", syncCurrentOutputIcon),
    endpoint.connect("notify::volume-icon", syncCurrentOutputIcon),
    endpoint.connect("notify::state", syncCurrentOutputIcon),
  ]
  endpointHandlers.set(endpoint, handlers)
}

function unwatchEndpoint(endpoint: AstalWp.Endpoint) {
  const handlers = endpointHandlers.get(endpoint)
  if (!handlers) return
  for (const id of handlers) endpoint.disconnect(id)
  endpointHandlers.delete(endpoint)
}

if (wp) {
  wp.connect("ready", refreshOutputs)
  wp.connect("notify::connected", refreshOutputs)
}

if (audio) {
  audio.connect("speaker-added", (_audio, endpoint: AstalWp.Endpoint) => {
    watchEndpoint(endpoint)
    refreshOutputs()
  })
  audio.connect("speaker-removed", (_audio, endpoint: AstalWp.Endpoint) => {
    unwatchEndpoint(endpoint)
    refreshOutputs()
  })
  audio.connect("notify::default-speaker", refreshOutputs)
  refreshOutputs()
}

export function selectOutput(endpoint: AstalWp.Endpoint) {
  endpoint.isDefault = true
}

export function selectRoute(endpoint: AstalWp.Endpoint, route: AstalWp.Route) {
  endpoint.isDefault = true
  endpoint.set_route(route)
}

export function setEndpointVolume(endpoint: AstalWp.Endpoint, value: number) {
  endpoint.set_volume(Math.max(0, Math.min(1.5, value)))
}

export function toggleEndpointMute(endpoint: AstalWp.Endpoint) {
  endpoint.mute = !endpoint.mute
}

export { defaultSpeaker, outputIcon, speakers }

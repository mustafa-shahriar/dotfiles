import { Gtk } from "ags/gtk3"
import {
  cpuLevelClass,
  cpuValue,
  memoryLevelClass,
  memoryValue,
} from "../lib/stats"

export default function SysStats() {
  return (
    <box class="sysstats" spacing={8} valign={Gtk.Align.CENTER}>
      <box class={cpuLevelClass} spacing={4} valign={Gtk.Align.CENTER}>
        <box class="stat-dot stat-dot-cpu" valign={Gtk.Align.CENTER} />
        <label class="stat-key" label="CPU" />
        <label class="stat-value" label={cpuValue} />
      </box>
      <box class="stat-separator" valign={Gtk.Align.CENTER} />
      <box class={memoryLevelClass} spacing={4} valign={Gtk.Align.CENTER}>
        <box class="stat-dot stat-dot-mem" valign={Gtk.Align.CENTER} />
        <label class="stat-key" label="MEM" />
        <label class="stat-value" label={memoryValue} />
      </box>
    </box>
  )
}

import app from "ags/gtk3/app"
import { Astal, Gdk, Gtk } from "ags/gtk3"
import Workspace from "./Workspace"
import SysStats from "./SysStats"
import Wifi from "./Wifi"
import Audio from "./Audio"
import Clock from "./Clock"
import { Notifications } from "./Notifications"
import Power from "./Power"
import { closePopup } from "../lib/popup"

export default function Bar({ gdkmonitor }: { gdkmonitor: Gdk.Monitor }) {
  const { TOP, LEFT, RIGHT } = Astal.WindowAnchor

  return (
    <window
      class="Bar"
      name="ags-bar"
      namespace="ags-bar"
      gdkmonitor={gdkmonitor}
      layer={Astal.Layer.TOP}
      exclusivity={Astal.Exclusivity.EXCLUSIVE}
      anchor={TOP | LEFT | RIGHT}
      application={app}
      onButtonPressEvent={() => {
        closePopup()
        return true
      }}
    >
      <centerbox class="bar-layout">
        <box $type="start" halign={Gtk.Align.START} valign={Gtk.Align.CENTER}>
          <Workspace />
        </box>
        <box $type="center" halign={Gtk.Align.CENTER} valign={Gtk.Align.CENTER}>
          <Clock gdkmonitor={gdkmonitor} />
        </box>
        <box
          $type="end"
          halign={Gtk.Align.END}
          valign={Gtk.Align.CENTER}
          spacing={4}
        >
          <SysStats />
          <box class="bar-group" spacing={2} valign={Gtk.Align.CENTER}>
            <Wifi gdkmonitor={gdkmonitor} />
            <Audio gdkmonitor={gdkmonitor} />
            <Notifications gdkmonitor={gdkmonitor} />
            <Power gdkmonitor={gdkmonitor} />
          </box>
        </box>
      </centerbox>
    </window>
  )
}

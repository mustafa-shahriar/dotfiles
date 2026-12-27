import { Astal, Gdk, Gtk } from "ags/gtk3"
import app from "ags/gtk3/app"
import { Accessor, Node } from "ags"
import { closePopup, popupVisible, popupVisibleOnMonitor } from "../lib/popup"
import { closePasswordPrompt, promptNetwork } from "../lib/wifi"
import { WifiPopup } from "./Wifi"
import { AudioPopup } from "./Audio"
import { CalendarPopup } from "./Clock"
import { NotificationHistory } from "./Notifications"
import { PowerPopup } from "./Power"

const BAR_POPUP_MARGIN_TOP = 30
const BAR_POPUP_MARGIN_RIGHT = 10

type BasePopupWindowProps = {
  namespace: string
  gdkmonitor: Gdk.Monitor
  anchor: Astal.WindowAnchor
  marginRight?: number
  visible: Accessor<boolean>
  children: Node
}

function BasePopupWindow({
  namespace,
  gdkmonitor,
  anchor,
  marginRight = 0,
  visible,
  children,
}: BasePopupWindowProps) {
  return (
    <window
      class="popup-window"
      namespace={namespace}
      gdkmonitor={gdkmonitor}
      application={app}
      layer={Astal.Layer.TOP}
      keymode={Astal.Keymode.ON_DEMAND}
      exclusivity={Astal.Exclusivity.IGNORE}
      anchor={anchor}
      marginTop={BAR_POPUP_MARGIN_TOP}
      marginRight={marginRight}
      visible={visible}
      onKeyPressEvent={(_self, event) => {
        if (event.keyval === Gdk.KEY_Escape) {
          if (
            popupVisible(gdkmonitor, "wifi").peek() &&
            promptNetwork.peek() !== null
          ) {
            closePasswordPrompt()
            return true
          }
          closePopup()
          return true
        }
        return false
      }}
    >
      {children}
    </window>
  )
}

export function CalendarPopupWindow({
  gdkmonitor,
}: {
  gdkmonitor: Gdk.Monitor
}) {
  return (
    <BasePopupWindow
      namespace="ags-calendar-popup"
      gdkmonitor={gdkmonitor}
      anchor={Astal.WindowAnchor.TOP}
      visible={popupVisible(gdkmonitor, "clock")}
    >
      <CalendarPopup />
    </BasePopupWindow>
  )
}

export default function PopupWindow({
  gdkmonitor,
}: {
  gdkmonitor: Gdk.Monitor
}) {
  return (
    <BasePopupWindow
      namespace="ags-popup"
      gdkmonitor={gdkmonitor}
      anchor={Astal.WindowAnchor.TOP | Astal.WindowAnchor.RIGHT}
      marginRight={BAR_POPUP_MARGIN_RIGHT}
      visible={popupVisibleOnMonitor(gdkmonitor, [
        "wifi",
        "audio",
        "notifications",
        "power",
      ])}
    >
      <box orientation={Gtk.Orientation.VERTICAL}>
        <box visible={popupVisible(gdkmonitor, "wifi")}>
          <WifiPopup />
        </box>
        <box visible={popupVisible(gdkmonitor, "audio")}>
          <AudioPopup />
        </box>
        <box visible={popupVisible(gdkmonitor, "notifications")}>
          <NotificationHistory />
        </box>
        <box visible={popupVisible(gdkmonitor, "power")}>
          <PowerPopup />
        </box>
      </box>
    </BasePopupWindow>
  )
}

import app from "ags/gtk3/app"
import { Gdk } from "ags/gtk3"
import { For, createBinding } from "ags"
import style from "./style.scss"
import Bar from "./widget/Bar"
import PopupWindow, {
  CalendarPopupWindow,
  PopupBackdrop,
} from "./widget/PopupWindow"
import { NotificationPopups } from "./widget/Notifications"

app.start({
  css: style,
  main() {
    const monitors = createBinding(app, "monitors")

    For({
      each: monitors,
      children: (monitor: Gdk.Monitor) =>
        PopupBackdrop({ gdkmonitor: monitor }),
    })
    For({
      each: monitors,
      children: (monitor: Gdk.Monitor) => Bar({ gdkmonitor: monitor }),
    })
    For({
      each: monitors,
      children: (monitor: Gdk.Monitor) =>
        CalendarPopupWindow({ gdkmonitor: monitor }),
    })
    For({
      each: monitors,
      children: (monitor: Gdk.Monitor) =>
        PopupWindow({ gdkmonitor: monitor }),
    })
    For({
      each: monitors,
      children: (monitor: Gdk.Monitor) =>
        NotificationPopups({ gdkmonitor: monitor }),
    })
  },
})

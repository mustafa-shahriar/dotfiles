# AGS macOS-style Sway top bar

A GTK3/AGS v2 top bar for Sway with workspaces on the left, a centered clock,
and system stats, Wi-Fi, audio, notifications, and power controls on the right.

Wi-Fi, audio, calendar, notification, and power panels open on click in
separate windows below the bar; press Escape, click the active bar item again,
or click anywhere else on the screen or bar to close them. The power panel
offers sleep, Sway logout, and shutdown.

## Layout

```text
app.ts                          Entry point, creates windows per monitor
style.scss                      Design tokens and GTK3 visual theme
lib/
  sway.ts                       Sway IPC: workspace state, events, logout
  stats.ts                      CPU and memory polling (/proc)
  popup.ts                      Active popup state per monitor
  wifi.ts                       NetworkManager Wi-Fi state, scanning, and auth
  audio.ts                      AstalWp output/route state and actions
  notifications.ts              AstalNotifd daemon state, history, and toasts
widget/
  Bar.tsx                       Top bar window and layout
  Workspace.tsx                 Workspace switcher pills
  SysStats.tsx                  CPU and memory readout pill
  Wifi.tsx                      Bar icon and Wi-Fi scanner/connection popup
  Audio.tsx                     Bar icon and output/volume popup
  Clock.tsx                     Bar clock and calendar popup
  Power.tsx                     Bar icon and power menu popup
  PopupWindow.tsx               Shared popup window shell
  Notifications/
    index.tsx                   Bar icon with unread badge and DND indicator
    NotificationCard.tsx        Shared card component for history and toasts
    History.tsx                 Notification center panel
    Popups.tsx                  Top-right toast stack window
```

## Editor / Neovim LSP

TypeScript definitions are generated locally and ignored by git. After cloning
or changing AGS/Astal packages, generate them once:

```sh
ags types -u
```

Open any `.ts`/`.tsx` file in Neovim and `ts_ls` (installed via Mason) attaches
using `tsconfig.json` and the generated `@girs` types. `env.d.ts` provides the
ambient module declarations for `.scss` imports and similar assets.

See [INSTALL.md](./INSTALL.md) for Ubuntu and Arch setup.

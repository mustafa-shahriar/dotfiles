# AGENTS.md: macOS-style top bar for Sway (AGS)

## Goal

Build a single top bar with AGS (Aylur's GTK Shell, v2 / Astal) that looks like the macOS menu bar. It runs on Sway on Ubuntu now and must run unchanged on Arch later.

Out of scope: Google Calendar, Google Tasks, any OAuth or network API. Do not add them.

## Ground rules

- Verify every AGS/Astal API call against the docs for the installed version (https://aylur.github.io/ags/). Import paths and widget names differ between releases. Do not write them from memory.
- Use GTK3 unless the docs and the installed packages clearly support GTK4. `gtk-layer-shell` (GTK3) is the safer choice on Ubuntu.
- Keep everything portable: no hardcoded home paths, no distro-specific commands in code. Distro differences go in the install notes only.
- Compositor-specific code lives in one file (`lib/sway.ts`). Nothing else may call `swaymsg`.
- Ask before disabling or removing swaync from the user's Sway config.
- Keep code small and readable. No frameworks beyond AGS/Astal, no extra dependencies unless required.

## Project layout

```
~/.config/ags/
  app.ts                 entry point, creates windows per monitor
  style.scss             all visual styling
  lib/sway.ts            Sway IPC: workspace state + events
  lib/stats.ts           CPU and memory polling
  widget/Bar.tsx         bar window and layout
  widget/Workspace.tsx
  widget/SysStats.tsx
  widget/Audio.tsx       output switcher popup
  widget/Clock.tsx       date/time + calendar popup
  widget/Notifications/  bar icon, popups, history panel
```

Keep the config in git so it can be cloned onto the Arch machine.

## Bar window

- Anchored top, left and right. Layer `TOP`. Exclusivity `EXCLUSIVE` so tiled windows sit below it.
- Height 22px. Namespace `ags-bar` (needed for SwayFX `layer_effects` blur later).
- One window per monitor. Create and destroy windows when monitors are added or removed.
- Layout: workspaces on the left, clock centered, and audio, notifications, CPU, memory, and power at the right.

## Modules

### Workspace
- Show all existing workspace numbers and highlight the focused workspace. Clicking a number switches to it.
- Get the initial state with `swaymsg -t get_workspaces`. Stay in sync with `swaymsg -t subscribe -m '["workspace"]'`, run as a subprocess and parsed as JSON lines; refresh the workspace list after changes.
- Expose it as a reactive variable from `lib/sway.ts`. If the subprocess dies, restart it.

### CPU and memory
- CPU: read `/proc/stat` twice and compute the delta. Update every 2 seconds.
- Memory: `(MemTotal - MemAvailable) / MemTotal` from `/proc/meminfo`.
- Display as `CPU 12%` and `MEM 41%`, or small icons with numbers.

### Audio output switcher
- Use `AstalWp`. Show an icon for the current default output (speaker or headphones, based on the endpoint's icon/description).
- Click opens a popup listing all output endpoints. Selecting one sets it as default. The current default is marked.
- Include a volume slider and mute toggle for the default output. This replaces pavucontrol for daily use.

### Notifications
- Use `AstalNotifd` so AGS itself is the notification daemon. Only one daemon can own the D-Bus name, so swaync must not be running.
- Bar icon with an unread count badge.
- Popups: toast windows at the top right, below the bar, that auto-dismiss (respect the notification's timeout, default 5s). Click to dismiss. Support action buttons if present.
- History panel: opens from the bar icon, lists past notifications, with per-item dismiss and a "Clear all" button.
- Do-not-disturb toggle in the panel. While on, suppress popups but still store history.

### Clock and calendar
- Bar text: `Sun 20 Dec  02:32 PM`. Update every second.
- Clicking opens a popup window centered below the clock with a month calendar (`Gtk.Calendar`). Clicking the clock again or pressing Escape closes it.
- Calendar is a plain date grid. No events, no tasks.

### Power
- Provide a popup with shutdown, sleep, and Sway logout actions.
- Use `systemctl poweroff` and `systemctl suspend`; keep the Sway logout command in `lib/sway.ts`.

## Look and feel (style.scss)

Match the macOS menu bar as closely as GTK CSS allows.

- Background: translucent dark, `rgba(30, 30, 30, 0.6)`, with a 1px bottom border `rgba(255, 255, 255, 0.1)`.
- Font: Inter, 13px, weight 500. Fall back to the system sans.
- Item padding about 8px horizontal. Hover highlight with `border-radius: 5px` and `background: rgba(255, 255, 255, 0.15)`.
- Popups: rounded cards (`border-radius: 12px`), soft shadow, small gap below the bar.
- Icons: thin-line style (Nerd Font glyphs or Phosphor/Lucide). Keep the weight consistent.
- Real background blur is not possible in GTK CSS on stock Sway. Do not attempt hacks. Use plain translucency. If the user moves to SwayFX, blur is added with a `layer_effects` rule for the `ags-bar` namespace, with no code change.

## Install notes

**Ubuntu (24.04 or newer):** AGS and Astal are not packaged. Install the dependencies via apt (GJS, GTK3, `libgtk-layer-shell-dev`, meson, vala, gobject-introspection, and the Astal library dependencies listed in its docs), then build Astal and AGS from source. Record the exact working steps in `INSTALL.md` as you go.

**Arch:** AGS and Astal libraries come from the AUR. Document the package names in `INSTALL.md` too.

## Development workflow

1. Run `ags run app.ts` from the config folder and read the terminal output for errors.
2. Use `ags inspect` for live CSS debugging.
3. Build in this order and confirm each step works before the next: bar window and layout, workspace, CPU and memory, clock with calendar, audio switcher, notifications, power menu.
4. Do the visual polish pass last, only in `style.scss`.

## Acceptance checklist

- [ ] Bar appears on every monitor and reserves space; windows never overlap it.
- [ ] Workspace number updates instantly on switch, including when moved via keybind.
- [ ] CPU and memory values look correct against `htop`.
- [ ] Audio popup switches between speakers and headphones without pavucontrol.
- [ ] Notifications show as toasts, are stored in history, can be cleared, and DND works.
- [ ] Power popup can shut down, sleep, and log out of the Sway session.
- [ ] Clicking the centered clock shows the centered calendar popup.
- [ ] The only Sway-specific code is in `lib/sway.ts`.
- [ ] Config runs after a fresh clone on Arch with only the packages in `INSTALL.md`.
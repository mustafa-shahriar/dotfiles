# Installation

This config targets AGS v2 with GTK3 and Astal's GTK3, WirePlumber, and
notification libraries.

## Components and packages

- **AGS and Astal:** AGS runs the TypeScript/JSX config; Astal provides GTK3
  windows, WirePlumber audio controls, and the notification daemon.
- **GTK/GJS:** GJS, GObject Introspection, GTK3, and GTK Layer Shell provide the
  runtime used by the bar. The bar itself uses GTK3.
- **Wi-Fi:** NetworkManager provides wireless scanning and connections; the
  config talks to it directly through `libnm` (`gi://NM?version=1.0`, no extra
  Astal module needed).
- **Audio:** PipeWire and WirePlumber 0.5 provide output devices; the config
  talks to them through AstalWp.
- **Session and power:** Sway provides `swaymsg` for workspace and logout
  controls (`sway` package). `systemctl` (systemd) handles shutdown and sleep.
- **Build and appearance:** Meson, Ninja, compilers, and language bindings build
  AGS/Astal; Sass compiles the stylesheet, and Inter is the preferred font.

The commands below show the verified Ubuntu build/runtime packages and the
runtime/AUR packages for Arch. They include Sway if it is not already present;
systemd is provided by both distributions.

## Ubuntu

These commands were tested on Ubuntu 26.04:

```sh
sudo apt update
sudo apt install -y \
  build-essential git meson ninja-build npm nodejs golang-go gjs \
  sway pipewire wireplumber network-manager gir1.2-nm-1.0 \
  gobject-introspection libgirepository1.0-dev \
  libgtk-3-dev libgtk-layer-shell-dev \
  libgtk-4-dev libgtk4-layer-shell-dev \
  valac valadoc cmake libpipewire-0.3-dev libwireplumber-0.5-dev \
  libjson-glib-dev libgudev-1.0-dev libsoup-3.0-dev fonts-inter
npm install --global sass
```

Build and install only the Astal libraries this config uses:

```sh
git clone https://github.com/Aylur/astal.git astal
cd astal/lib/astal/io
meson setup build
ninja -C build
sudo meson install -C build
cd ../gtk3
meson setup build
ninja -C build
sudo meson install -C build
cd ../../notifd
meson setup build -Dcli=false
ninja -C build
sudo meson install -C build
cd ../wireplumber
meson setup build
ninja -C build
sudo meson install -C build
sudo ldconfig
```

Build and install AGS:

```sh
cd ../..
git clone https://github.com/Aylur/ags.git ags
cd ags
npm install
meson setup build
ninja -C build
sudo meson install -C build
sudo ldconfig
```

For Ubuntu source installs under `/usr/local`, add the multiarch typelib folder
to GJS's search path before launching:

```sh
export GI_TYPELIB_PATH="/usr/local/lib/$(gcc -print-multiarch)/girepository-1.0${GI_TYPELIB_PATH:+:$GI_TYPELIB_PATH}"
```

Current Astal WirePlumber source requires WirePlumber 0.5. Ubuntu 24.04's
default repositories may only provide 0.4; use a 0.5 package/build before
building Astal there. The install procedure above is verified on Ubuntu 26.04.

## Arch

Ensure the desktop runtime packages are installed, then install the AGS/Astal
packages from the AUR:

```sh
sudo pacman -S sway pipewire wireplumber networkmanager dart-sass
yay -S aylurs-gtk-shell-git libastal-meta ttf-inter
```

Use the Arch AUR helper already configured on the system if it is not `yay`.

## Start automatically from Sway

First, test the config manually:

```sh
cd ~/.config/ags
ags run app.ts
```

Then add one `exec` line to `~/.config/sway/config`. Use the source-build line
on Ubuntu:

```ini
exec --no-startup-id sh -c 'cd ~/.config/ags && GI_TYPELIB_PATH=/usr/local/lib/$(gcc -print-multiarch)/girepository-1.0 ags run app.ts'
```

For an Arch AUR install, use:

```ini
exec --no-startup-id sh -c 'cd ~/.config/ags && ags run app.ts'
```

`exec` starts AGS once when the Sway session starts and avoids launching another
instance on every config reload. Restart Sway after adding the line, or run the
manual command for the current session. The Ubuntu command sets the typelib
path needed by Astal libraries installed under `/usr/local`.

## Run and test

Clone this repository to `~/.config/ags`, then run:

```sh
cd ~/.config/ags
ags run app.ts
```

Use `ags inspect` for live CSS debugging.

AstalNotifd must own `org.freedesktop.Notifications` to handle notifications.
Do not automatically stop or remove swaync: ask before changing the user's Sway
config. If swaync is running, AGS will log that it cannot become the notification
daemon, and notification handling must be tested separately after the user
chooses which daemon to run.

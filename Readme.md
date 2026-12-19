# 🔗 Dotfiles Symlink Script

This script creates symbolic links from your `~/dotfiles` directory into appropriate locations like `~/.config/` or your home directory (`~`), based on the type of file or folder.

## 📦 Usage

```bash
./linkdot.sh <name>
```

## 📦 Example
```
./linkdot.sh nvim        # Links ~/dotfiles/nvim → ~/.config/nvim
./linkdot.sh alacritty   # Links ~/dotfiles/alacritty → ~/.config/alacritty
./linkdot.sh .zshrc      # Links ~/dotfiles/.zshrc → ~/.zshrc
```

## Sway and Hyprland

The `sway/config` and `hypr/` directories provide separate native compositor
configurations. Both use the matching TokyoNight Waybar style; Sway starts
`waybar/config-sway.jsonc`, while Hyprland uses `waybar/config.jsonc`.

Install the required Go helper once after installing Go:

```bash
# On Ubuntu, if Go is not already installed:
sudo apt install golang-go

mkdir -p ~/.local/bin
cd ~/dotfiles/desktop-tools
go build -o ~/.local/bin/desktop-tools .
cd ~/dotfiles
./linkdot.sh hypr
./linkdot.sh sway
./linkdot.sh waybar
```

The helper handles screenshots (including clipboard copy) and starts
`hyprsunset` in Hyprland. Sway starts `wlsunset` directly and uses the
`sway-notification-center` package for notifications. Install those utilities,
`grim`, `slurp`, `wl-clipboard`, `libnotify-bin`, and the apps named in the
compositor config through Ubuntu's packages or your preferred package source.
Night light starts automatically; Sway uses Dhaka coordinates and switches
between 6500 K daytime and 4000 K nighttime temperatures.

#!/usr/bin/env bash
sudo pacman -S ttf-jetbrains-mono-nerd
sudo pacman -S  zsh neovim btop zoxide hyprpolkitagent hyprpaper waybar wl-clipboard unzip swaync swaync-client hyprsunset
sudo pacman -S --needed base-devel git debugedit fakeroot
git clone https://aur.archlinux.org/yay.git
cd yay
makepkg -si

git config --global user.name "mustafa-shahriar"
git config --global user.email "mostafashahriar598@gmail.com"

curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

yay -s zen-browser-bin

# Node js
set -euo pipefail

NVM_VERSION="v0.40.3"
export NVM_DIR="${NVM_DIR:-${XDG_CONFIG_HOME:+$XDG_CONFIG_HOME/nvm}}"
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"

echo "Installing nvm ${NVM_VERSION} into ${NVM_DIR}..."
curl -fsSL "https://raw.githubusercontent.com/nvm-sh/nvm/${NVM_VERSION}/install.sh" | bash

# nvm.sh isn't nounset-safe
set +u
. "$NVM_DIR/nvm.sh"

echo "Installing latest Node LTS..."
nvm install --lts
nvm alias default 'lts/*'
nvm use default
set -u

echo "node: $(node -v)"
echo "npm:  $(npm -v)"

# zsh
sh -c "$(curl -fsSL https://raw.githubusercontent.com/ohmyzsh/ohmyzsh/master/tools/install.sh)"
chsh -s $(which zsh)

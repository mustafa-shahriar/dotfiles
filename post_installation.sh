sudo pacman -S os-prober # for grub

# jetbrains nerd font
sudo pacman -S ttf-jetbrains-mono-nerd
sudo pacman -S yazi

sudo pacman -S wl-clipboard pavucontrol

sudo pacman -S hyprpaper hyprsunset
sudo pacman -S swaync fcitx5 unzip

# package for dolphine to extract files
sudo pacman -S ark

#z oxide
sudo pacman -S zoxide

#zsh
sudo pacman -S zsh which
git clone https://github.com/zsh-users/zsh-autosuggestions ${ZSH_CUSTOM:-~/.oh-my-zsh/custom}/plugins/zsh-autosuggestions
chsh -s $(which zsh)

# oh my zsh
sh -c "$(curl -fsSL https://raw.githubusercontent.com/ohmyzsh/ohmyzsh/master/tools/install.sh)"

# install rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.5/install.sh | bash

# gcc and other c tools for rust and nvim
sudo pacman -S base-devel tree-sitter tree-sitter-cli

# for birghtness and volume control
sudo pacman -S brightnessctl wireplumber

# for pdf
sudo pacman -S zathura zathura-pdf-mupdf

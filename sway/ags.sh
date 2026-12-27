#!/bin/sh
export NVM_DIR="$HOME/.config/nvm"
. "$NVM_DIR/nvm.sh"    # puts nvm's node and sass on PATH

export PATH="$HOME/.local/bin:$PATH"
export GI_TYPELIB_PATH=/usr/local/lib/x86_64-linux-gnu/girepository-1.0
export LD_LIBRARY_PATH=/usr/local/lib/x86_64-linux-gnu

cd "$HOME/.config/ags" || exit 1
exec ags run

#!/bin/bash

set -e

dotfiles_dir="$HOME/dotfiles"

for source in "$dotfiles_dir"/* "$dotfiles_dir"/.[!.]*; do
  # Skip if nothing matches
  [ -e "$source" ] || [ -L "$source" ] || continue

  name=$(basename "$source")

  # Handle hidden files (.zshrc, .gitconfig, etc.)
  if [[ "$name" == .* ]]; then
    target="$HOME/$name"
  else
    target="$HOME/.config/$name"
  fi

  # Skip existing targets
  if [ -e "$target" ] || [ -L "$target" ]; then
    echo "Skipping $target (already exists)"
    continue
  fi

  # Create parent directory if needed
  mkdir -p "$(dirname "$target")"

  # Create symlink
  ln -s "$source" "$target"

  echo "Linked $source → $target"
done

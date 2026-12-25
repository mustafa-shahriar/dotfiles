#!/usr/bin/env bash

set -e

NVM_VERSION="v0.40.3"

echo "================================"
echo " Installing NVM"
echo "================================"

# Detect shell configuration
if [ -n "$ZSH_VERSION" ]; then
    PROFILE="$HOME/.zshrc"
elif [ -n "$BASH_VERSION" ]; then
    PROFILE="$HOME/.bashrc"
else
    PROFILE="$HOME/.profile"
fi

# Install NVM
echo "Downloading and installing NVM..."

curl -o- "https://raw.githubusercontent.com/nvm-sh/nvm/${NVM_VERSION}/install.sh" | bash

# Configure NVM
export NVM_DIR="$HOME/.nvm"

if [ -s "$NVM_DIR/nvm.sh" ]; then
    source "$NVM_DIR/nvm.sh"
else
    echo "Error: NVM installation failed!"
    exit 1
fi

# Verify installation
if command -v nvm &> /dev/null; then
    echo ""
    echo "NVM installed successfully!"
    nvm --version
else
    echo "NVM installation completed, but nvm is not available."
    echo "Run: source $PROFILE"
    exit 1
fi

echo ""
echo "To install the latest Node.js:"
echo "  nvm install node"
echo ""
echo "To install the LTS version:"
echo "  nvm install --lts"
echo ""
echo "To use the LTS version:"
echo "  nvm use --lts"

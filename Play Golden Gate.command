#!/bin/bash
# GOLDEN GATE: FOGFALL — macOS launcher
# Opens the game in Chrome if available, otherwise your default browser.

cd "$(dirname "$0")" || exit 1
GAME="$PWD/index.html"

if [ -d "/Applications/Google Chrome.app" ]; then
  open -a "Google Chrome" "$GAME"
elif [ -d "/Applications/Safari.app" ]; then
  open -a "Safari" "$GAME"
else
  open "$GAME"
fi

exit 0

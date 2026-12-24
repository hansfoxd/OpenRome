#!/usr/bin/env bash
# Starts the local server and opens the game in the browser, so that Save writes straight into the project.
# Close this window, or press Ctrl+C in it, to stop. Without Node.js the game opens from disk; Save then downloads a file.
cd "$(dirname "$0")" || exit 1
if command -v node >/dev/null 2>&1; then exec node tools/serve.js --open "$@"; fi
echo "Node.js is not installed, so the game opens without the server. Saving downloads a file for the usr folder."
if command -v xdg-open >/dev/null 2>&1; then xdg-open index.html; else open index.html; fi

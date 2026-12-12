#!/bin/zsh -l
cd "$(dirname "$0")"
if ! command -v node >/dev/null; then echo "Node.js is missing. Install it from https://nodejs.org, then open this file again."; read -k1 "?Press any key to close."; exit 1; fi
node start.mjs || read -k1 "?Press any key to close."

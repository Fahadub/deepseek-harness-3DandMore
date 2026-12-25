#!/bin/sh
# DeepSeek Harness 3D on macOS and Linux. Windows: START.bat
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null 2>&1 || { echo 'Node.js 22 or newer is needed: https://nodejs.org'; exit 1; }
if [ ! -d node_modules ]; then
  command -v pnpm >/dev/null 2>&1 || { echo 'pnpm is needed. Run: npm install -g pnpm'; exit 1; }
  echo 'Installing dependencies (first run only)...'
  pnpm install || exit 1
fi
command -v blender >/dev/null 2>&1 || [ -n "$BLENDER_PATH" ] || [ -d /Applications/Blender.app ] || echo 'Note: Blender was not found. Install it from https://www.blender.org to animate models, or set BLENDER_PATH.'
exec node tools-suite/start.mjs "$@"

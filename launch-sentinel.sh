#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
node -e 'const major = Number(process.versions.node.split(".")[0]); if (major < 22) { console.error("Node.js 22 or newer is required."); process.exit(1); }'
if [ ! -f node_modules/typescript/bin/tsc ] && ! command -v tsc >/dev/null 2>&1; then
  npm ci
fi
exec npm run dev

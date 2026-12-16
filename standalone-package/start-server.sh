#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if [ ! -f .env ] && [ -f .env.example ]; then
  cp .env.example .env
  echo "Created .env from .env.example — review credentials before exposing publicly."
fi

if [ ! -d node_modules ]; then
  echo "Installing production dependencies..."
  npm install --omit=dev --no-audit --no-fund
fi

export NODE_ENV=production
exec node server.mjs

@echo off
cd /d "%~dp0"

if not exist .env if exist .env.example (
  copy .env.example .env >nul
  echo Created .env from .env.example
)

if not exist node_modules (
  echo Installing production dependencies...
  call npm install --omit=dev --no-audit --no-fund
)

set NODE_ENV=production
node server.mjs

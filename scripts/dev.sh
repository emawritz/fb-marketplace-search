#!/usr/bin/env bash
# Arranca backend + frontend en paralelo.
set -e
cd "$(dirname "$0")/.."

# Backend
if [ ! -d ".venv" ]; then
  python3 -m venv .venv
  source .venv/bin/activate
  pip install -r requirements.txt
else
  source .venv/bin/activate
fi

# Frontend deps
if [ ! -d "web/node_modules" ]; then
  (cd web && npm install)
fi

# Run both
trap 'kill 0' EXIT
uvicorn api.server:app --reload --port 8000 &
(cd web && npm run dev) &
wait

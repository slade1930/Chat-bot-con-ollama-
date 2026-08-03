#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "==> Slazx dev"
if [[ ! -d apps/api/.venv ]]; then
  echo "==> Creando venv de la API..."
  (cd apps/api && python3 -m venv .venv && ./.venv/bin/pip install -e ".[dev]")
fi

echo "==> Aplicando migraciones..."
(cd apps/api && ./.venv/bin/alembic upgrade head)

echo "==> Instalando dependencias web..."
(cd apps/web && pnpm install --frozen-lockfile 2>/dev/null || pnpm install)

echo "==> Arrancando API (puerto 8000) + Web (puerto 3000)..."
trap 'kill 0' EXIT INT TERM
(cd apps/api && ./.venv/bin/uvicorn slazx.presentation.app:app --reload --port 8000) &
(cd apps/web && pnpm dev) &
wait

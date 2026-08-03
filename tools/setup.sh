#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "==> Slazx setup"

echo "==> 1/4 Modelos Ollama"
ollama pull qwen2.5:3b || true
ollama pull nomic-embed-text || true

echo "==> 2/4 Base de datos"
psql -d postgres -tc "SELECT 1 FROM pg_roles WHERE rolname='slazx'" | grep -q 1 || psql -d postgres -c "CREATE ROLE slazx LOGIN PASSWORD 'slazx_dev';"
psql -d postgres -tc "SELECT 1 FROM pg_database WHERE datname='slazx'" | grep -q 1 || createdb -O slazx slazx

echo "==> 3/4 API (venv + deps)"
cd apps/api
python3 -m venv .venv
./.venv/bin/pip install --upgrade pip
./.venv/bin/pip install -e ".[dev]"

echo "==> 4/4 Web (deps)"
cd "$ROOT/apps/web"
pnpm install

echo "==> Listo. Ejecuta: make dev"

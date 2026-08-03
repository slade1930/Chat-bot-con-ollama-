#!/usr/bin/env bash
set -euo pipefail
psql -d postgres -tc "SELECT 1 FROM pg_roles WHERE rolname='slazx'" | grep -q 1 || psql -d postgres -c "CREATE ROLE slazx LOGIN PASSWORD 'slazx_dev';"
psql -d postgres -tc "SELECT 1 FROM pg_database WHERE datname='slazx'" | grep -q 1 || createdb -O slazx slazx
cd "$(dirname "${BASH_SOURCE[0]}")/../apps/api"
./.venv/bin/alembic upgrade head
echo "==> DB lista y migrada"

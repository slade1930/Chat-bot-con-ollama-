.PHONY: dev setup pull-models db-up api web test lint build

dev:
	bash tools/dev.sh

setup:
	bash tools/setup.sh

pull-models:
	bash tools/pull-models.sh

db-up:
	bash tools/db-up.sh

api:
	cd apps/api && .venv/bin/uvicorn slazx.presentation.app:app --reload --port 8000

web:
	pnpm --filter @slazx/web dev

test:
	cd apps/api && .venv/bin/pytest -q
	pnpm --filter @slazx/web test

lint:
	pnpm --filter @slazx/web lint

build:
	pnpm --filter @slazx/web build

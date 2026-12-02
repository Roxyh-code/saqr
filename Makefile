.PHONY: api web test-api lint-api typecheck-api test-web test-e2e check-web

api:
	cd api && uv run fastapi dev app/main.py --host 127.0.0.1 --port 8000

web:
	cd web && npm run dev

test-api:
	cd api && uv run pytest

lint-api:
	cd api && uv run ruff check .

typecheck-api:
	cd api && uv run mypy app

test-web:
	cd web && npm test

test-e2e:
	cd web && npm run test:e2e

check-web:
	cd web && npm test && npm run lint && npm run build && npx tsc --noEmit

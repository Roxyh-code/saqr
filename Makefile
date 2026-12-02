.PHONY: api web test-api lint-api typecheck-api check-web

api:
	cd apps/api && uv run fastapi dev app/main.py --host 127.0.0.1 --port 8000

web:
	cd apps/web && npm run dev

test-api:
	cd apps/api && uv run pytest

lint-api:
	cd apps/api && uv run ruff check .

typecheck-api:
	cd apps/api && uv run mypy app

check-web:
	cd apps/web && npx tsc --noEmit && npm run lint && npm run build

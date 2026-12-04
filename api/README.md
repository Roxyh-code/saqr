# Saqr API

```bash
cp .env.example .env
uv sync
uv run fastapi dev app/main.py --host 127.0.0.1 --port 8000
```

Run checks:

```bash
uv run pytest
uv run ruff check .
uv run mypy app
```

The database, migrations, domain modules, adapters, and route modules are scaffolded for implementation. Do not treat the VAT configuration placeholder as approved legal logic.

## AI extraction foundation (A.01)
`app.services.extraction.ExtractionService` takes an injected `LLMAdapter(provider, model, transport)`. Call `extract(tuple_of_canonical_VisionPage, timeout_seconds=..., max_output_tokens=...)` with one invoice's ordered image pages. Return value contains a strictly validated unverified candidate plus model/prompt/schema/usage/latency metadata. For future JSONB storage, use `candidate.model_dump(mode="json")` after the A.03 reliability gate. Do not treat `candidate` as a tax verdict. No concrete vendor transport or automatic mock fallback is configured by this task. Offline contract tests: `uv run pytest tests/test_extraction_schema.py tests/test_llm_extraction.py`. Real provider selection, canonical PDF/image pipeline, OCR, normalization and worker persistence are separate tasks.

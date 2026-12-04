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

## A.02 Vision + OCR
A.02 supplies `OpenAIResponsesTransport(api_key)` as an opt-in candidate; no model is selected automatically. A worker must explicitly construct `LLMAdapter("openai", chosen_model, OpenAIResponsesTransport(api_key))`, wrap it with `ExtractionService`, then call `await read_invoice(extraction, TesseractOCR("eng+ara"), pages, limits=PageLimits(...), timeout_seconds=..., max_output_tokens=..., min_confidence=...)` from `app.services.vision_ocr`. Import `PageLimits` from `app.services.canonical_pages`; pages must be validated upright canonical images from I.03, not original PDF bytes. Set measured limits before live use. Install Tesseract with both English and Arabic traineddata and verify `tesseract --list-langs`. Offline tests: `uv run pytest tests/test_vision_transport.py tests/test_ocr_alignment.py tests/test_vision_ocr_pipeline.py`. A successful candidate is not verified extraction or tax advice; the A.03 reliability gate and I.03/I.05 persistence must be integrated before live batch execution. Real provider calls require explicit approval, compatible configured model and authorized synthetic/redacted test images. Never commit keys or real receipts. Phase 6 viewer will display confirmed rule findings on these exact page images across camera, image upload and PDF upload; unconfirmed boxes omitted.

## A.03 Source reliability
Use `app.services.extraction_reliability.read_reliably` instead of calling `read_invoice` directly for the proposed R2 acceptance path. Supply the A.02 canonical pages, `PageLimits`, `ReliabilityBudget(timeout_seconds, max_output_tokens_per_call, max_total_output_tokens)` and measured OCR `min_confidence`. The result retains first/final extraction and assessments, OCR outcome, admitted model calls, reserved output allowances and sanitized retry outcome. `assessment.r2_ready` is only permission under the provisional source gate to hand off R2 arithmetic inputs; it is not a complete invoice approval, tax finding, or confirmation of absent fields. The initial table matcher is deliberately limited to one single-page six-column labelled LTR table; unsupported real layouts require manual review until evidence coverage improves. I.04 owner must approve policy and field-key projection before live integration. Offline tests: `uv run pytest tests/test_extraction_reliability.py` plus existing extraction/OCR tests. No live provider call required. Full B.04 accounting and real-fixture evaluation remain pending.

## A.04 Investigator runtime (B.01/B.02)
Construct a server-owned `FindingContext` with verified `Fact` objects and `FindingScope`, an explicitly configured `LLMAdapter`, authenticated `EvidenceSource`, and `InvestigatorBudget`. Call `await app.agent.investigator.investigate(run_id=..., context=..., adapter=..., source=..., budget=..., checkpoint=...)`. Tool inputs are bound server-side, and tool output must be scoped verified facts with explicit availability. `RunSnapshot` serializes ordered sanitized events; an optional async checkpoint sink must durably record admissions before effects in production. `recover_interrupted` closes unfinished snapshots to fallback, never replays. No database persistence, live evidence source or default model configured. The raw runtime recommendation is internal and unverified; use the checked B.03/B.04 entry point below for downstream validation. I.05/B.05 durability and measured production budget settings remain open. Offline tests: `uv run pytest tests/test_investigator_runtime.py tests/test_investigator_transport.py`.

## B.03/B.04 checked Investigator and shared budget
Create one `ExecutionBudget(ExecutionLimits(...), estimate_input=...)` per bounded pipeline/batch scope and inject it into every `LLMAdapter(..., execution_budget=shared)` used by A.03 extraction and the checked Investigator. Supply finite measured limits and a conservative provider/model-specific estimator covering images, instructions, context and schema. `run_batch(items, work, max_workers=...)` caps active invoice tasks and accepts at most 20 items. Use `investigate_checked` rather than raw `investigate` for recommendations. It verifies original scoped rule facts, rule/action/template compatibility, relationships and exact localized numeric tokens; unsupported evidence falls back to manual review. The returned `CheckedRecommendation` has EN/AR text, action, template/version, fact IDs and provisional report treatment; do not treat this as final tax or report eligibility. Persist checked result and terminal trace atomically in the future worker. Ledger records reservations separately from actual usage (unknown stays unknown), prevents duplicate correlated effects in one process, and stops new calls after measured overrun. No real provider/price/estimator defaults, no distributed quota. Offline tests: `uv run pytest tests/test_semantic_guard.py tests/test_execution_budget.py tests/test_extraction_reliability.py`.

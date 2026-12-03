# Saqr documentation map

This directory is the maintained product and engineering reference for Saqr. The focused documents below contain the current design, implementation contracts, approved product behaviour, and unresolved decisions. PostgreSQL is the only supported database; SQLite references in archived source snapshots are historical and must not be copied into active code or environments. Keep these focused documents as the single maintained documentation set. Dated files in [`source/`](source/) are publication or provenance snapshots, not a second maintained specification.

## Source of truth and conflict handling

Use this order whenever requirements, design notes, and implementation differ:

1. The user's latest explicit instruction or confirmed product decision.
2. The current repository implementation and its tests for **what exists today**.
3. Approved product requirements and decisions stated in `00-product-context.md`, `02-invoice-processing.md`, and `03-frontend-and-experience.md`.
4. The proposed technical implementation contracts in the relevant focused documents. A proposal is not automatically a product approval.
5. Explicitly listed open decisions in `08-delivery-and-open-decisions.md`. Do not resolve them silently.
6. Engineering inference, which must be identified as an inference and never presented as a confirmed requirement.

**Non-negotiable communication boundary:** the report is addressed to the selected client's finance contact. Saqr prepares a `ClientReport` and separate forward-ready `SupplierNote` records. The client decides whether to forward a note to a supplier. Saqr never opens a supplier destination and never sends a message automatically.

**Non-negotiable trust boundary:** deterministic backend rules own VAT outcomes and server-computed facts own every displayed number. The investigator is bounded and advisory. Untrusted or inconsistent extraction becomes manual review; uncertain OCR geometry produces no overlay. Findings are review flags, not tax advice.

## Read order

1. Read the repository-level [`AGENTS.md`](../AGENTS.md) for AI-agent operating rules and task routing.
2. Read this map for source precedence, document ownership, commands, and repository layout.
3. Read only the one or two focused documents needed for the task.
4. Read [`09-tech-stack-reference.md`](09-tech-stack-reference.md) only for the framework/library/provider API involved, and verify the installed dependency in the repository manifests first.
5. Open a PNG in [`assets/`](assets/README.md) only when spatial information in a diagram materially helps; the Markdown contracts remain authoritative.

## Repository layout and local commands

The application folders are top-level siblings:

| Path | Contents | Working-directory root for |
|---|---|---|
| `api/` | FastAPI application, tests, migrations, `pyproject.toml`, `uv.lock` | Python, FastAPI, and `uv` commands |
| `web/` | Next.js source, public assets, `package.json`, `package-lock.json` | Node.js and npm commands |
| `docs/` | Product and engineering documentation plus current diagrams | Product and engineering guidance |
| `.github/` | CI, dependency review, Dependabot, pull-request template | Repository automation |

Run the API from `api/` (Terminal 1):

```bash
cd api
uv sync
uv run fastapi dev app/main.py --host 127.0.0.1 --port 8000
```

Run the frontend from `web/` (Terminal 2):

```bash
cd web
npm ci
npm run dev
```

Run checks from each project root:

```bash
# From api/
uv run pytest
uv run ruff check .
uv run mypy app

# From web/
npm test
npm run lint
npm run build
npx tsc --noEmit
```

**Working-directory requirement:** API settings load `.env` from the process working directory. The default database, upload, and ruleset paths are relative too. Start API commands from `api/`; start frontend commands from `web/` so the correct package manifest and `.env.local` are used.

Environment templates are `api/.env.example` and `web/.env.local.example`. Copy them to `api/.env` and `web/.env.local` for local use. Never commit populated environment files or secrets.

## Document index

| File | Use it for | Key contents |
|---|---|---|
| [`00-product-context.md`](00-product-context.md) | Product scope, user roles, goals, approved screens and demo acceptance | P0/P1/P2, client-report policy, trust promise, visual identity |
| [`01-system-architecture.md`](01-system-architecture.md) | Architecture, boundaries, integrations and deployment shape | Runtime components, responsibilities, repository placement, client communication boundary |
| [`02-invoice-processing.md`](02-invoice-processing.md) | Invoice and batch lifecycle | Capture, extraction, OCR alignment, rules, agent, report stage, lifecycle and B.05 idempotency/recovery |
| [`03-frontend-and-experience.md`](03-frontend-and-experience.md) | Pages, UI state, camera, Saqr and accessibility | Approved screen sequence, route/component target, mood contract, overlays, locale, report hand-off |
| [`04-backend-and-vat-rules.md`](04-backend-and-vat-rules.md) | Backend modules and deterministic financial logic | Extraction schema, normalization, integer-fils arithmetic, R1–R4, risk aggregation, separation of responsibilities |
| [`05-agent-and-trust-guardrails.md`](05-agent-and-trust-guardrails.md) | Investigator orchestration and generated-text safety | B.01–B.04 context/state/evidence/budgets, typed tools, number guard, report eligibility, trace, voice safety |
| [`06-data-model-and-api.md`](06-data-model-and-api.md) | Persistence and API implementation | Entities, relationships, constraints, endpoints, request/response examples, error envelope, repository reconciliation |
| [`07-quality-security-and-deployment.md`](07-quality-security-and-deployment.md) | File safety, privacy, tests, evaluation, CI and deployment | Test matrix, 9.05 observability, 9.08 evaluation harness, environment variables, smoke test |
| [`08-delivery-and-open-decisions.md`](08-delivery-and-open-decisions.md) | Ownership, delivery plan, definition of done and unresolved choices | Critical path, risks, product/legal/API decisions that require confirmation |
| [`09-tech-stack-reference.md`](09-tech-stack-reference.md) | Official external technology references | Frontend/backend frameworks, OCR/LLM/TTS, tests, CI, hosting, documentation retrieval |
| [`26-backend-execution-contract.md`](26-backend-execution-contract.md) | Normative backend execution and persistence contract | Supplier identity, R2/R3/R4 decisions, schema/statuses, API additions, uploads, PostgreSQL transactions and Alembic |

## Task-based routing

| Task | Minimum reading set |
|---|---|
| Understand the product or P0/P1/P2 scope | `00-product-context.md` |
| Change architecture or an external integration | `01-system-architecture.md` + the affected domain document |
| Change invoice capture, extraction lifecycle, polling or retry behaviour | `02-invoice-processing.md` + `06-data-model-and-api.md` |
| Change a page, camera UX, Saqr state, overlay or localization | `03-frontend-and-experience.md` |
| Change extraction, arithmetic, VAT rules or risk calculation | `04-backend-and-vat-rules.md` + `02-invoice-processing.md` |
| Change agent tools, prompts, action selection or numeric claims | `05-agent-and-trust-guardrails.md`; add `04-backend-and-vat-rules.md` for rule semantics |
| Generate reports or supplier notes | `05-agent-and-trust-guardrails.md` + `06-data-model-and-api.md`; add `02-invoice-processing.md` for eligibility/timing |
| Change models, migrations, endpoints or DTOs | `06-data-model-and-api.md` + `26-backend-execution-contract.md` + the owning domain document |
| Add tests or evaluation fixtures | `07-quality-security-and-deployment.md` + the feature document under test |
| Change hosting, environment, logs or secrets | `07-quality-security-and-deployment.md` + `01-system-architecture.md` |
| Plan delivery or resolve open decisions | `00-product-context.md` + `08-delivery-and-open-decisions.md` |
| Need official framework/library/provider details | `09-tech-stack-reference.md` + the task-specific document |
| Architecture-wide review | `00` through `08` as needed; do not skip the relevant trust and data/API boundaries |

## Requirement status language

- **Approved product behaviour** — explicitly settled behaviour, including the client as report recipient, report/note separation, approved screen sequence, and Saqr mood names.
- **Requirement** — behaviour stated by the supplied product brief.
- **Proposed baseline** — technical recommendation that makes the product buildable but still needs confirmation where noted.
- **Open decision** — source material does not settle the choice; agents must not guess.
- **Illustrative example** — sample value or payload only; never hard-code it as real business data.

## Diagram guide

- [`assets/architecture.png`](assets/architecture.png) illustrates the proposed target component and data-flow boundaries; see `01-system-architecture.md` for what is implemented today.
- [`assets/client-report-flow.png`](assets/client-report-flow.png) shows the client-recipient and client-forwarded supplier-note hand-off; see `02-invoice-processing.md` and `05-agent-and-trust-guardrails.md`.
- [`assets/README.md`](assets/README.md) explains when to inspect diagrams. Do not load visual assets by default when the text contract is sufficient.

## Dated source snapshots

Files under [`source/`](source/) preserve dated publication and decision-record artifacts, including the v0.1/v0.2 technical design documents and the 2 December 2026 decision addendum. They are archival snapshots, not maintained specifications. For current requirements, implementation status, and open decisions, use this map and the relevant focused documents; check the repository and tests for what is implemented. Where a snapshot differs, the current source-of-truth order above applies.

## Additional proposal and workflow references

- [`10-dec-2-product-updates.md`](10-dec-2-product-updates.md) — historical delta pointer; the focused product and engineering documents remain authoritative.
- [`11-frontend-engineering.md`](11-frontend-engineering.md) — proposed frontend implementation boundaries.
- [`24-ui-layout-standards.md`](24-ui-layout-standards.md) — mandatory shared mobile layout, spacing, illustration containment and visual quality gate for every screen.
- [`25-visual-language.md`](25-visual-language.md) — visual language, component recipes with exact measurements, per-screen block order, defect-prevention rules and the layout audit; reference page in [`design/`](design/saqr-ui-reference.html).
- [`12-testing-strategy.md`](12-testing-strategy.md) — maintained quality gates and Definition of Done.
- [`plans/PLAN.md`](plans/PLAN.md) — canonical task index, ownership, status and work-package links; historical PR references are scoped to Roxyh-code/saqr.
- [`plans/tasks/TEMPLATE.md`](plans/tasks/TEMPLATE.md) — concise persistent implementation plan for each feature/work-package PR; follow the active task link in PLAN rather than reading every plan.
- [`13-agentic-workflow.md`](13-agentic-workflow.md) — implementation and validation workflow.
- [`14-code-review.md`](14-code-review.md) — independent review protocol.
- [`15-deployment-runbook.md`](15-deployment-runbook.md) — proposed release and monitoring guidance.
- [`16-design-tokens.md`](16-design-tokens.md) — semantic token source: palette, type roles, layout, shape, depth, motion and static contrast calculations.
- [`17-accessibility-rtl.md`](17-accessibility-rtl.md) — accessibility and right-to-left layout foundations; validation remains required in real browsers.
- [`18-component-preview.md`](18-component-preview.md) — local-only visual fixture and manual review checklist for shared components.
- [`19-frontend-api-contract.md`](19-frontend-api-contract.md) — provisional frontend DTOs, transport, and runtime decoding; reconcile with backend OpenAPI before live integration.
- [`20-query-state.md`](20-query-state.md) — query cache, polling and money/locale helpers.
- [`21-mock-api.md`](21-mock-api.md) — explicit synthetic mock mode and limitations.
- [`22-frontend-test-setup.md`](22-frontend-test-setup.md) — unit/component tests and CI commands.
- [`23-e2e-testing.md`](23-e2e-testing.md) — mobile browser smoke tests and manual execution.
- [`adr/0001-camera-validation.md`](adr/0001-camera-validation.md) — camera research and deferred device acceptance.
- [`adr/README.md`](adr/README.md) and [`adr/TEMPLATE.md`](adr/TEMPLATE.md) — proposed decision-record convention and template.

These references mix implemented infrastructure and proposed feature contracts; check each file and actual CI evidence for validation status.

## Original design source and figure provenance

The archived **Saqr Technical Design Document v0.1** PDF is retained under `source/` for wording and visual comparison. Its figures are in `assets/`: `system-architecture.png` (page 5), `six-step-product-workflow.png` (page 6), and `invoice-processing-lifecycle.png` (page 7). Page numbers in the source notes refer to printed PDF pages.

## Canonical ownership of cross-cutting contracts

- Product inclusion/exclusion policy: 00; user-facing screens/interaction: 03.
- Backend schema, normalization, PostgreSQL transaction/concurrency and upload/API decisions: 25; wire model inventory: 06.
- Extraction reliability/R2 and risk computation: 04; lifecycle and mutation recovery (B.05): 02; wire and persistence contracts: 06.
- Investigator constraints B.01–B.04 and checked text: 05; pipeline metrics and evaluation: 07.
- Unresolved choices and ownership: 08; task IDs and implementation backlog: PLAN.
- Frontend provisional transport/decoding: 19; cache/polling: 20; synthetic mocks: 21.
- CI commands and testing setup: 12, 22, 23 and .github/README.md.

Summaries in AGENTS and other focused docs route to these owners; do not treat them as independent implementations or duplicate specifications. Report and supplier-note inclusion follows F10 in 00; WhatsApp prefill uses verified ClientReport.body once, while its server-side composition is unresolved in 08.

## Maintenance rules

- Keep one maintained statement of each requirement in its owning focused document; link to it rather than creating a competing copy.
- When a confirmed product decision changes, update the owning document and every directly affected contract in the same change.
- When code or tests differ from the design, record what exists and what remains to be implemented; documentation must not claim a proposed feature is shipped.
- Preserve operational traceability for rules, prompts, model configuration, report templates, and evaluation fixtures where required. This is runtime reproducibility metadata, not document release labeling.

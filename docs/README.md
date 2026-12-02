# Saqr documentation map

This directory is a **task-oriented reference library** for human developers and AI coding agents. It restructures the 20-page Technical Design Document v0.1 into smaller documents so a coding agent can load only what a task needs.

## Read order

1. Repository root: [`AGENTS.md`](../AGENTS.md) — operating rules and document routing.
2. This file — index and source-status legend.
3. One or two focused documents below — avoid loading all documents unless doing a deliberate architecture-wide review.
4. Official technology documentation only for the library/API involved in the task: [`09-tech-stack-reference.md`](09-tech-stack-reference.md). Use the version matching the installed dependency.
5. PNG figures and the original PDF are **optional verification assets**, not default reading. Open a specific figure only for a visual question that the Markdown does not answer; open only the relevant PDF page when exact source wording or a missing detail must be checked: [`source/Saqr_Technical_Design_Document_v0.1.pdf`](source/Saqr_Technical_Design_Document_v0.1.pdf).

## Current repository layout and local commands

The checked-in application folders are located directly at the repository root:

| Path | Contents | Project root for |
|---|---|---|
| `api/` | `app/`, `tests/`, `migrations/`, `pyproject.toml`, `uv.lock` | FastAPI, Python, and `uv` commands |
| `web/` | `src/`, `public/`, `package.json`, `package-lock.json` | Next.js, Node.js, and `npm` commands |
| `docs/` | This documentation library, figures, and source design | Product and engineering guidance |

There is no intermediate application-workspace directory. Use the paths above exactly; do not move either project beneath another directory to match an outdated example.

Run the API from the `api/` directory (Terminal 1):

```bash
cd api
uv sync
uv run fastapi dev app/main.py --host 127.0.0.1 --port 8000
```

Run the frontend from the `web/` directory (Terminal 2):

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
npx tsc --noEmit
npm run lint
npm run build
```

**Working-directory requirement:** the API settings load `.env` from the process working directory. Its default database, upload, and ruleset paths are also relative (`./data/...` and `app/rules/config.yaml`). Start API commands from `api/` so these paths and `RULESET_PATH` resolve as intended. Start frontend commands from `web/` so the correct `package.json` and `.env.local` are used.

Environment templates are `api/.env.example` and `web/.env.local.example`. Copy them to `api/.env` and `web/.env.local` respectively; never commit populated environment files or secrets.

## Document index

| File | Use it for | Source sections |
|---|---|---|
| [`00-product-context.md`](00-product-context.md) | Product purpose, users, flow, features, priorities, demo targets, UX principles | Executive summary; scope; PRD/concept references |
| [`01-system-architecture.md`](01-system-architecture.md) | Components, boundaries, stack, external services, architecture diagram | §1.1; §3 |
| [`02-invoice-processing.md`](02-invoice-processing.md) | Six-step user flow, processing pipeline, invoice states, async processing | §4 |
| [`03-frontend-and-experience.md`](03-frontend-and-experience.md) | Screens, client state, Saqr component, moods, assets, field overlays, accessibility | §5 |
| [`04-backend-and-vat-rules.md`](04-backend-and-vat-rules.md) | Backend modules, extraction schema, normalization, arithmetic, R1–R4, rule config, risk | §6 |
| [`05-agent-and-trust-guardrails.md`](05-agent-and-trust-guardrails.md) | Agent tools, limits, action enum, numeric validation, supplier messages | §6.7–§6.9; Appendix A–B |
| [`06-data-model-and-api.md`](06-data-model-and-api.md) | Entities, relationships, persistence rules, endpoints, payload examples | §7–§8 |
| [`07-quality-security-and-deployment.md`](07-quality-security-and-deployment.md) | File safety, privacy, resilience, test plan, evaluation, CI, hosting, env vars | §9–§11 |
| [`08-delivery-and-open-decisions.md`](08-delivery-and-open-decisions.md) | Milestones, owners, critical path, P0 DoD, risks, decisions to confirm | §12–§13 |
| [`09-tech-stack-reference.md`](09-tech-stack-reference.md) | Official vendor/library docs for the selected framework, database, AI provider, OCR, testing tools and host | Proposed stack in §1.1 and §3, CI/deployment in §10–§11 |

## Task-based routing

| Developer / AI task | Minimum reading set |
|---|---|
| Add or change a page/component | `03-frontend-and-experience.md`; add `06-data-model-and-api.md` only if API contracts change |
| Add/change an API endpoint | `06-data-model-and-api.md`; add the relevant processing/domain document |
| Implement invoice upload or processing status | `02-invoice-processing.md` + `06-data-model-and-api.md` |
| Implement extraction or arithmetic | `04-backend-and-vat-rules.md` + `02-invoice-processing.md` |
| Implement or change one VAT rule | `04-backend-and-vat-rules.md` + `08-delivery-and-open-decisions.md` |
| Work on LLM prompts, tools, traces, or numeric claims | `05-agent-and-trust-guardrails.md`; add `04-backend-and-vat-rules.md` for rule semantics |
| Change database fields or migrations | `06-data-model-and-api.md` + the owning domain document |
| Add tests or evaluation fixtures | `07-quality-security-and-deployment.md` + the feature document under test |
| Change hosting, environment, logs, or secrets | `07-quality-security-and-deployment.md` + `01-system-architecture.md` |
| Re-scope P0/P1/P2 or plan delivery | `00-product-context.md` + `08-delivery-and-open-decisions.md` |
| Architecture-wide change | `01-system-architecture.md` plus only the affected domain documents |
| Version-sensitive framework/library/API implementation | `09-tech-stack-reference.md` plus the task-specific design document; open only relevant official docs |

## Live technology references

`09-tech-stack-reference.md` is a curated list of official primary-source docs, checked on 2 December 2026. These links are for current API behaviour and version-sensitive implementation details. They do not pin versions or authorize dependency upgrades. Always inspect the repository lockfile and use documentation compatible with the installed package.

## Status labels used in these docs

- **Requirement** — behaviour explicitly stated in the supplied PRD/concept brief or carried as a P0/P1/P2 requirement in the technical design.
- **Proposed baseline** — a specific implementation recommendation from Technical Design Document v0.1. It is not automatically an approved product decision.
- **Open decision** — the source material does not contain enough information to safely finalize the choice.
- **Illustrative example** — sample payload, configuration, counter value, or demo data; do not hard-code it as production truth.
- **Non-goal** — explicitly outside the current P0 scope unless the team adds it.

## Visual assets and source PDF — use only when needed

The explanations in the focused Markdown files are the default source for implementation. Do not inspect the PNGs or read the PDF just because they are present.

- `assets/system-architecture.png` is Figure 1 (PDF page 5); see `01-system-architecture.md`. Open it only to verify visual topology, arrows, or grouping.
- `assets/six-step-product-workflow.png` is Figure 2 (PDF page 6); see `02-invoice-processing.md` and `00-product-context.md`. Open it only when the supplied visual flow itself matters.
- `assets/invoice-processing-lifecycle.png` is Figure 3 (PDF page 7); see `02-invoice-processing.md`. Open it only to confirm visual state transitions or arrow labels.
- Consult the PDF only for an exact-source check or a detail missing/ambiguous in Markdown, and inspect only the relevant page range. Never read all pages by default.

## Source and provenance

- Primary source: **Saqr Technical Design Document v0.1**, dated **2 December 2026**, 20 pages.
- The original PDF is retained in `docs/source/` for exact wording and visual comparison.
- Original figures extracted from the PDF are in `docs/assets/`:
  - `system-architecture.png` — PDF page 5, Figure 1.
  - `six-step-product-workflow.png` — PDF page 6, Figure 2 (the supplied product workflow).
  - `invoice-processing-lifecycle.png` — PDF page 7, Figure 3.
- Page numbers referenced in the focused documents refer to the printed page numbers in the original PDF.

## Critical note about tax rules

The source document explicitly leaves the legal meaning and exact application of R1–R4 open for confirmation against the relevant UAE authority text. Configuration values such as thresholds, tolerances, match scores, and severity mappings are placeholders until approved. Do not treat this documentation set as tax advice or as final statutory interpretation.

## December 2 product update

- [Product design delta](10-dec-2-product-updates.md): proposed changes; supersedes conflicting v0.1 proposals for frontend planning pending team confirmation.

## Engineering workflow references

- [Frontend architecture](11-frontend-engineering.md) — frontend implementation boundaries.
- [Testing strategy](12-testing-strategy.md) — quality gates and Definition of Done.
- [Master plan](plans/PLAN.md) — stable task IDs and backlog.
- [Agentic workflow](13-agentic-workflow.md) — implementation and validation loop.
- [Independent review](14-code-review.md) — review protocol.
- [ADR convention](adr/README.md) — consequential architecture decisions.

The plan, workflow, review and ADR references require their respective PRs to be merged first. Read only those relevant to the current task.

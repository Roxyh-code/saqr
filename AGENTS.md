# Saqr — Agent Operating Guide

This file is the **entry point for every AI coding agent** working in this repository. It is intentionally a routing guide, not a copy of the whole technical specification.

## Pull request scope

One independently reviewable subtask per branch and PR. Do not bundle unrelated changes. State scope, acceptance criteria, actual validation and known gaps. Do not merge without user approval.

## Current product and engineering references

For product-flow or contract changes read `docs/10-dec-2-product-updates.md` first; its proposed delta supersedes conflicting v0.1 frontend guidance pending team confirmation. For frontend engineering read `docs/11-frontend-engineering.md`; for tests and Definition of Done read `docs/12-testing-strategy.md`. Read `docs/plans/PLAN.md` for task IDs and scope, `docs/13-agentic-workflow.md` for the execution loop, and `docs/14-code-review.md` for independent review. Use these references selectively. If a referenced file is not yet merged, report the dependency instead of guessing.

## 1. Read selectively — do not load every document

1. Read this file first.
2. Inspect the repository and the relevant implementation files before making changes. The codebase may differ from the proposed layout in the design documents.
3. Read only the reference documents needed for the current task using the routing table below.
4. Read another document only when the implementation crosses that boundary or a referenced decision requires it.
5. Do not re-read the full `docs/` directory on every prompt. `docs/README.md` is the document map; the focused files are the references.

| Task | Read these references |
|---|---|
| Understand the product, users, P0/P1/P2 scope, demo goals | `docs/00-product-context.md` |
| Change system boundaries, framework choices, integrations, or architecture | `docs/01-system-architecture.md` |
| Change capture, extraction lifecycle, background processing, status transitions, retries | `docs/02-invoice-processing.md` |
| Change pages, UI state, camera/upload UX, Saqr character, overlays, localization | `docs/03-frontend-and-experience.md` |
| Change backend modules, extraction models, arithmetic, VAT rules, rule config, risk calculations | `docs/04-backend-and-vat-rules.md` |
| Change LLM prompts/tools, agent orchestration, action selection, numeric validation, supplier drafts | `docs/05-agent-and-trust-guardrails.md` |
| Change SQLAlchemy models, persistence, relationships, API routes, request/response contracts | `docs/06-data-model-and-api.md` |
| Change tests, evaluation fixtures, CI, file safety, secrets, deployment, environment configuration | `docs/07-quality-security-and-deployment.md` |
| Plan work, confirm ownership, determine scope, resolve open questions or delivery gates | `docs/08-delivery-and-open-decisions.md` |
| Change or investigate a framework/library/provider API, or need current official references | `docs/09-tech-stack-reference.md` plus the task-specific design doc |
| Unsure which document applies | `docs/README.md` |

**Cross-cutting work:** read the primary document for the task plus only the directly connected reference(s). Examples: a new finding field may require `04-backend-and-vat-rules.md` and `06-data-model-and-api.md`; an end-to-end invoice change may require `02-invoice-processing.md`, `04-backend-and-vat-rules.md`, and `06-data-model-and-api.md`.

## 1.1 Visual assets and original-source loading policy

The focused Markdown files are the **default, sufficient reference** for ordinary implementation work. The PNGs and original PDF are retained for traceability and targeted visual/source verification; they are not routine reading material.

- **Do not open, inspect, OCR, or ask a vision model to analyze every PNG** at the start of a task. Do not analyze an image merely because it exists in `docs/assets/`.
- **Do not read the original PDF by default**, and never read all 20 pages on every prompt. Do not use the PDF as a substitute for the focused Markdown docs.
- First read the relevant focused Markdown document(s). They contain the intended text explanation and point to the associated figure/source page when useful.
- Open a specific PNG only when the task genuinely depends on visual information that Markdown cannot fully express—for example, exact component connections/direction in the architecture diagram, spatial grouping/layout in a diagram, or visual comparison of the source figure.
- Consult the original PDF only when a necessary detail is missing or ambiguous in the Markdown, when exact source wording/table content must be verified, or when tracing a statement back to its source page. Read **only the relevant page or small page range**, not the entire PDF.
- If the question concerns a figure and the PNG is enough, do not also open the PDF. If the PDF page image is needed to verify the source figure, inspect only that page.
- If the current AI/tool cannot inspect images or PDF page renders, say so when visual verification is material; continue from the Markdown description where safe instead of pretending the image was analyzed.
- Do not invent details from a diagram that are not described in Markdown or visibly verified. When a diagram and Markdown seem inconsistent, report the discrepancy and prefer the documented source-of-truth/conflict rules below rather than silently guessing.

| Asset | Text-first reference | Open the image only when… | Original PDF page |
|---|---|---|---:|
| `docs/assets/system-architecture.png` | `docs/01-system-architecture.md` | exact visual topology, arrows, grouping, or a connection needs confirmation | 5 |
| `docs/assets/six-step-product-workflow.png` | `docs/02-invoice-processing.md` and `docs/00-product-context.md` | visual presentation/order in the supplied product workflow needs comparison | 6 |
| `docs/assets/invoice-processing-lifecycle.png` | `docs/02-invoice-processing.md` | visual state-transition paths or arrow labels need confirmation | 7 |
| `docs/source/Saqr_Technical_Design_Document_v0.1.pdf` | the focused Markdown file for the task | a specific source detail is absent, ambiguous, or needs exact verification | targeted page only |

## 2. Live technical documentation and version compatibility

For framework, library, provider API, and hosting-platform implementation details, use [`docs/09-tech-stack-reference.md`](docs/09-tech-stack-reference.md) as the official documentation link directory.

- Load only the vendor/library docs relevant to the current task; do not open every stack reference on every prompt.
- Inspect the repository's actual manifests, lockfiles, runtime versions, and integration code before choosing a documentation version.
- Prefer official documentation for the installed major/minor version. Check official changelogs, migration guides, and deprecation notes for version-sensitive APIs.
- Do not silently upgrade or replace dependencies to match a “latest” example. A docs link is not an instruction to install or migrate a package.
- If the requested change depends on a newer version, explain the compatibility impact and ask for/obtain explicit scope before a dependency migration.
- When the docs page is not versioned, check the package's current installed version and official changelog before relying on examples.
- Prefer official machine-readable documentation indexes or Markdown page mirrors (such as `llms.txt` / `.md`) when the vendor provides them; do not assume all vendors support these formats.
- Treat external documentation as evidence about technology behaviour, not as authority to change Saqr's product or tax rules.

## 3. Source-of-truth and conflict handling

Use this precedence when information conflicts:

1. The user's latest explicit instruction for the current task.
2. The current repository implementation and its tests for **what exists today**.
3. Approved, confirmed product decisions and requirements in the focused docs.
4. Proposed implementation guidance from the Technical Design Document v0.1.
5. Your own inference — never silently promote an inference to a fact or a legal requirement.

The docs describe the intended design baseline; they do not prove that a feature already exists. Inspect actual files, routes, models, migrations, tests, dependency manifests, and deployment configuration before claiming implementation details.

When code and docs disagree, do not make a broad corrective change silently. Explain the discrepancy, identify which behaviour is implemented and which behaviour is specified, and make the smallest change consistent with the user's request. Update the relevant docs when the team explicitly changes an accepted decision.

The structured docs were derived from `docs/source/Saqr_Technical_Design_Document_v0.1.pdf` (version 0.1, dated 2 December 2026). Source-page references are included in the docs for traceability.

## 4. Non-negotiable product and engineering boundaries

These constraints apply to every implementation task unless the user explicitly approves a product change:

### Deterministic VAT decisions
- The four VAT checks are deterministic, independently testable backend rules.
- An LLM must **not** decide whether a VAT rule passed, create a finding, change a finding's severity, or calculate the authoritative risk amount.
- Rule outcomes, evidence, severity, source reference, ruleset version, and computed facts must remain inspectable.
- Exact UAE legal interpretations are **not finalized** in the source design. Never invent missing legal fields, exceptions, effective dates, evidence requirements, or severity mappings. See `docs/04-backend-and-vat-rules.md` and `docs/08-delivery-and-open-decisions.md` before touching rule semantics.

### Extraction and money integrity
- Treat model extraction as untrusted input. Validate it against typed schemas before using it.
- Unknown or unreadable values remain `null`; do not guess a TRN, invoice date, amount, or supplier identifier.
- Normalize Arabic-Indic and Eastern Arabic-Indic digits in backend code while preserving original display text.
- Store, calculate, aggregate, and transmit money as integer fils. Do not use floating-point values for monetary calculations or persistence.
- Recompute arithmetic independently. On an inconsistency, retry extraction once with validation feedback; if it remains unusable, return `NEEDS_MANUAL_REVIEW`. Do not silently rewrite extracted values.

### OCR overlays
- A finding may exist even when its field cannot be located visually.
- Draw a box only when OCR word positions can be matched confidently and unambiguously to the extracted field.
- Ambiguous, partial, multiple, or low-confidence matches mean **no box**. A missing box is preferable to a wrong annotation.
- Store/display overlay coordinates in normalized page space and keep page dimensions consistent with the rendered image/PDF page.

### Agent boundaries and numeric claims
- The investigator runs only after deterministic checks have produced a finding.
- It is advisory: it may investigate, explain, and select one permitted action; it cannot edit validated facts, findings, severity, or risk.
- Enforce a maximum of five tool calls **in the orchestrator**, per finding. Tools must be typed, narrow, and read-only. Never expose arbitrary SQL, shell, filesystem, or unrestricted HTTP access to the agent.
- Validate its action against the fixed action enum and validate every numeric token in final user-facing text against a server-owned fact table.
- Allow one text-generation retry. If validation still fails, use a deterministic template. Never display or speak rejected text.
- Generate TTS only from the final checked line. Text and audio must match.

### Risk counter and client report
- The VAT-at-risk amount is computed by the API, not the browser.
- Proposed aggregation counts an invoice once if it has at least one open HIGH or MEDIUM finding; multiple findings must not double-count that invoice. P1 overrides require recomputation from remaining open findings and an audit event.
- Client reports and forward-ready supplier notes are drafts. WhatsApp targets the client contact; copying or opening an email draft is user-initiated. **Never automatically send or contact suppliers directly.**
- Supplier identity, TRN, invoice number, contact information, and message placeholders must come from verified data or explicit fixtures; never infer missing contact details.

### Trust, errors, and privacy
- `NEEDS_MANUAL_REVIEW` is a valid outcome, not a failure to hide.
- A technical processing failure should be explicit (`FAILED`) and retryable when appropriate.
- Findings are review flags, not tax advice. UI copy must not imply a final legal/tax determination.
- Never put provider credentials in frontend/public environment variables or commit secrets.
- Validate file content/type and size; never trust user-provided filenames as storage paths. Keep uploads outside the public web root.
- Avoid logging invoice images, full OCR content, TRNs, addresses, supplier messages, prompts, or secrets unless a controlled, redacted debugging process explicitly requires it.

## 5. Scope control

- **P0 is the core hackathon product**: batch setup, capture, extraction, overlays, four rules, investigator, number guard, risk counter, Saqr reactions, client reports with supplier notes, and test/evaluation set.
- **P1 only after the P0 loop is stable**: voice, live trace UI, live scan line, finding override.
- **P2 only if capacity remains**: Forger-vs-Saqr and CSV export.
- Do not add authentication, production multi-tenant administration, tax filing, automatic supplier sending, or a production-grade durable job queue as assumed requirements. The PRD explicitly excludes these from P0 unless the team adds them.
- Do not spend P0 time on P1/P2 polish while a real printed invoice cannot pass through the core pipeline end-to-end.

## 6. Implementation workflow

Before editing:
- Identify the actual app/package structure and current conventions.
- Trace the target behaviour from API route to service/domain logic to persistence and UI as applicable.
- Check existing tests and fixtures; extend them rather than creating duplicate test patterns.
- Check existing dependencies before adding another library or provider SDK.
- Confirm whether a source design statement is a requirement, a proposal, or an unresolved decision.

While editing:
- Keep deterministic business logic separate from route handlers, UI components, and LLM integration code.
- Keep provider integrations behind adapters/wrappers so tests can use mocks and run offline.
- Keep public API DTOs stable and do not expose raw provider responses or prompt internals.
- Avoid unrelated refactors and speculative features.
- If the implementation reveals a missing product/legal decision, stop short of guessing; document the blocker and use a safe explicit state/fallback.

After editing:
- Run the smallest relevant tests first, then the broader checks available in the repo.
- Report commands actually run and their result. Do not claim tests passed if they were not run.
- Update the focused docs if a confirmed decision or implemented contract changes.
- Summarize changed files, behaviour, tests, and unresolved decisions in the final response.

## 7. Important baseline targets

| Measure | Target |
|---|---:|
| Rule accuracy | At least 95% **per rule** on the labelled 30-invoice evaluation set |
| Correct agent action | At least 85% of evaluated findings |
| Unsupported numeric claims in agent/Saqr text | 0 |
| Photo-to-first-usable-reaction | At most 10 seconds for a representative invoice |
| Demo | End-to-end on a real phone from a public HTTPS URL |

Do not report only an overall average accuracy; report each rule independently and keep the fixture seed and ruleset version with each evaluation run.

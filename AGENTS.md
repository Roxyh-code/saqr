# Saqr — Agent Operating Guide

This file is the **entry point for every AI coding agent** working in this repository. It is intentionally a routing guide, not a copy of the whole technical specification.

## Mandatory collaboration preflight

Before starting or resuming any task, follow [27 — Collaboration protocol](docs/27-collaboration-protocol.md): fetch canonical upstream, check ancestry, run `python3 scripts/check_collaboration.py --planned <paths>` before edits and again before opening/updating a PR. Use a short-lived branch from canonical `ibrahimMohamed124/saqr:main`; never develop on a divergent fork main. Stop on stale baseline, conflicts or incomplete preflight. Review shared/other-owner paths and open-PR overlaps with the other owner; no automatic merge or force push. Connector-only agents must obtain equivalent current upstream/branch comparison and active PR changed-file evidence; disclose inability to simulate or run CI and keep the PR draft until validated. Do not claim a skipped check passed.

## Pull request scope and fork-first review

For Roxy's work, use fork-first development by default: open the module PR in `Roxyh-code/saqr` targeting its synchronized mirror main, validate and iterate there; do not open or update an upstream feature PR until the user explicitly approves handoff. Do not merge a feature into fork main; promote the same tested feature branch to an upstream PR when approved, recheck freshness and CI, then fast-forward fork main after upstream merge. Existing upstream PRs remain in their current review flow unless the user asks otherwise. Related tasks within one module may use separate commits in the same PR; independent modules can proceed in parallel. Check active PRs in both repositories for planned/changed-path overlap, disclose incomplete checks, and coordinate shared paths. Do not bundle unrelated changes or merge automatically. See 27 for dependent work and handoff details.

Before feature implementation, find the task in `docs/plans/PLAN.md`, read or create its concise task plan from `docs/plans/tasks/TEMPLATE.md` on the feature branch, and commit the plan before code. Update that plan with actual evidence and link it in the same PR. Read only the active task plan and routed references; never load all historical plans. See `docs/13-agentic-workflow.md` for status reconciliation and exceptions.

## Current product and engineering references

For product-flow or contract changes read the owning focused documents via `docs/README.md`; for backend schema, supplier identity, R2/R3/R4, PostgreSQL transaction/concurrency, upload limits and missing API fields read `docs/26-backend-execution-contract.md` and the linked I.01–I.06 task plan before implementation; `docs/10-dec-2-product-updates.md` is a historical delta pointer, not an overriding specification. For frontend engineering read `docs/11-frontend-engineering.md`; every product screen must also follow `docs/24-ui-layout-standards.md` and `docs/25-visual-language.md` (component and screen recipes, defect rules, layout audit) and record its visual quality gate; for design tokens read `docs/16-design-tokens.md`; for accessibility and RTL read `docs/17-accessibility-rtl.md`; for component previews read `docs/18-component-preview.md`; for frontend API DTOs and runtime decoding read `docs/19-frontend-api-contract.md`; for tests and Definition of Done read `docs/12-testing-strategy.md`; for query/mock implementation read `docs/20-query-state.md` and `docs/21-mock-api.md` as relevant; for test execution read `docs/22-frontend-test-setup.md` and `docs/23-e2e-testing.md`. Read `docs/plans/PLAN.md` for task IDs and scope, `docs/13-agentic-workflow.md` for the execution loop, and `docs/14-code-review.md` for independent review. Use these references selectively. If a referenced file is not yet merged, report the dependency instead of guessing.

## 1. Read selectively — do not load every document

1. Read this file first.
2. Inspect the repository and the relevant implementation files before making changes. The codebase may differ from the proposed layout in the design documents.
3. Read only the reference documents needed for the current task using the routing table below.
4. Read another document only when the implementation crosses that boundary or a referenced decision requires it.
5. Do not re-read the full `docs/` directory on every prompt. `docs/README.md` is the document map; the focused files are the maintained source of truth. Files under `docs/source/` are dated publication or provenance snapshots, not parallel maintained specifications.

| Task | Read these references |
|---|---|
| Understand the product, users, P0/P1/P2 scope, demo goals | `docs/00-product-context.md` |
| Change system boundaries, framework choices, integrations, or architecture | `docs/01-system-architecture.md` |
| Change capture, extraction lifecycle, background processing, status transitions, retries | `docs/02-invoice-processing.md` |
| Change pages, UI state, camera/upload UX, Saqr character, overlays, localization | `docs/03-frontend-and-experience.md` + `docs/24-ui-layout-standards.md` + `docs/25-visual-language.md` |
| Change design tokens, palette, spacing, typography, or semantic theme roles | `docs/16-design-tokens.md` + `docs/25-visual-language.md` |
| Change accessibility, RTL, mobile safe areas, or the component preview | `docs/17-accessibility-rtl.md` + `docs/18-component-preview.md` |
| Change frontend API DTOs, request transport, or runtime response decoding | `docs/19-frontend-api-contract.md` + `docs/06-data-model-and-api.md` |
| Change backend modules, extraction models, arithmetic, VAT rules, rule config, risk calculations | `docs/04-backend-and-vat-rules.md` |
| Change LLM prompts/tools, agent orchestration, action selection, numeric validation, client reports or supplier notes | `docs/05-agent-and-trust-guardrails.md` + `docs/06-data-model-and-api.md` |
| Change SQLAlchemy models, persistence, relationships, API routes, request/response contracts | `docs/06-data-model-and-api.md` |
| Change tests, evaluation fixtures, CI, file safety, secrets, deployment, environment configuration | `docs/07-quality-security-and-deployment.md` |
| Plan work, confirm ownership, determine scope, resolve open questions or delivery gates | `docs/08-delivery-and-open-decisions.md` |
| Change or investigate a framework/library/provider API, or need current official references | `docs/09-tech-stack-reference.md` plus the task-specific design doc |
| Unsure which document applies | `docs/README.md` |

**Cross-cutting work:** read the primary document for the task plus only the directly connected reference(s). Examples: a new finding field may require `04-backend-and-vat-rules.md` and `06-data-model-and-api.md`; an end-to-end invoice change may require `02-invoice-processing.md`, `04-backend-and-vat-rules.md`, and `06-data-model-and-api.md`.

## 1.1 Visual asset policy
- Product previews use final product copy, realistic synthetic data or neutral placeholders in the intended component layout; do not render temporary development or mock-mode banners. Follow the production-like preview copy rule in `docs/24-ui-layout-standards.md`. Preserve real error/recovery states and synthetic-output safety boundaries.

The focused Markdown files are the maintained design references. The two current diagrams are optional aids, not independent specifications.

- Do not open or analyze diagrams at the start of a task when the relevant Markdown contract is sufficient.
- Open `docs/assets/architecture.png` only when component connections, direction, or grouping need visual confirmation.
- Open `docs/assets/client-report-flow.png` only when the client hand-off or supplier-note grouping needs visual confirmation.
- Do not infer requirements from a diagram that are not supported by the focused Markdown documents. When a visual detail is ambiguous, preserve the written contract and call out the uncertainty.

| Asset | Text-first reference | Open the image only when… |
|---|---|---|
| `docs/assets/architecture.png` | `docs/01-system-architecture.md` | current logical topology, arrows, grouping, or a connection needs confirmation |
| `docs/assets/client-report-flow.png` | `docs/02-invoice-processing.md` and `docs/05-agent-and-trust-guardrails.md` | client hand-off, report composition, or supplier-note flow needs visual confirmation |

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
3. Approved, confirmed product decisions and requirements in the owning focused documents.
4. Proposed technical implementation guidance in the relevant focused documents. A proposal is not automatically a product approval.
5. Explicitly listed open decisions; do not resolve them silently.
6. Your own inference — never silently promote an inference to a fact or a legal requirement.

The docs describe the intended design baseline; they do not prove that a feature already exists. Inspect actual files, routes, models, migrations, tests, dependency manifests, and deployment configuration before claiming implementation details.

When code and docs disagree, do not make a broad corrective change silently. Explain the discrepancy, identify which behaviour is implemented and which behaviour is specified, and make the smallest change consistent with the user's request. Update the relevant docs when the team explicitly changes an accepted decision.

The focused documents in `docs/` are the maintained product and engineering reference. They incorporate the supplied product brief and approved product decisions. Product behaviour, proposed implementation guidance, and unresolved choices are labelled distinctly. Dated files under `docs/source/` preserve publication or decision-record provenance; they are not maintained in parallel and do not override the focused documents or current implementation. Update the owning focused documents when a decision changes.

## 4. Non-negotiable product and engineering boundaries

These constraints apply to every implementation task unless the user explicitly approves a product change:

### Deterministic VAT decisions
- The four VAT checks are deterministic, independently testable backend rules.
- An LLM must **not** decide whether a VAT rule passed, create a finding, change a finding's severity, or calculate the authoritative risk amount.
- Rule outcomes, evidence, severity, source reference, ruleset version, and computed facts must remain inspectable.
- Exact UAE legal interpretations are **not finalized** in the current design documentation. Never invent missing legal fields, exceptions, effective dates, evidence requirements, or severity mappings. See `docs/04-backend-and-vat-rules.md` and `docs/08-delivery-and-open-decisions.md` before touching rule semantics.

### Extraction and money integrity
- Treat model extraction as untrusted input. Validate it against typed schemas before using it.
- Unknown or unreadable values remain `null`; do not guess a TRN, invoice date, amount, or supplier identifier.
- Normalize Arabic-Indic and Eastern Arabic-Indic digits in backend code while preserving original display text.
- Store, calculate, aggregate, and transmit money as integer fils. Do not use floating-point values for monetary calculations or persistence.
- Recompute arithmetic independently. Distinguish unreliable extraction from faithfully extracted incorrect source arithmetic; retry uncertain extraction at most once within budget, then manual review if still unreliable. Reliably extracted arithmetic defects must reach R2 under the agreed evidence policy in `docs/04-backend-and-vat-rules.md`. Do not silently rewrite source values or invent legal tolerance.

### OCR overlays
- A finding may exist even when its field cannot be located visually.
- Draw a box only when OCR word positions can be matched confidently and unambiguously to the extracted field.
- Ambiguous, partial, multiple, or low-confidence matches mean **no box**. A missing box is preferable to a wrong annotation.
- Store/display overlay coordinates in normalized page space and keep page dimensions consistent with the rendered image/PDF page.

### Agent boundaries and numeric claims
- The investigator runs only after deterministic checks have produced a finding.
- For investigator implementation or review, check task B.01 (On-demand Context Retrieval) in `docs/plans/PLAN.md` and the corresponding section in `docs/05-agent-and-trust-guardrails.md`. Keep full application state separate from the finding-scoped model context; retrieve only relevant evidence through bounded tools and verify actual model inputs with tests.
- Check B.02 (Unified Investigator State) in the same plan and guardrails when implementing or reviewing the run loop, persistence, or trace. Keep execution status and ordered run events consistent; enforce the tool-call budget across interruptions and use filtered projections for model context and UI. Do not impose full event sourcing on the domain.
- It is advisory: it may investigate, explain, and select one permitted action; it cannot edit validated facts, findings, severity, or risk.
- Check B.03 evidence/semantic validation and B.04 shared execution budget in `docs/05-agent-and-trust-guardrails.md`; use typed action/template/role-bound fact references and deterministic rendering, explicit routing and safe fallback. No framework migration required.
- Check B.05 in `docs/02-invoice-processing.md` for upload/report/retry work; distinguish transport retries from R4 business duplicates and preserve atomic cap and state consistency.
- Check 9.05/9.08 in `docs/07-quality-security-and-deployment.md` for correlated sanitized telemetry and repeatable synthetic evaluation. Do not claim unmeasured improvements.
- Enforce a maximum of five tool calls **in the orchestrator**, per finding. Tools must be typed, narrow, and read-only. Never expose arbitrary SQL, shell, filesystem, or unrestricted HTTP access to the agent.
- Validate its action against the fixed action enum and validate every numeric token in final user-facing text against a server-owned fact table.
- Allow at most one corrective text-generation retry within B.04 shared budget. Otherwise use the approved deterministic fallback; never display or speak rejected text.
- Generate TTS only from the final checked line. Text and audio must match.

### Risk counter and client report / supplier-note actions
- The VAT-at-risk amount is computed by the API, not the browser.
- Proposed aggregation counts an invoice once if it has at least one open HIGH or MEDIUM finding; multiple findings must not double-count that invoice. P1 overrides require recomputation from remaining open findings and an audit event.
- A `ClientReport` is addressed to the selected client's finance contact. `ClientReport` is one per batch and language; `SupplierNote` is one per supplier that needs reissue/supporting-document action.
- WhatsApp (`wa.me`) and `mailto:` must target `Client.contact_whatsapp` and `Client.contact_email`, never a supplier. WhatsApp uses the verified `ClientReport.body` exactly once; server-side body composition remains open. Opening/copying is user-initiated. **Do not automatically send** reports or notes.
- The client—not Saqr—decides whether to forward a `SupplierNote` to a supplier. Possible duplicates are mentioned as excluded in the client summary but receive no supplier note; bookkeeper-judgment and `NEEDS_MANUAL_REVIEW` items are excluded from the report.
- Client contact fields, supplier identity, TRN, invoice number, and report placeholders must come from verified data or explicit user-entered fixtures; never infer missing contact details.

### Trust, errors, and privacy
- `NEEDS_MANUAL_REVIEW` is a valid outcome, not a failure to hide.
- A technical processing failure should be explicit (`FAILED`) and retryable when appropriate.
- Findings are review flags, not tax advice. UI copy must not imply a final legal/tax determination.
- Never put provider credentials in frontend/public environment variables or commit secrets.
- Validate file content/type and size; never trust user-provided filenames as storage paths. Keep uploads outside the public web root.
- Avoid logging invoice images, full OCR content, TRNs, addresses, client contact details, complete client reports, supplier notes, prompts, or secrets unless a controlled, redacted debugging process explicitly requires it.

## 5. Scope control

- **P0 is the core hackathon product**: client setup/selection, capture, extraction, overlays, four rules, investigator, number guard, risk counter, Saqr reactions, bilingual client reports with forward-ready supplier notes, and test/evaluation set.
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

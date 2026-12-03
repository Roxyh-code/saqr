# Saqr — Master Development Plan v0.6

Updated 2026-12-02. Frontend workstream; backend ownership and contracts require team confirmation. Deadline: Dec 7. One independently reviewable logical change per PR; related small tasks may be grouped. Settings-only tasks are exceptions. Baseline PR references refer to [Roxyh-code/saqr](https://github.com/Roxyh-code/saqr); other repositories have independent PR numbering. The status snapshot below describes that fork through merged PR #37, not unmerged work or the upstream repository. Recheck actual PR/CI state before implementation. P0 = core/required, P1 = after core, P2 = optional. Never mark implementation complete from a design PR alone.

## Phase 0 — Engineering Foundation
| ID | Task | Priority | Baseline status |
|---|---|---|---|
| 0.01 | Repository Configuration | P0 | merged #5 |
| 0.02 | CI Workflow fix | P0 | merged #6; current baseline CI passed |
| 0.03 | Dec 2 Design Updates | P0 | merged #8 |
| 0.04 | AI-native Development Guidelines | P0 | merged #2 |
| 0.05 | Frontend Architecture | P0 | merged #3; design only |
| 0.06 | API Contract | P0 | merged #7; team agreement pending |
| 0.07 | Testing Strategy & Definition of Done | P0 | merged #4; design only |
| 0.08 | Persistent Execution Plan | P0 | merged #9 |
| 0.09 | Agentic Build & Validation Loop | P0 | merged #10; documented manual workflow, not autonomous runtime |
| 0.10 | GitHub Issue Templates | P0 | merged #11 |
| 0.11 | Frontend Unit Testing Setup | P0 | merged #29/#33; verified baseline CI |
| 0.12 | Independent AI Code Review Workflow | P0 | merged #12; manual independent review protocol only |
| 0.13 | PR Template & Quality Gates | P0 | merged #13 |
| 0.14 | Agent Context Routing & Documentation Index | P0 | merged #15 |
| 0.15 | Architecture Decision Records | P1 | merged #14/#34; first ADR recorded |
| 0.16 | E2E Testing Setup | P1 | merged #32; browser execution unverified |
| 0.17 | Deployment & Monitoring Runbook | P1 | merged #16; runbook only |
| 0.18 | Branch Protection & Merge Policy | P0 | settings; owner approval |
| 0.19 | Camera feasibility research / acceptance | P0 | research complete; standalone PoC superseded by 4.08 and 9.03 |

## Cross-workstream backend acceptance

- [ ] B.01 — On-demand Context Retrieval (P0, Investigator implementation/review). Build a finding-scoped context from verified facts; retrieve additional evidence only through bounded read-only tools; enforce scope, response/token budgets and the existing five-call limit. Review prompt inputs and tool results with synthetic tests before integration (9.01). Backend owner to confirm implementation details; see [agent guardrails](../05-agent-and-trust-guardrails.md#on-demand-context-retrieval).

- [ ] B.02 — Unify Investigator Execution State and Business State (P0, scoped state/trace consistency; coordinate with backend owner). Use a single authoritative ordered run-event record to derive progress and tool-call usage where practical; persist consistent checkpoints and terminal outcomes; test interruption, duplicate events and recovery/fallback. Full event sourcing, arbitrary replay/forking and durable job orchestration are not required for the hackathon. Review with B.01, B.03–B.05, 6.06, 9.01 and 9.05; retain sanitized trace and consistent terminal outcomes; see [agent guardrails](../05-agent-and-trust-guardrails.md#unified-investigator-state).

- [ ] B.03 — Evidence Grounding & Semantic Validation (P0). Require typed action/template/role-bound evidence references; verify provenance, scope, semantic roles and action eligibility before deterministic localized rendering and number guard. Test swapped real values, wrong fact roles, unsupported conclusions and fallback. See [guardrails](../05-agent-and-trust-guardrails.md#evidence-grounding-and-semantic-validation).
- [ ] B.04 — Unified Execution Budget & Retry Policy (P0). Bound model calls, input/output tokens, elapsed time, retries and batch concurrency under shared accounting; retain five admitted tool calls per finding. Track usage/cost when available, establish numeric limits after representative measurements; test exhaustion, nested retries and cancellation. See [guardrails](../05-agent-and-trust-guardrails.md#execution-budget-and-control-flow).
- [ ] B.05 — Idempotency & Pipeline Recovery (P0, demo scope). Coordinate mutation identity, atomic batch cap, safe retry, stale-work recovery/failure and report uniqueness with backend owner. Distinguish transport retries from business duplicate invoices. No durable engine required. See [pipeline](../02-invoice-processing.md#idempotency-and-pipeline-recovery).
- Existing extraction/R2 open decision: resolve extraction fidelity versus business arithmetic validity with backend owner before rule integration; add fixtures proving reliably extracted incorrect arithmetic reaches R2, while unreliable readings remain manual review. No new legal rules or tolerance assumed.

## Subsequent phases

Testing sprint baseline: PRs #29–33 merged; see [22](../22-frontend-test-setup.md) for dated CI evidence and [23](../23-e2e-testing.md) for unverified browser execution. B.01/B.02 design records merged #36/#37; B.03–B.05 and all backend implementation checks remain open.

### Phase 1 — Design System

Foundation merged in #17–25; component tests #30. Checked means implementation merged in the planning fork, not full physical-device or accessibility certification.
- [x] 1.01 Design Tokens (P0)
- [x] 1.02 Mobile-first App Shell & Layout (P0)
- [x] 1.03 Button & Interactive Controls (P0)
- [x] 1.04 Card & Surface Components (P0)
- [x] 1.05 Risk Badge & Status Components (P0)
- [x] 1.06 Progress & Loading Components (P0)
- [x] 1.07 Component Preview Page (P1)
- [x] 1.08 Accessibility & RTL Foundation (P0)
- [x] 1.09 Mobile Viewport & Safe Area Support (P0)

### Phase 2 — Frontend API Foundation

Foundation merged in #26–28; tests #31 and lockfile repair #33. Checked means provisional implementation merged; live backend reconciliation is still pending.
- [x] 2.01 Typed DTOs & Runtime Validation (P0)
- [x] 2.02 API Client & Error Handling (P0)
- [x] 2.03 TanStack Query Provider (P0)
- [x] 2.04 Mock API Infrastructure (P0)
- [x] 2.05 Synthetic Demo Fixtures (P0)
- [x] 2.06 Invoice Lifecycle & Polling Logic (P0)
- [x] 2.07 Money Formatting & Locale Utilities (P0)

### Phase 3 — Welcome & Client Setup
- [ ] 3.01 Welcome Screen (P0)
- [ ] 3.02 Choose Client Screen (P0)
- [ ] 3.03 Recent Clients & Client Creation (P0)
- [ ] 3.04 Demo Batch Entry Flow (P0)

### Phase 4 — Invoice Scanner
- [ ] 4.01 Live Camera Viewfinder (P0)
- [ ] 4.02 Camera Permission Handling (P0)
- [ ] 4.03 Native Camera Fallback (P0)
- [ ] 4.04 Photo & PDF Upload (P0)
- [ ] 4.05 Image Resize & Orientation Handling (P0)
- [ ] 4.06 Upload Queue & 20-invoice Limit (P0)
- [ ] 4.07 Animated Scan Frame (P1)
- [ ] 4.08 iOS / Android Camera Compatibility (P0)

### Phase 5 — Batch Processing
- [ ] 5.01 Batch Progress Screen (P0)
- [ ] 5.02 VAT-at-risk Counter (P0)
- [ ] 5.03 Invoice Processing Status List (P0)
- [ ] 5.04 Failed Upload & Processing Retry (P0)
- [ ] 5.05 Batch Results & Risk Filters (P0)

### Phase 6 — Invoice Review
- [ ] 6.01 Invoice Detail Screen (P0)
- [ ] 6.02 Invoice Image & PDF Viewer (P0)
- [ ] 6.03 OCR Field Overlay (P0)
- [ ] 6.04 Findings & Rule Evidence (P0)
- [ ] 6.05 Manual Review Screen (P0)
- [ ] 6.06 Agent Trace Visualization (P1)
- [ ] 6.07 Finding Override (P1)

### Phase 7 — Saqr Character
- [ ] 7.01 Character Artwork & Asset Preparation (P0)
- [ ] 7.02 Reusable Saqr Component (P0)
- [ ] 7.03 Four Base Moods & Transitions (P0)
- [ ] 7.04 Wave, Blink & Celebrate Animations (P0)
- [ ] 7.05 Verified Explanation & Speech Bubble (P0)
- [ ] 7.06 ElevenLabs Voice Integration (P1)
- [ ] 7.07 Talking Animation & Audio Sync (P1)

### Phase 8 — Client Report
- [ ] 8.01 Client Report Screen (P0)
- [ ] 8.02 Client Contact Selection (P0)
- [ ] 8.03 Supplier Note Components (P0)
- [ ] 8.04 Message Preview (P0)
- [ ] 8.05 English & Arabic Message Support (P0)
- [ ] 8.06 WhatsApp Integration (P0)
- [ ] 8.07 Copy & Email Fallback (P0)
- [ ] 8.08 CSV Export (P2)

### Phase 9 — Integration, QA & Deployment
- [ ] 9.01 Real API Integration (P0)
- [ ] 9.02 End-to-end Workflow Testing (P0)
- [ ] 9.03 Physical Mobile Device Testing (P0)
- [ ] 9.04 Accessibility & Responsive QA (P0)
- [ ] 9.05 Performance, Pipeline Observability & Error Handling (P0; correlate stages, usage, versions, retries/fallback and latency)
- [ ] 9.06 Frontend Deployment (P0)
- [ ] 9.07 Production Smoke Test (P0)
- [ ] 9.08 Evaluation Harness & Regression Evaluation (P0; reusable synthetic golden dataset, deterministic scoring, failure/usage metrics; integrate report into demo)
- [ ] 9.09 README & Product Screenshots (P0)
- [ ] 9.10 Demo Video & Submission (P0)
- [ ] 9.11 Forger vs Saqr Experience (P2)
- [ ] 9.12 PWA Manifest & App Icon (P1)
- [ ] 9.13 PWA Standalone Experience Testing (P1)

## Critical path and acceptance
- Camera feasibility is established by browser documentation; no separate PoC route. Start Phase 3 next. Implement camera in Phase 4 and retain real HTTPS iPhone Safari and Android Chrome acceptance (4.08/9.03): permissions, rear camera preference, inline preview, readable repeated captures, denied permission/file fallback, and track release. Do not claim device compatibility until tested. See ADR 0001.
- Implement P0 vertical flow with typed mocks, then integrate verified backend contracts. P1/P2 must not block demo. Public demo uses synthetic invoices only until privacy/access controls are agreed.
- Before each task, confirm actual main, scope, dependencies and acceptance tests; record PR and validation evidence; owner approves merge.

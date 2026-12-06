## Summary

<!-- What changed, and why? -->

## Task and acceptance

Task ID / issue:

Task plan link (`docs/plans/tasks/...`) or reason for lightweight PR-body plan:

Scope and non-goals:

- [ ] One independently reviewable logical change; related small tasks may be grouped.
- [ ] Acceptance criteria are listed below with evidence.
- [ ] Task plan was recorded before functional edits and updated with actual progress, or an explicit docs/settings-only exception is stated.
- [ ] Master index task link/status is accurate for the observed state; no premature completion.

<!-- List observable acceptance criteria and outcomes. -->

## Change type

- [ ] Feature
- [ ] Bug fix
- [ ] Refactor
- [ ] Documentation
- [ ] CI / tooling

## Collaboration preflight

Review stage: <!-- Choose: fork validation / approved upstream handoff -->

Canonical upstream SHA / feature head SHA:

Fork PR / dependency links (if applicable):

- [ ] Latest upstream main fetched and included; merge simulation passed.
- [ ] Planned/changed file ownership and active fork + upstream PR overlaps checked; shared changes coordinated.
- [ ] For upstream handoff: user approval, linked fork validation evidence, current-head guard/CI; fork main remains mirror.
- [ ] Task-specific status updated without unrelated master-index edits.
- [ ] Guard and product CI checked at current head; any missing evidence disclosed; human merge only.

## Product and architecture checks

- [ ] The change follows the relevant `docs/` requirements and current repository structure (`api/` and `web/` at the root).
- [ ] VAT outcomes, severities, evidence, arithmetic, and VAT-at-risk remain deterministic backend responsibilities.
- [ ] AI/LLM output is treated as untrusted and cannot modify validated facts or rule outcomes; relevant B.01–B.05 and 9.05/9.08 acceptance is checked for harness changes.
- [ ] No provider credentials, `.env` files, real invoices, or customer data are included.
- [ ] API contracts and focused documentation are updated when necessary.
- [ ] No unrelated files or generated build artifacts are included.

## Validation

### API (`api/`)

- [ ] `uv run ruff check .`
- [ ] `uv run mypy app`
- [ ] `uv run pytest`
- [ ] Not applicable (explain below)

### Web (`web/`)

- [ ] `npm test`
- [ ] `npm run lint`
- [ ] `npm run build`
- [ ] `npx tsc --noEmit` (run after the build so generated Next.js types exist)
- [ ] Not applicable (explain below)

## Tests and evidence

<!-- List commands actually run and summarize their results. Add screenshots only when useful. -->

## Review and release gate

- [ ] Relevant tests added or updated; explain when not applicable.
- [ ] For UI changes, design alignment and component reuse reviewed; attach actual screenshot evidence when available, disclose deviations/gaps.
- [ ] CI status checked at the current head SHA.
- [ ] Independent review completed (or gap disclosed).

Reviewed SHA / reviewer / unresolved findings:

Human owner approves merge; do not merge automatically.

## Open decisions / risks

<!-- Call out unresolved product, legal, privacy, security, or deployment decisions. -->

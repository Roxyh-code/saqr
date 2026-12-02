## Summary

<!-- What changed, and why? -->

## Change type

- [ ] Feature
- [ ] Bug fix
- [ ] Refactor
- [ ] Documentation
- [ ] CI / tooling

## Product and architecture checks

- [ ] The change follows the relevant `docs/` requirements and current repository structure (`api/` and `web/` at the root).
- [ ] VAT outcomes, severities, evidence, arithmetic, and VAT-at-risk remain deterministic backend responsibilities.
- [ ] AI/LLM output is treated as untrusted and cannot modify validated facts or rule outcomes.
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

- [ ] `npm run lint`
- [ ] `npm run build`
- [ ] `npx tsc --noEmit` (run after the build so generated Next.js types exist)
- [ ] Not applicable (explain below)

## Tests and evidence

<!-- List commands actually run and summarize their results. Add screenshots only when useful. -->

## Open decisions / risks

<!-- Call out unresolved product, legal, privacy, security, or deployment decisions. -->

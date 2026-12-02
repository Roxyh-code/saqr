# Agentic build and validation loop

One logical change, one branch, one PR. Group related small tasks only when independently reviewable. Human owns scope, architecture/legal decisions and merge. Agent owns bounded implementation and evidence.

1. Read task ID, acceptance criteria, actual main and relevant routed docs. Identify open decisions, dependency versions and smallest scope. Do not guess legal rules.
2. Produce a brief plan and define failure/success cases before edits. For deterministic behavior write a failing test first where feasible and verify the expected failure. Do not weaken existing tests to pass.
3. Implement minimum change; keep secrets/real invoices out. Run targeted checks then applicable full checks from web/ or api/. Record commands and actual outputs.
4. On failure diagnose first, fix within scope and rerun; after three unsuccessful repair attempts or an external blocker, report evidence and stop expanding scope. Do not suppress checks or bypass CI.
5. Inspect full diff, check acceptance, unintended edits, accessibility, security, and regression coverage. Obtain independent review where available; don't label self-review independent.
6. Open scoped PR with evidence, unresolved issues and dependencies; draft if unverified. Human approves merge. Update persistent task status from actual PR state.

Never pretend to have run unavailable tools or tested a physical device. If execution is unavailable use CI evidence and disclose local validation gaps. Keep mock/live modes explicit. Include relevant tests with feature implementation; separate review perspectives when practical.

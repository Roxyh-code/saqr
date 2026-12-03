# Agentic build and validation loop

One logical change, one branch, one PR. Group related small tasks only when independently reviewable. Human owns scope, architecture/legal decisions and merge. Agent owns bounded implementation and evidence.

1. Read task ID, acceptance criteria, actual main and relevant routed docs. Identify open decisions, dependency versions and smallest scope. Do not guess legal rules.
2. Create or refresh the active task plan on the feature branch using `plans/tasks/TEMPLATE.md`; commit the plan before functional edits. Define failure/success cases. For deterministic behavior write a failing test first where feasible and verify the expected failure. Do not weaken existing tests to pass.
3. Implement minimum change; keep secrets/real invoices out. Run targeted checks then applicable full checks from web/ or api/. Record commands and actual outputs.
4. On failure diagnose first, fix within scope and rerun; after three unsuccessful repair attempts or an external blocker, report evidence and stop expanding scope. Do not suppress checks or bypass CI.
5. Inspect full diff, check acceptance, unintended edits, accessibility, security, and regression coverage. Obtain independent review where available; don't label self-review independent.
6. Open a scoped PR containing the task plan, code, tests and necessary docs; link task IDs and plan, record evidence, unresolved issues and dependencies; draft if required validation is unavailable. Human approves merge. Reconcile task status against actual GitHub PR state.

Never pretend to have run unavailable tools or tested a physical device. If execution is unavailable use CI evidence and disclose local validation gaps. Keep mock/live modes explicit. Include relevant tests with feature implementation; separate review perspectives when practical.

## Persistent task planning and recovery

- `plans/PLAN.md` owns the master task IDs, priorities, ownership, tracking status and task-plan/PR links; do not maintain a competing backlog. `plans/tasks/` owns implementation scope, steps, acceptance and evidence. The PR owns the actual diff, checks and review discussion. Link rather than duplicate long text.
- Use one task plan per independently reviewable work package (group related IDs where useful). Name it `<task-id>-<slug>.md`; a grouped plan lists all covered IDs. Use `TEMPLATE.md`, shortened for simple changes. No separate planning PR is needed for each feature. The bootstrap of this convention and the first plan are an explicit exception. Trivial docs/settings-only changes may use a short PR-body plan; record the reason and relevant task IDs.
- Before work: read actual main, task plan, applicable AGENTS instructions and routed sources; identify dependencies and unresolved decisions. Record scope, non-goals, planned files, reuse, acceptance and tests. Do not treat a proposed route, fixture or asset as implemented. If an open decision blocks progress, record it rather than inventing a requirement.
- During work: update the task checklist and evidence when a meaningful milestone changes; keep the plan in the same branch as code. On interruption, resume from the exact branch/PR head, last verified checkpoint and remaining items. Never infer completion from a checked planning item.
- Master tracking statuses: Pending, Planning, In Progress, Validating, In Review, Merged, Blocked. An open PR is In Review (draft may still be In Progress/Validating); only observed merged implementation is Merged. A plan-only merge does not complete a feature. Record remaining device/integration checks separately. GitHub is authoritative for merge/check evidence.
- Maintain links/status on the working branch; avoid conflicting edits to unrelated task rows. A PR cannot reliably record its own future merge state: reconcile main in the next scoped PR or an approved small tracking update after observing the merge. Link the PR from the master index once its number exists; historical checklist entries remain historical. Never push directly to main or auto-merge just to update status.
- For UI work, compare the rendered screen against the approved prototype when available and the maintained frontend/token contracts; attach actual screenshots when useful. Record any deviation and its rationale; missing assets, unavailable browser execution or independent review must be disclosed, not marked passed.

# 27 — Collaboration protocol and guard

## Canonical baseline
`ibrahimMohamed124/saqr:main` is the shared source of truth. A fork's main is a synchronized mirror, not an independent integration branch. Start independent work from the latest canonical main; for Roxy use one short-lived module branch and a fork-local validation PR first. Never use fork main as a rolling cross-repository PR. No direct feature commits to main, force pushes, automatic merge, or blind ours/theirs resolution.

Before work (from the repository root with a clean working tree):
```bash
git remote -v
# If upstream is absent, add it once:
git remote add upstream https://github.com/ibrahimMohamed124/saqr.git
git fetch upstream
git switch main
git merge --ff-only upstream/main
# On a fork only: git push origin main (fast-forward mirror sync only)
git switch -c feat/<task>
python3 scripts/check_collaboration.py --planned path/to/first/file path/to/second/file
```
If fast-forward fails, stop and create an integration plan; do not reset or force push. For existing feature branches merge the latest upstream after reviewing changes, resolve deliberately, rerun checks. The checker fetches current canonical main into FETCH_HEAD, checks ancestry and simulates a merge; it never changes the worktree, index or branch tips. Requires Git >=2.38 and Python >=3.10. Offline overrides `--base` and `--skip-overlap` do not establish live freshness or overlap evidence. Public API access may rate-limit; use a read-only GITHUB_TOKEN if needed, never commit credentials. Incomplete check is not a pass.

## Fork-first development and handoff (Roxy)

1. Fast-forward fork main to canonical upstream; branch from it. Never commit or merge feature work directly into either main.
2. Open a draft PR in `Roxyh-code/saqr` against its synchronized main. Keep related tasks as separate commits in the same module PR; CI, code review, preview and device validation happen here. Do not treat an open fork PR as an upstream submission or merge it into the mirror.
3. Independent modules may proceed concurrently without waiting for teammate review. For dependent tasks prefer extending the same module branch; if separate branches are needed, use an explicit fork-only stacked PR against its parent branch, record the dependency, and validate the aggregate against canonical main. Do not promote the dependent PR until the parent is merged upstream and its base is reconciled. Existing upstream guard workflow triggers on main-target PRs only; stacked branches need explicit aggregate preflight and equivalent CI before promotion.
4. Before each change, review open PRs in both repositories, compare planned and changed paths, communicate overlaps/shared API work directly. The existing checker queries canonical upstream only; fork-only PR overlap is a supplementary manual/connector check. Unpublished teammate work remains unknowable. Do not claim full overlap coverage if either check is unavailable.
5. When the user approves module handoff, refresh canonical main, update the feature branch without force-push, rerun guard and full CI at current head, inspect full diff and pending contract/device risks; open an upstream PR from the same branch. Link fork PR/evidence. Do not transfer an unready module or auto-merge; keep fork PR available as review evidence. If upstream moves, revalidate. After human-approved upstream merge, fast-forward fork main; close/verify the local PR as appropriate.
6. Existing upstream PRs continue normally unless user requests withdrawal; closing an upstream PR must preserve its branch/commits and record the local replacement. Local validation is not proof of live integration or physical device compatibility.

## Coordination
Read relevant task plan, upstream open PRs and planned paths before editing. Ownership.json is advisory (first matching pattern wins). Shared or other-owner files require coordination before edits. File overlap warnings are not proof of a textual conflict. Checker observes upstream open PRs and current/planned paths, not unpublished work or fork-only PRs. Communicate planned work to the teammate early when dependencies or shared files require it; fork-first modules do not need an upstream draft until approved handoff. Coordinate dependencies before implementing new contracts.

Avoid unnecessary shared edits: task status/evidence stays in its own task plan; edit relevant rows in PLAN.md only when necessary. API shape/status/units, canonical page identity and guardrails require both owners to review. Do not duplicate contracts. Distributed status files (0.25) and API contract drift tests (0.26) are follow-ups.

## Merge gate
Run preflight before changes, before opening/updating a PR, and before merge. The Collaboration Guard checks actual PR head against freshly fetched canonical main, simulates merge, tests checker, reports ownership/overlap. Stale base or conflict fails; ownership and overlap are advisory. Existing CI still validates product code. Base advance may not trigger PR workflow itself: upstream maintainer should require up-to-date branches, required CI/Collaboration Guard checks and review/conversation resolution in branch protection. No bypass or force push. No CODEOWNERS enforcement until collaborator permissions verified. Review workflow changes; pull_request with read-only token, not pull_request_target. The checker cannot guarantee absence of semantic conflicts or later edits. Human approves merge; prefer merge commits to preserve shared history; fast-forward mirrors after merge.

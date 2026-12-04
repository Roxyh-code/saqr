# 27 — Collaboration protocol and guard

## Canonical baseline
`ibrahimMohamed124/saqr:main` is the shared source of truth. A fork's main is a synchronized mirror, not an independent integration branch. Start every task from the latest canonical main; use one short-lived feature branch and an upstream PR. Never use fork main as a rolling cross-repository PR. No direct feature commits to main, force pushes, automatic merge, or blind ours/theirs resolution.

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

## Coordination
Read relevant task plan, upstream open PRs and planned paths before editing. Ownership.json is advisory (first matching pattern wins). Shared or other-owner files require coordination before edits. File overlap warnings are not proof of a textual conflict. Checker observes upstream open PRs and current/planned paths, not unpublished work or fork-only PRs. Communicate planned work in upstream drafts early. Coordinate dependencies before implementing new contracts.

Avoid unnecessary shared edits: task status/evidence stays in its own task plan; edit relevant rows in PLAN.md only when necessary. API shape/status/units, canonical page identity and guardrails require both owners to review. Do not duplicate contracts. Distributed status files (0.25) and API contract drift tests (0.26) are follow-ups.

## Merge gate
Run preflight before changes, before opening/updating a PR, and before merge. The Collaboration Guard checks actual PR head against freshly fetched canonical main, simulates merge, tests checker, reports ownership/overlap. Stale base or conflict fails; ownership and overlap are advisory. Existing CI still validates product code. Base advance may not trigger PR workflow itself: upstream maintainer should require up-to-date branches, required CI/Collaboration Guard checks and review/conversation resolution in branch protection. No bypass or force push. No CODEOWNERS enforcement until collaborator permissions verified. Review workflow changes; pull_request with read-only token, not pull_request_target. The checker cannot guarantee absence of semantic conflicts or later edits. Human approves merge; prefer merge commits to preserve shared history; fast-forward mirrors after merge.

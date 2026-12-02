# Independent review protocol

The developer agent implements; a separate reviewer session or teammate reviews the exact PR diff against the base commit, task acceptance criteria and relevant docs. Human owner decides merge. A self-review is useful but is not independent review.

Review checklist: scope and dependency boundaries; correctness and regressions; tests (including failure cases and false positives); security/privacy; deterministic tax and numeric ownership; accessibility/mobile/RTL; compatibility and documentation. Report findings with severity, file/line, evidence, impact and suggested remedy. Block confirmed correctness/security defects and missing required validation. Distinguish confirmed defects from hypotheses and nonblocking suggestions.

Developer fixes within the same scope, reruns checks and requests re-review of the new head. Record reviewed SHA, reviewer identity or session, unresolved findings and actual CI results. If no independent reviewer is available, disclose that gap and request human review; never fabricate approval.

This is a manual workflow baseline, not an installed automated reviewer integration. Do not grant a reviewer write/merge rights or provide credentials merely to automate review.

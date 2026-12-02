# Contributing to Saqr

- Keep `main` stable; do not push feature work directly to it.
- Create a focused branch for each task: `feat/...`, `fix/...`, or `chore/...`.
- Open a pull request and request review from the other teammate.
- Never commit `.env` files, API keys, real invoices, or customer data.
- Keep VAT checks deterministic. Do not move legal decisions into LLM prompts.
- Update the relevant file under `docs/` when an accepted architecture or product decision changes.
- Read the root `AGENTS.md` before using an AI coding agent. It routes the agent to task-specific docs.

- One logical change per branch and PR; related small tasks may be grouped; document scope, acceptance criteria, validation and gaps. Do not merge without approval.

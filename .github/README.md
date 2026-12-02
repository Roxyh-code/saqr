# GitHub automation

This folder contains the repository's GitHub workflows and automation settings.

## Workflows

| Workflow | Runs when | Purpose |
|---|---|---|
| `workflows/ci.yml` | Pull requests to `main`, pushes to `main`, or manual dispatch | Runs the API and web checks from their actual project roots. |
| `workflows/dependency-review.yml` | Pull requests to `main` | Blocks newly introduced dependencies with High or Critical advisories. |
| `workflows/codeql.yml` | Pushes to `main`, weekly schedule, or manual dispatch | Scans Python and JavaScript/TypeScript with CodeQL's extended security queries. |

The CI workflow is the required engineering baseline: locked dependency installation, Ruff, mypy, pytest, ESLint, Next.js production build, and TypeScript checking. It deliberately uses `api/` and `web/` as top-level project directories.

## Runtime and command assumptions

- Python is read from `api/.python-version` (currently 3.12).
- Node.js is read from the root `.nvmrc` (currently 26).
- Python dependencies are installed from `api/uv.lock` using `uv sync --locked --group dev`.
- JavaScript dependencies are installed from `web/package-lock.json` using `npm ci`.
- The API CI environment uses the mock LLM provider and disables TTS. No production credentials or real invoice files are needed for the current tests.
- The frontend build runs before `tsc` because the checked-in `web/next-env.d.ts` imports generated files from `web/.next/types/`.

## Security and repository visibility

CodeQL and Dependency Review run automatically on public repositories. Their jobs are skipped for private repositories to avoid failures when GitHub Code Security is not enabled. For a private repository with GitHub Code Security enabled, remove the `github.event.repository.private == false` job guard in the respective workflow.

The workflows request read-only repository permissions by default and grant `security-events: write` only to the CodeQL analysis job. They do not receive any external provider secrets and do not deploy the application.

Dependabot checks the `uv`, `npm`, and `github-actions` ecosystems weekly. Review every update PR and require the CI checks before merging. Dependency updates are not automatically merged.

## Branch protection

In GitHub repository settings, protect `main` and require pull requests plus these status checks before merging:

- `Backend · Python 3.12`
- `Frontend · Node.js 26`

Also enable the dependency graph and Dependabot alerts. CodeQL alerts are available when code scanning is enabled for the repository.

## Intentionally not automated yet

- **Deployment:** the docs list Vercel and several possible API hosts, but no single deployment provider or production environment has been approved. No workflow guesses a host, environment, or secret names.
- **30-invoice evaluation:** the quality plan requires a labelled evaluation before feature freeze/demo, but the current repository snapshot does not contain a generator or evaluation command. Add a dedicated workflow once that executable contract exists; do not create a permanently failing placeholder job.
- **Browser/end-to-end tests:** the current web `package.json` does not define a test script or an E2E framework. The workflow runs the checks that the repository currently exposes rather than inventing one.

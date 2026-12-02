# Frontend testing setup (0.11)

Vitest + React Testing Library + jsdom for unit/component tests; Playwright dependency is included in this single dependency update to avoid competing lockfiles. Unit tests use Node (native fetch/File/Response); component tests opt into jsdom per file. No live backend, real invoices, credentials, or external services.

## Merge blocker — lockfile not generated

The author environment failed npm registry DNS resolution (EAI_AGAIN) and GitHub git DNS resolution. This draft intentionally does not fabricate package-lock.json. On a network-enabled machine with repository Node version, check out chore/frontend-test-infrastructure, run:

    cd web
    npm install
    npm ci
    npm test
    npm run lint
    npm run build
    npx tsc --noEmit

Commit the actual web/package-lock.json to this branch, review dependency resolutions and security findings, then verify CI. Do not merge before lockfile and checks are complete. Dependency major ranges are proposed; resolve peer compatibility rather than using --force or --legacy-peer-deps. Playwright configuration and tests land separately. Unit tests run on every existing frontend CI job.

Later test PRs depend on this configuration. No runtime dependency or application behavior changes intended. No execution claimed.

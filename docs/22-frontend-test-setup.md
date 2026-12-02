# Frontend unit/component testing (0.11)

Vitest + React Testing Library + jsdom are installed and locked. Unit tests use Node (native fetch/File/Response); component files opt into jsdom. No real backend, secrets or customer invoices. From web/ with the repository Node version:

    npm ci
    npm test
    npm run test:watch
    npm run lint
    npm run build
    npx tsc --noEmit

The frontend CI runs npm test automatically. Baseline on 2026-12-02: 8 test files, 83 tests passed ([CI run](https://github.com/Roxyh-code/saqr/actions/runs/46986609700)). This is dated evidence, not a guarantee for future commits. Add tests in the same feature PR. Keep package.json and package-lock.json synchronized; no force installs. Playwright runs separately, see 23-e2e-testing.md.

# Browser test setup (0.16)

Prerequisite: successful npm ci with the committed lockfile. From web/:

    npx playwright install chromium webkit
    npm run test:e2e

Linux CI may require npx playwright install --with-deps chromium webkit. Task 0.21 adds two browser matrix jobs to the existing CI workflow for pull requests to main, main pushes and manual runs. Each installs locked dependencies and its Playwright browser/OS dependencies, runs the full project with two workers and zero retries, and uploads a seven-day HTML report plus failure traces/screenshots. A failure fails its job; both engines run even if one fails. No schedule or secrets. Both browser CI jobs passed on #47 ([run 47197885293](https://github.com/Roxyh-code/saqr/actions/runs/47197885293)); #47 merged. Verify current head for each new PR. Unit/component tests remain in existing CI. Test server starts a separate development instance on port 3100 in explicit mock mode; component preview is intentionally unavailable in production. Mobile Chromium and WebKit profiles verify layout, form semantics, status/progress and RTL. No real client data or backend. These tests are browser smoke tests, not a complete end-to-end invoice workflow and not a physical iPhone/Android camera test. Production 404, actual business flows and permission behavior require separate follow-up checks. Test results and traces are ignored by Git. Dec 3 Mac baseline supplied by Roxy: 59/62 passed, 40/40 layout audits and both demo flows passed; client selection failed in both engines and WebKit skip-link focus failed. Exact local SHA not supplied. Fixes and new CI are tracked in [0.21](plans/tasks/0.21-browser-regression-ci.md). Passing Vitest CI is not browser evidence. WebKit can use Alt+Tab for alternate link traversal on macOS (Playwright #5609); the keyboard test still requires actual focus and Enter activation. Native device keyboard preferences/physical mobile QA remain separate.


## Layout audit (1.11)

`tests/e2e/layout-audit.spec.ts` runs `support/layout-audit.ts` on every listed route at 320, 360, 390 and 430px and fails on overlapping text or artwork, stickers over the character's face, clipped boxes, wrapped single-line labels and horizontal overflow. Add each new product route to `ROUTES` in the PR that creates it. Markup conventions (`data-sticker`, `data-floating`, `data-stack`, `data-scroll-row`, `data-saqr-art`) are listed in the helper and in [25 §9](25-visual-language.md#9-audit-required-before-a-screen-is-called-done).

## Scanner regression (4.01–4.03)
`camera.spec.ts` uses the selected-client entry and a synthetic canvas video stream or deterministic rejected/unsupported mediaDevices fixture. Covers still capture, preview/remove, track cleanup, late stream release, permission fallback and refresh behavior. `layout-audit.spec.ts` adds live/blocked dynamic scanner routes at all four widths in both profiles. No real invoices or device camera permissions in CI. Verify physical iPhone Safari and Android Chrome over HTTPS separately in 4.08/9.03.

## Upload regression (4.04–4.06)
`upload.spec.ts` exercises camera and PDF entry, unreadable-image preparation failure, and a generated EXIF orientation-6 JPEG (expected normalized 1200x2400 from stored 3200x1600). Scanner layout audit also stages a synthetic PDF. These are browser pipeline tests using mock transport, not live server storage or OCR tests. Check physical iOS orientation, HEIC support and representative OCR quality separately.

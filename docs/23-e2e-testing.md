# Browser test setup (0.16)

Prerequisite: successful npm ci with the committed lockfile. From web/:

    npx playwright install chromium webkit
    npm run test:e2e

Linux CI may require npx playwright install --with-deps chromium webkit. Current browser suite is opt-in; add a CI job after dependency and browser availability are verified. Unit/component tests remain in existing CI. Test server starts a separate development instance on port 3100 in explicit mock mode; component preview is intentionally unavailable in production. Mobile Chromium and WebKit profiles verify layout, form semantics, status/progress and RTL. No real client data or backend. These tests are browser smoke tests, not a complete end-to-end invoice workflow and not a physical iPhone/Android camera test. Production 404, actual business flows and permission behavior require separate follow-up checks. Test results and traces are ignored by Git. Browser execution has not been verified in this review; passing Vitest CI is not browser evidence.

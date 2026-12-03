# Saqr Web

Use the Node version in the root .nvmrc. From web/:

```bash
npm ci
cp .env.local.example .env.local
npm run dev
```

Set NEXT_PUBLIC_API_MODE=mock in .env.local for explicit synthetic UI development; live is default and requires NEXT_PUBLIC_API_BASE_URL. Mock state resets on refresh and never silently replaces failed live requests. Do not store provider credentials in public variables. Welcome, `/clients`, `/clients/new`, the initial `/batches/[batchId]` demo progress route, and `/batches/[batchId]/scan` are implemented. Client selection/creation use the provisional API; to review the frontend without a running backend, run `NEXT_PUBLIC_API_MODE=mock npm run dev` with synthetic data only. Preview pages intentionally use final product copy; mock records created in the browser reset on reload. Visit `/dev/components` in development for the shared component preview.

```bash
npm test
npm run lint
npm run build
npx tsc --noEmit
npx playwright install chromium webkit
npm run test:e2e
```

Vitest and Playwright (Chromium/WebKit, including layout audit) are configured in CI; each browser job uploads an HTML report and failure evidence. For a targeted rerun use `npm run test:e2e -- client-setup.spec.ts welcome.spec.ts`. The first browser CI results are tracked in task 0.21. See [frontend architecture](../docs/11-frontend-engineering.md), [API boundary](../docs/19-frontend-api-contract.md), [mock API](../docs/21-mock-api.md) and [testing](../docs/22-frontend-test-setup.md).

Camera: use localhost (or HTTPS on a phone); allow camera access, take a photo or choose an image/PDF. Capture or select separate invoice files (one file per invoice record), then click Start checking. The browser preprocesses supported raster images and preserves PDFs; mock mode creates manual-review records without OCR or file persistence. Use synthetic invoices only. The native picker is browser/device dependent. See the [camera ADR](../docs/adr/0001-camera-validation.md).

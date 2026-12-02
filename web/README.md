# Saqr Web

Use the Node version in the root .nvmrc. From web/:

```bash
npm ci
cp .env.local.example .env.local
npm run dev
```

Set NEXT_PUBLIC_API_MODE=mock in .env.local for explicit synthetic UI development; live is default and requires NEXT_PUBLIC_API_BASE_URL. Mock state resets on refresh and never silently replaces failed live requests. Do not store provider credentials in public variables. The current home is a development placeholder; visit /dev/components in development for the shared component preview.

```bash
npm test
npm run lint
npm run build
npx tsc --noEmit
npx playwright install chromium webkit
npm run test:e2e
```

Vitest runs in CI; Playwright is opt-in. See [frontend architecture](../docs/11-frontend-engineering.md), [API boundary](../docs/19-frontend-api-contract.md), [mock API](../docs/21-mock-api.md) and [testing](../docs/22-frontend-test-setup.md).

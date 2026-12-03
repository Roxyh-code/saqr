import { expect, test } from "@playwright/test";
import { AUDIT_WIDTHS, auditLayout } from "./support/layout-audit";

// Every product route must be added here in the PR that creates it (docs/25-visual-language.md §9).
const ROUTES = ["/", "/dev/components", "/clients", "/clients/new"];

for (const route of ROUTES) {
  for (const width of AUDIT_WIDTHS) {
    test(`layout audit ${route} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(route);
      await page.evaluate(async () => { await document.fonts.ready; });
      if (route === "/clients") await expect(page.getByRole("radio").first()).toBeVisible();
      expect(await auditLayout(page)).toEqual([]);
    });
  }
}

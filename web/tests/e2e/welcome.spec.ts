import { expect, test } from "@playwright/test";

test("welcome renders the approved mobile entry without overflow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "One wrong digit. Thousands lost." })).toBeVisible();
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Start scanning" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Try demo batch" })).toBeDisabled();
  await expect(page.getByText(/coming next/i)).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  for (const name of ["Start scanning", "Try demo batch"]) {
    const bounds = await page.getByRole("button", { name }).boundingBox();
    expect(bounds?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});

test("skip link moves focus to the main landmark", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});

test("narrow viewport and reduced motion remain usable", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try demo batch" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});

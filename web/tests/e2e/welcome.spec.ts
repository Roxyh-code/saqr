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

test("reference viewport shares edges and contains the entire illustration", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.evaluate(async () => { await document.fonts.ready; });
  const heading = page.getByRole("heading", { level: 1 });
  const art = page.locator('svg[data-mood="wave"]');
  const intro = page.getByText("Hi, I'm Saqr. I check your invoices before the tax office does.");
  const primary = page.getByRole("button", { name: "Start scanning" });
  const secondary = page.getByRole("button", { name: "Try demo batch" });
  const boxes = await Promise.all([heading, art, intro, primary, secondary].map(async (locator) => {
    const box = await locator.boundingBox();
    if (!box) throw new Error("Expected visible layout region");
    return box;
  }));
  for (const box of boxes) {
    expect(box).not.toBeNull();
    expect(box.x).toBeCloseTo(24, 0);
    expect(box.width).toBeCloseTo(342, 0);
  }
  for (let index = 1; index < boxes.length; index += 1) {
    expect(boxes[index].y).toBeGreaterThanOrEqual(boxes[index - 1].y + boxes[index - 1].height);
  }
  expect(boxes[3].height).toBeGreaterThanOrEqual(60);
  expect(boxes[4].height).toBeGreaterThanOrEqual(44);
  expect(await heading.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(await art.evaluate((el) => {
    if (!(el instanceof SVGSVGElement)) return false;
    const bounds = el.getBBox();
    const frame = el.viewBox.baseVal;
    return bounds.x >= frame.x + 2 && bounds.y >= frame.y + 2 &&
      bounds.x + bounds.width <= frame.x + frame.width - 2 &&
      bounds.y + bounds.height <= frame.y + frame.height - 2;
  })).toBe(true);
});

test("desktop preserves centered mobile app width and common content edges", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const shell = page.locator(".saqr-app-shell");
  const bounds = await shell.boundingBox();
  if (!bounds) throw new Error("Expected visible app shell");
  expect(bounds.width).toBeCloseTo(430, 0);
  expect(bounds.x).toBeCloseTo((1440 - 430) / 2, 0);
  const heading = await page.getByRole("heading", { level: 1 }).boundingBox();
  const button = await page.getByRole("button", { name: "Start scanning" }).boundingBox();
  if (!heading || !button) throw new Error("Expected visible content and action");
  expect(heading.x).toBeCloseTo(button.x, 0);
  expect(heading.width).toBeCloseTo(button.width, 0);
});

import { expect, test } from "@playwright/test";

test("welcome renders the approved mobile entry without overflow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "One wrong digit. Thousands lost." })).toBeVisible();
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Start scanning" })).toHaveAttribute("href", "/clients");
  await expect(page.getByRole("button", { name: "Try demo batch" })).toBeEnabled();
  await expect(page.getByText(/coming next/i)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  for (const name of ["Start scanning", "Try demo batch"]) {
    const bounds = await page.getByRole(name === "Start scanning" ? "link" : "button", { name }).boundingBox();
    expect(bounds?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});

test("skip link moves focus to the main landmark", async ({ page, browserName }) => {
  await page.goto("/");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await page.keyboard.press("Tab");
  // WebKit on macOS may traverse form controls only with plain Tab.
  // Its alternate keyboard traversal includes links (Playwright issue #5609).
  if (browserName === "webkit" && !(await skip.evaluate(el => el === document.activeElement))) {
    await page.reload();
    await page.keyboard.press("Alt+Tab");
  }
  await expect(skip).toBeFocused();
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
  const stage = page.locator("[data-saqr-stage]");
  const art = page.locator('svg[data-mood="wave"]');
  const intro = page.getByText("Hi, I'm Saqr. I check your invoices before the tax office does.");
  const primary = page.getByRole("link", { name: "Start scanning" });
  const secondary = page.getByRole("button", { name: "Try demo batch" });
  const boxes = await Promise.all([heading, stage, intro, primary, secondary].map(async (locator) => {
    const box = await locator.boundingBox();
    if (!box) throw new Error("Expected visible layout region");
    return box;
  }));
  for (const box of boxes) {
    expect(box).not.toBeNull();
    expect(box.x).toBeCloseTo(20, 0);
    expect(box.width).toBeCloseTo(350, 0);
  }
  for (let index = 1; index < boxes.length; index += 1) {
    expect(boxes[index].y).toBeGreaterThanOrEqual(boxes[index - 1].y + boxes[index - 1].height);
  }
  expect(boxes[1].height).toBeGreaterThanOrEqual(300);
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
  const button = await page.getByRole("link", { name: "Start scanning" }).boundingBox();
  if (!heading || !button) throw new Error("Expected visible content and action");
  expect(heading.x).toBeCloseTo(button.x, 0);
  expect(heading.width).toBeCloseTo(button.width, 0);
});

test("decorative stage stays contained and motion stops when requested", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 360, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await page.evaluate(async () => { await document.fonts.ready; });
    const stage = page.locator("[data-saqr-stage]");
    const bounds = await stage.boundingBox();
    if (!bounds) throw new Error("Expected character stage");
    const art = stage.locator("[data-saqr-art]");
    const figure = await art.boundingBox();
    if (!figure) throw new Error("Expected character artwork");
    expect(figure.width).toBeLessThanOrEqual(Math.min(bounds.width * 0.66, 250) + 1);
    for (const item of await stage.locator("[data-sticker], [data-saqr-art], [data-flight-path]").all()) {
      const box = await item.boundingBox();
      if (!box) throw new Error("Expected contained artwork");
      expect(box.x).toBeGreaterThanOrEqual(bounds.x - 1);
      expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1);
      expect(box.y).toBeGreaterThanOrEqual(bounds.y - 1);
      expect(box.y + box.height).toBeLessThanOrEqual(bounds.y + bounds.height + 1);
    }
    await expect(art).toHaveCSS("animation-name", "none");
    await expect(stage.locator("[data-flight-path] path")).toHaveCSS("animation-name", "none");
    await expect(page.getByRole("button", { name: "Language: English" })).toBeDisabled();
  }
});

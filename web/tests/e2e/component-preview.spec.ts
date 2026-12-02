import { expect, test } from "@playwright/test";

test("component preview renders shared controls on mobile", async ({ page }) => {
  await page.goto("/dev/components");
  await expect(page.getByRole("heading", { name: "Component preview" })).toBeVisible();
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Primary", exact: true })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Disabled" })).toBeDisabled();
  const name = page.getByRole("textbox", { name: "Client name" });
  await name.fill("Synthetic LLC");
  await expect(name).toHaveValue("Synthetic LLC");
  await expect(page.getByRole("textbox", { name: "Email" })).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("High risk", { exact: true })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Example progress" })).toHaveAttribute("value", "3");
});

test("Arabic region and layout remain usable without horizontal overflow", async ({ page }) => {
  await page.goto("/dev/components");
  const region = page.locator('[lang="ar"][dir="rtl"]');
  await expect(region).toHaveCount(1);
  await expect(region.getByRole("textbox", { name: "اسم العميل" })).toBeVisible();
  await expect(region.getByRole("button", { name: "متابعة" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});

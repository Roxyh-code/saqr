import { expect, test } from "@playwright/test";
import { installCameraFixture, openScanner } from "./support/camera-fixture";

test("uploads chosen PDFs and reaches honest manual-review results", async ({ page }) => {
  await installCameraFixture(page, "denied");
  await openScanner(page);
  const start = page.getByRole("button", { name: "Start checking" });
  await expect(start).toBeDisabled();
  await page.getByLabel("Choose photos or PDFs").setInputFiles([
    { name: "invoice-1.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") },
    { name: "invoice-2.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") },
  ]);
  await expect(start).toBeEnabled();
  await start.click();
  await expect(page).toHaveURL(/\/batches\/[^/]+$/);
  await expect(page.getByRole("heading", { name: "Batch progress" })).toBeVisible();
  await expect(page.getByText("2/2", { exact: true })).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("Needs review", { exact: true })).toHaveCount(2);
});

test("uploads camera photo and releases camera on progress navigation", async ({ page }) => {
  await installCameraFixture(page, "live");
  await openScanner(page);
  await page.getByRole("button", { name: "Take photo" }).click();
  await expect(page.getByText("1 captured", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Start checking" }).click();
  await expect(page).toHaveURL(/\/batches\/[^/]+$/);
  await expect(page.getByText("1/1", { exact: true })).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("Needs review", { exact: true })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-camera-stopped", "true");
});

test("unreadable image fails before upload and can be removed", async ({ page }) => {
  await installCameraFixture(page, "denied");
  await openScanner(page);
  await page.getByLabel("Choose photos or PDFs").setInputFiles({ name: "invalid.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not an image") });
  await page.getByRole("button", { name: "Start checking" }).click();
  await expect(page.getByRole("alert")).toContainText("couldn’t be read");
  await expect(page).toHaveURL(/\/scan$/);
  await page.getByRole("button", { name: "Remove file 1" }).click();
  await expect(page.getByRole("button", { name: "Start checking" })).toBeDisabled();
});

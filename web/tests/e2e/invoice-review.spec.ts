import { expect, test } from "@playwright/test";
import { installCameraFixture, openScanner } from "./support/camera-fixture";

test("demo second-page finding locates original VAT and missing TRN never invents a box", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try demo batch" }).click();
  await expect(page.getByRole("heading", { name: "Batch results" })).toBeVisible({ timeout: 15000 });
  await page.getByRole("link", { name: "Open DEMO-003" }).click();
  await expect(page.getByRole("heading", { name: "Invoice detail" })).toBeVisible();
  await expect(page.getByText("Page 1 of 2", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Invoice page 1" })).toBeVisible();
  await expect(page.locator("[data-field-overlay]")).toHaveCount(0);
  await page.getByRole("button", { name: "Locate finding 1" }).click();
  await expect(page.getByText("Page 2 of 2", { exact: true })).toBeVisible();
  await expect(page.locator("[data-field-overlay]")).toHaveCount(1);
  await expect(page.getByText("Recorded VAT", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Previous page" }).click();
  await expect(page.locator("[data-field-overlay]")).toHaveCount(0);
  await page.getByRole("link", { name: "Back to batch" }).click();
  await expect(page.getByRole("heading", { name: "Batch results" })).toBeVisible();
  await page.getByRole("link", { name: "Open DEMO-002" }).click();
  await expect(page.getByText("No confirmed location in the document.", { exact: true })).toBeVisible();
  await expect(page.locator("[data-field-overlay]")).toHaveCount(0);
});

test("uploaded PDF without canonical rendering remains review with no fake image", async ({ page }) => {
  await installCameraFixture(page, "denied");
  await openScanner(page);
  await expect(page.getByRole("heading", { name: "Camera blocked" })).toBeVisible();
  await page.getByLabel("Choose photos or PDFs", { exact: true }).setInputFiles({ name: "example.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
  await page.getByRole("button", { name: "Start checking" }).click();
  await expect(page.getByText("1/1", { exact: true })).toBeVisible({ timeout: 15000 });
  await page.getByRole("link", { name: "Open Invoice 1" }).click();
  await expect(page.getByRole("heading", { name: "Needs review" })).toBeVisible();
  await expect(page.getByText("Document preview is unavailable.", { exact: true })).toBeVisible();
  await expect(page.locator("[data-field-overlay]")).toHaveCount(0);
});

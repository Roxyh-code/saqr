import { expect, test } from "@playwright/test";
import { installCameraFixture, openScanner, waitForLiveCamera } from "./support/camera-fixture";

test("uploads chosen PDFs and reaches honest manual-review results", async ({ page }) => {
  await installCameraFixture(page, "denied");
  await openScanner(page);
  const start = page.getByRole("button", { name: "Start checking" });
  await expect(start).toBeDisabled();
  await page.getByLabel("Choose photos or PDFs", { exact: true }).setInputFiles([
    { name: "invoice-1.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") },
    { name: "invoice-2.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") },
  ]);
  await expect(start).toBeEnabled();
  await start.click();
  await expect(page).toHaveURL(/\/batches\/[^/]+$/);
  await expect(page.getByRole("heading", { name: /^Batch (progress|results)$/ })).toBeVisible();
  await expect(page.getByText("2/2", { exact: true })).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("Needs review", { exact: true })).toHaveCount(2);
});

test("uploads camera photo and releases camera on progress navigation", async ({ page }) => {
  test.setTimeout(45000);
  await installCameraFixture(page, "live");
  await openScanner(page);
  const shutter = await waitForLiveCamera(page);
  await shutter.click();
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
  await page.getByLabel("Choose photos or PDFs", { exact: true }).setInputFiles({ name: "invalid.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not an image") });
  await page.getByRole("button", { name: "Start checking" }).click();
  // Scope to the product landmark, excluding Next.js's global route announcer.
  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toHaveText("An image couldn’t be read. Remove it or choose another image.");
  await expect(alert).toBeVisible();
  await expect(page).toHaveURL(/\/scan$/);
  await expect(page.getByText("1 captured", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Remove file 1" }).click();
  await expect(alert).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start checking" })).toBeDisabled();
  // A subsequent valid file must produce exactly one invoice, not two.
  await page.getByLabel("Choose photos or PDFs", { exact: true }).setInputFiles({ name: "recovery.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
  await page.getByRole("button", { name: "Start checking" }).click();
  await expect(page).toHaveURL(/\/batches\/[^/]+$/);
  await expect(page.getByText("1/1", { exact: true })).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("Needs review", { exact: true })).toHaveCount(1);
});

test("normalizes an EXIF-rotated large photo before uploading", async ({ page }) => {
  await installCameraFixture(page, "denied");
  await page.addInitScript(() => {
    const encode = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      document.documentElement.dataset.encodedSize = `${this.width}x${this.height}`;
      return encode.call(this, callback, type, quality);
    };
  });
  await openScanner(page);
  await expect(page.getByRole("heading", { name: "Camera blocked" })).toBeVisible();
  const jpeg = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 3200; canvas.height = 1600;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.fillStyle = "#fff"; context.fillRect(0, 0, 3200, 1600);
    context.fillStyle = "#123b3a"; context.fillRect(50, 50, 160, 500);
    return canvas.toDataURL("image/jpeg", 0.9).split(",")[1];
  });
  const bytes = Buffer.from(jpeg, "base64");
  // EXIF APP1: little-endian TIFF IFD0, orientation tag 0x0112 = 6 (90° clockwise).
  const exif = Buffer.from("ffe1002245786966000049492a0008000000010012010300010000000600000000000000", "hex");
  const rotated = Buffer.concat([bytes.subarray(0, 2), exif, bytes.subarray(2)]);
  await page.getByLabel("Choose photos or PDFs", { exact: true }).setInputFiles({ name: "rotated.jpg", mimeType: "image/jpeg", buffer: rotated });
  await expect(page.getByText("1 captured", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start checking" })).toBeEnabled();
  await page.getByRole("button", { name: "Start checking" }).click();
  await expect(page).toHaveURL(/\/batches\/[^/]+$/);
  await expect(page.locator("html")).toHaveAttribute("data-encoded-size", "1200x2400");
  await expect(page.getByText("1/1", { exact: true })).toBeVisible({ timeout: 15000 });
});


test("file picker survives a camera permission transition", async ({ page }) => {
  await installCameraFixture(page, "deferred-denied");
  await openScanner(page);
  // Client Setup's pending CTA uses the same text during the route transition.
  const viewfinderStatus = page.locator("[data-camera-viewfinder]").getByRole("status");
  await expect(viewfinderStatus).toHaveText("Opening camera…");
  await expect(viewfinderStatus).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-camera-requested", "true");
  // A native file dialog can be open while the camera permission promise resolves.
  const regular = await page.getByLabel("Choose photos or PDFs", { exact: true }).and(page.locator('input[type="file"]')).elementHandle();
  const native = await page.getByLabel("Native camera", { exact: true }).and(page.locator('input[type="file"]')).elementHandle();
  await regular.setInputFiles({ name: "before.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
  await expect(page.getByText("1 captured", { exact: true })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("saqr-test-deny-camera")));
  await expect(page.getByRole("heading", { name: "Camera blocked" })).toBeVisible();
  await expect(page.getByText("1 captured", { exact: true })).toBeVisible();
  expect(await regular.evaluate(el => el.isConnected)).toBe(true);
  expect(await native.evaluate(el => el.isConnected)).toBe(true);
  // Return a selection to the original input, not a newly resolved locator.
  await regular.setInputFiles({ name: "after.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
  await expect(page.getByText("2 captured", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Start checking" }).click();
  await expect(page).toHaveURL(/\/batches\/[^/]+$/);
  await expect(page.getByText("2/2", { exact: true })).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("Needs review", { exact: true })).toHaveCount(2);
});

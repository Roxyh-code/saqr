import { expect, test } from "@playwright/test";
import { installCameraFixture, waitForLiveCamera } from "../e2e/support/camera-fixture";

test("opt-in sends JPEG frames and retries even with scene movement", async ({ page }) => {
  await installCameraFixture(page, "live");
  // Simulate large per-frame pixel changes in the synthetic camera source.
  await page.addInitScript(() => {
    const original = CanvasRenderingContext2D.prototype.fillRect;
    let count = 0;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (this.canvas.width === 640 && this.canvas.height === 480 && x === 0 && y === 0 && w === 640 && h === 480) {
        this.fillStyle = count++ % 2 ? "#333" : "#eee";
      }
      return original.call(this, x, y, w, h);
    };
  });
  let requests = 0;
  await page.route("**/test-api/v1/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/scan-preview")) {
      expect(route.request().method()).toBe("POST");
      expect(route.request().headers()["content-type"]).toContain("multipart/form-data");
      requests++;
      await route.fulfill({ status: requests === 1 ? 503 : 200, json: { status: "insufficient", boxes: [] } });
    } else if (path.endsWith("/batches/test-batch")) {
      await route.fulfill({ json: { id: "test-batch", client_id: "test-client", status: "CREATED", currency: "AED", progress: { total: 0, ready: 0, manual_review: 0, failed: 0 }, vat_at_risk_fils: 0, invoices: [] } });
    } else {
      await route.fulfill({ status: 404, json: {} });
    }
  });
  await page.goto("/batches/test-batch/scan");
  await waitForLiveCamera(page);
  expect(requests).toBe(0);
  await page.getByRole("button", { name: "Enable live VAT preview" }).click();
  await expect.poll(() => requests, { timeout: 15000 }).toBeGreaterThanOrEqual(2);
  await page.getByRole("button", { name: "Scan diagnostics" }).click();
  await expect(page.locator("[data-scan-diagnostics]")).toContainText(/Responses: [1-9]/);
  await expect(page.locator("[data-live-preview-box]")).toHaveCount(0);
  await page.getByRole("button", { name: "Stop live preview" }).click();
  const stopped = requests;
  await page.waitForTimeout(2400);
  expect(requests).toBe(stopped);
});

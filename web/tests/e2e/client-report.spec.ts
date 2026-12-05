import { expect, test } from "@playwright/test";

test("demo client report groups only eligible synthetic findings and opens read-only preview", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try demo batch" }).click();
  await expect(page.getByRole("heading", { name: "Batch results" })).toBeVisible({ timeout: 15000 });
  await page.getByRole("link", { name: "Report to client" }).click();
  await expect(page.getByRole("heading", { name: "Report to client" })).toBeVisible();
  await expect(page.getByText("No contact details provided.")).toBeVisible();
  await page.getByRole("button", { name: "Prepare report" }).click();
  const groups = page.getByRole("list", { name: "Supplier follow-ups" });
  await expect(groups.locator(":scope > li")).toHaveCount(2);
  await expect(groups).toContainText("Missing supplier TRN");
  await expect(groups).toContainText("VAT amount mismatch");
  await page.getByRole("button", { name: "Preview report" }).click();
  await expect(page.getByRole("heading", { name: "Ready to share." })).toBeVisible();
  await expect(page.getByText(/Synthetic demo summary only. Do not send this report/)).toBeVisible();
  await page.getByRole("link", { name: "Back to client report" }).click();
  await expect(page.getByRole("heading", { name: "Report to client" })).toBeVisible();
});

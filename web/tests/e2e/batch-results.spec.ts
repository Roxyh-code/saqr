import { expect, test } from "@playwright/test";

test("terminal demo results distinguish risks, review and failed and allow same-invoice retry", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try demo batch" }).click();
  await expect(page.getByRole("heading", { name: "Batch results" })).toBeVisible({ timeout: 15000 });
  const list = page.getByRole("list", { name: "Invoice results" });
  await expect(list.getByRole("listitem")).toHaveCount(8);
  await expect(list.getByRole("listitem").first()).toContainText("DEMO-002");
  await expect(page.getByText(/1,250\.00/)).toBeVisible();
  await expect(page.getByText("Completed with review", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "High (1)", exact: true }).click();
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(list).toContainText("DEMO-002");
  await page.getByRole("button", { name: "Clear (4)", exact: true }).click();
  await expect(list.getByRole("listitem")).toHaveCount(4);
  await page.getByRole("button", { name: "Review (1)", exact: true }).click();
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(list).toContainText("DEMO-006");
  await page.getByRole("button", { name: "Failed (1)", exact: true }).click();
  await expect(list).toContainText("DEMO-007");
  await list.getByRole("button", { name: "Retry DEMO-007" }).click();
  await expect(page.getByRole("button", { name: "Failed (0)", exact: true })).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: "All (8)", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Batch results" })).toBeVisible({ timeout: 15000 });
  await expect(list.getByRole("listitem")).toHaveCount(8);
  await expect(list.getByRole("listitem").filter({ hasText: "DEMO-007" })).toContainText("Needs review");
  await expect(page.getByText(/1,250\.00/)).toBeVisible();
});

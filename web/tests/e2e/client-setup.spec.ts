import { expect, test } from "@playwright/test";

test("welcome leads to a selectable client and refresh revalidates the selected seed", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Start scanning" }).click();
  await expect(page).toHaveURL(/\/clients$/);
  await expect(page.getByRole("heading", { name: "Choose client" })).toBeVisible();
  await expect(page.getByText(/mock mode/i)).toHaveCount(0);
  const first = page.getByRole("radio", { name: "Example Al Noor Trading" });
  const second = page.getByRole("radio", { name: "Example Desert Consulting" });
  await expect(first).toBeVisible();
  await expect(page.getByRole("button", { name: "Open camera" })).toBeDisabled();
  await first.check();
  await expect(first).toBeChecked();
  await expect(page).toHaveURL(/client=mock-seed-1$/);
  await second.check();
  await expect(second).toBeChecked();
  await expect(first).not.toBeChecked();
  await expect(page).toHaveURL(/client=mock-seed-2$/);
  await page.reload();
  await expect(second).toBeChecked();
  await expect(first).not.toBeChecked();
  await first.check();
  await expect(first).toBeChecked();
  await expect(page).toHaveURL(/client=mock-seed-1$/);
  await expect(page.getByRole("button", { name: "Open camera" })).toBeEnabled();
  await expect(page.getByText(/coming next/i)).toHaveCount(0);
  await page.getByRole("textbox", { name: "Client name" }).fill("unmatched synthetic customer");
  await expect(page.getByText("No matching clients.")).toBeVisible();
});

test("creates a synthetic client, returns selected, then handles mock refresh reset", async ({ page }) => {
  await page.goto("/clients");
  await page.getByRole("link", { name: "Add client" }).click();
  await expect(page.getByRole("heading", { name: "New client" })).toBeVisible();
  await expect(page.getByText(/mock mode/i)).toHaveCount(0);
  await page.getByRole("textbox", { name: "Client name" }).fill("Example New Client");
  await page.getByRole("textbox", { name: "Finance contact (optional)" }).fill("Example contact");
  await page.getByRole("textbox", { name: "Email (optional)" }).fill("finance@example.invalid");
  await page.getByRole("button", { name: "Save client" }).click();
  await expect(page).toHaveURL(/\/clients\?client=/);
  await expect(page.getByRole("radio", { name: "Example New Client" })).toBeChecked();
  await page.reload();
  await expect(page.getByText(/selected client is no longer available/i)).toBeVisible();
  await expect(page.getByRole("radio", { name: "Example New Client" })).toHaveCount(0);
});

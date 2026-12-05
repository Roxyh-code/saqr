import { expect, test } from "@playwright/test";

test("synthetic vertical slice: VAT evidence, Saqr voice, report, test WhatsApp composer", async ({ page }) => {
  // Browser speech lifecycle simulation only; audible output needs physical-device QA.
  await page.addInitScript(() => {
    type Utterance = { text: string; onstart?: (() => void) | null; onend?: (() => void) | null };
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: class {
        text: string;
        constructor(text: string) { this.text = text; }
      },
    });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => [{ lang: "en-US", localService: true, default: true }],
        speak: (utterance: Utterance) => {
          document.documentElement.dataset.demoSpoken = utterance.text;
          utterance.onstart?.();
        },
        cancel: () => { document.documentElement.dataset.demoSpeechStopped = "yes"; },
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Try demo batch" }).click();
  await expect(page.getByRole("heading", { name: "Batch results" })).toBeVisible({ timeout: 15000 });
  await page.getByRole("link", { name: "Open DEMO-003" }).click();
  await expect(page.getByRole("heading", { name: "Invoice detail" })).toBeVisible();
  await page.getByRole("button", { name: "Listen to Saqr" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-demo-spoken", "Recorded VAT differs from the calculated amount.");
  await expect(page.locator("[data-saqr-art][data-speaking=true]:visible")).toHaveAttribute("data-mood", "suspicious");
  await expect(page.getByText("Page 2 of 2", { exact: true })).toBeVisible();
  await expect(page.locator("[data-canonical-page='1']:visible [data-field-overlay]")).toHaveClass(/ring-2/);
  await page.getByRole("link", { name: "Back to batch", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-demo-speech-stopped", "yes");
  await expect(page.getByRole("heading", { name: "Batch results" })).toBeVisible();
  await page.getByRole("link", { name: "Report to client" }).click();
  await page.getByRole("button", { name: "Prepare report" }).click();
  const groups = page.getByRole("list", { name: "Supplier follow-ups" });
  await expect(groups).toContainText("VAT amount mismatch");
  await expect(groups).toContainText("Missing supplier TRN");
  await page.getByRole("button", { name: "Preview report" }).click();
  await expect(page.getByRole("heading", { name: "Ready to share." })).toBeVisible();
  await page.getByRole("button", { name: "Open test WhatsApp" }).click();
  await page.getByLabel("International WhatsApp number").fill("+1 (202) 555-0123");
  await expect(page.getByRole("button", { name: "Open WhatsApp composer" })).toBeDisabled();
  await page.getByRole("checkbox", { name: /I control this number/ }).check();
  const link = page.getByRole("link", { name: "Open WhatsApp composer" });
  await expect(link).toBeVisible();
  const url = new URL((await link.getAttribute("href"))!);
  expect(url.origin).toBe("https://wa.me");
  expect(url.pathname).toBe("/12025550123");
  expect(url.searchParams.get("text")).toContain("SAQR DEMO");
  expect(url.searchParams.get("text")).toContain("2 invoices from 2 suppliers need follow-up.");
  expect(url.searchParams.get("text")).not.toContain("Example Gulf Office Trading");
  expect(url.searchParams.get("text")).not.toContain("Please provide a corrected invoice");
  // No external navigation or message transmission in the test.
});

import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const api = "http://127.0.0.1:8000/api/v1";

test("official live browser: seed, process, invoice page and findings, bilingual report", async ({ page, request }, info) => {
  const traffic: { method: string; path: string; status: number }[] = [];
  page.on("response", response => {
    if (response.url().startsWith(api + "/")) {
      traffic.push({ method: response.request().method(), path: new URL(response.url()).pathname, status: response.status() });
    }
  });
  try {
    await page.goto("/");
    await page.getByRole("button", { name: "Try demo batch" }).click();
    await expect(page.getByRole("heading", { name: "Batch results" })).toBeVisible({ timeout: 90000 });
    const batchId = new URL(page.url()).pathname.split("/")[2];
    const res = await request.get(api + "/batches/" + batchId);
    expect(res.ok()).toBeTruthy();
    const batch = await res.json();
    console.log("LIVE_BATCH", JSON.stringify({status:batch.status,progress:batch.progress,vat_at_risk_fils:batch.vat_at_risk_fils,invoices:batch.invoices.map((i: {invoice_number: string; status: string; risk_level: string}) => ({number:i.invoice_number,status:i.status,risk:i.risk_level}))}));
    expect(batch.progress.total).toBe(8);
    expect(batch.progress.ready + batch.progress.manual_review + batch.progress.failed).toBe(8);
    expect(batch.progress.ready).toBeGreaterThan(0);
    expect(batch.progress.failed).toBe(0);
    await expect(page.getByRole("list", { name: "Invoice results" }).getByRole("listitem")).toHaveCount(8);
    await page.screenshot({path:info.outputPath("batch.png"),fullPage:true});
    const vat = batch.invoices.find((i: {invoice_number: string}) => i.invoice_number === "INV-4004");
    expect(vat?.status).toBe("READY");
    await page.getByRole("link", { name: "Open INV-4004", exact:true }).click();
    await expect(page.getByRole("heading", { name: "Invoice detail" })).toBeVisible();
    const image = page.getByRole("img", { name: "Invoice page 1" });
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    const detail = await (await request.get(api + "/invoices/" + vat.id)).json();
    const findingIndex = detail.findings.findIndex((f: {rule_id:string;field_key:string}) => f.rule_id === "R2_VAT_ARITHMETIC" && f.field_key === "totals.total_vat_fils");
    expect(findingIndex).toBeGreaterThanOrEqual(0);
    expect(detail.findings[findingIndex].boxes.length).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Locate finding " + (findingIndex+1), exact:true }).click();
    await expect(page.locator("[data-field-overlay]:visible").first()).toBeVisible();
    expect(detail.saqr).toBeNull(); // demo intentionally disables real Investigator
    await expect(page.getByRole("button", { name: "Listen to Saqr" })).toHaveCount(0);
    await page.screenshot({path:info.outputPath("invoice.png"),fullPage:true});
    await page.getByRole("link", { name: "Back to batch", exact:true }).click();
    await page.getByRole("link", { name: "Report to client" }).click();
    await page.getByRole("button", { name: "Prepare report" }).click();
    await page.getByRole("button", { name: "Preview report" }).click();
    await expect(page.getByRole("heading", { name: "Ready to share." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Open WhatsApp", exact:true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Open test WhatsApp" })).toHaveCount(0);
    const en = await request.get(api + "/batches/" + batchId + "/report?language=en");
    expect(en.ok()).toBeTruthy();
    const english = await en.json();
    expect(english.is_demo).toBe(true);
    await page.screenshot({path:info.outputPath("report-en.png"),fullPage:true});
    await page.getByRole("button", { name: "AR", exact:true }).click();
    await page.getByRole("button", { name: "إعداد التقرير" }).click();
    await expect(page.getByText(/مثال تجريبي فقط/)).toBeVisible();
    const ar = await request.get(api + "/batches/" + batchId + "/report?language=ar");
    expect(ar.ok()).toBeTruthy();
    const arabic = await ar.json();
    expect(arabic.source_fingerprint).toBe(english.source_fingerprint);
    await page.screenshot({path:info.outputPath("report-ar.png"),fullPage:true});
    for (const route of ["/clients", "/batches", "/demo", "/pages/0", "/report/generate"]) {
      expect(traffic.some(x => x.path.includes(route) && x.status >= 200 && x.status < 300), route).toBeTruthy();
    }
    console.log("LIVE_SMOKE_PASS", JSON.stringify({demo: true, storedPage:true, findingOverlayPresent:true, geometricAccuracyNotMeasured:true, realLLM:false, reportLocales:["en","ar"], sharingBlocked:true}));
  } finally {
    console.log("LIVE_HTTP", JSON.stringify(traffic));
    await info.attach("live-http.json", {body:JSON.stringify(traffic,null,2),contentType:"application/json"});
  }
});

test("formal upload without configured provider fails closed", async ({ request }) => {
  const c = await request.post(api + "/clients", { data: { display_name: "Synthetic upload smoke" } });
  expect(c.ok()).toBeTruthy();
  const client = await c.json();
  const b = await request.post(api + "/batches", { data: { client_id: client.id } });
  expect(b.ok()).toBeTruthy();
  const batch = await b.json();
  const upload = await request.post(api + "/batches/" + batch.id + "/invoices", {
    multipart: { files: { name: "TC01.png", mimeType: "image/png", buffer: readFileSync(resolve("../api/data/live-smoke/TC01.png")) } },
  });
  expect(upload.status()).toBe(202);
  const receipt = await upload.json();
  expect(receipt.accepted).toBe(1);
  await expect.poll(async () => (await (await request.get(api + "/batches/" + batch.id)).json()).status, {timeout:60000}).toBe("FAILED");
  const detail = await (await request.get(api + "/invoices/" + receipt.invoices[0].id)).json();
  expect(detail.status).toBe("FAILED");
  expect(detail.findings).toEqual([]);
  expect(detail.saqr).toBeNull();
  const image = await request.get(api + "/invoices/" + receipt.invoices[0].id + "/pages/0");
  expect(image.ok()).toBeTruthy();
  expect(image.headers()["content-type"]).toContain("image/png");
  const report = await request.post(api + "/batches/" + batch.id + "/report/generate", { data:{language:"en"} });
  expect(report.status()).toBe(409);
  console.log("UPLOAD_FAIL_CLOSED_PASS", JSON.stringify({accepted:1,status:detail.status,storedPage:true,reportStatus:report.status(),realLLM:false}));
});

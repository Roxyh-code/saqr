import { describe, expect, it } from "vitest";
import { createMockApi } from "@/lib/api/mock";
import { projectReport, sameReportScope } from "@/lib/client-report";

describe("report locale scope", () => {
  it("preserves group and invoice identity across EN and AR", async () => {
    let now = 0;
    const api = createMockApi(() => now);
    const client = await api.createClient({ display_name: "Example client" });
    const { id } = await api.createBatch(client.id);
    await api.loadDemo(id);
    now = 5000;
    const batch = await api.getBatch(id);
    const en = await api.generateReport(id, "en");
    const ar = await api.generateReport(id, "ar");
    expect(projectReport(batch, client, ar, "ar").invoiceCount).toBe(2);
    expect(sameReportScope(en, ar)).toBe(true);
    expect(sameReportScope(en, {...ar, supplier_notes: ar.supplier_notes.slice(1)})).toBe(false);
    expect(sameReportScope(en, {...ar, client_id: "other"})).toBe(false);
    expect(() => projectReport(batch, client, ar, "en")).toThrow();
  });
});

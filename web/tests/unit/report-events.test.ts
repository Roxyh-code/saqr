import { describe, expect, it } from "vitest";
import { createMockApi } from "@/lib/api/mock";
import { createHttpApi } from "@/lib/api/http";
import { decodeReportEvent } from "@/lib/api/decode";

async function fixture() {
  let now = 0;
  const api = createMockApi(() => now);
  const client = await api.createClient({ display_name: "Example client" });
  const { id } = await api.createBatch(client.id);
  await api.loadDemo(id); now = 5000;
  const en = await api.generateReport(id, "en");
  const ar = await api.generateReport(id, "ar");
  return { api, en, ar };
}

describe("report events", () => {
  it("records monotonic status, isolates reports and replays keys", async () => {
    const { api, en, ar } = await fixture();
    expect(en.is_demo).toBe(true);
    const first = await api.recordReportEvent(en.id, "OPENED", "one");
    await api.recordReportEvent(en.id, "COPIED", "two");
    expect(await api.recordReportEvent(en.id, "OPENED", "one")).toMatchObject({ event_id: first.event_id, status: "COPIED", replayed: true });
    await expect(api.recordReportEvent(en.id, "COPIED", "one")).rejects.toMatchObject({ status: 409 });
    expect((await api.recordReportEvent(ar.id, "OPENED", "one")).replayed).toBe(false);
    expect((await api.getReport(en.batch_id, "en")).status).toBe("COPIED");
    expect((await api.generateReport(en.batch_id, "en")).id).toBe(en.id);
    expect(() => decodeReportEvent({ ...first, event_type: "COPIED", status: "OPENED" })).toThrow();
  });
  it("sends the scoped event and idempotency header", async () => {
    const { api, en } = await fixture();
    const event = await api.recordReportEvent(en.id, "OPENED", "one");
    const fetcher: typeof fetch = async (url, init) => {
      expect(String(url)).toBe("https://example.invalid/api/reports/" + en.id + "/events");
      expect(new Headers(init?.headers).get("Idempotency-Key")).toBe("one");
      expect(JSON.parse(String(init?.body))).toEqual({ event_type: "OPENED" });
      return Response.json(event, { status: 201 });
    };
    expect(await createHttpApi("https://example.invalid/api", fetcher).recordReportEvent(en.id, "OPENED", "one")).toEqual(event);
  });
});

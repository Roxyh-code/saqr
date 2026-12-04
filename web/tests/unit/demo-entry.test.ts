import { describe, expect, it, vi } from "vitest";
import { createDemoStarter, DemoStartError } from "@/lib/api/demo-entry";
import { createMockApi } from "@/lib/api/mock";

describe("demo entry", () => {
  it("creates an independent synthetic client and loads exactly eight scenarios", async () => {
    let now = 0;
    const api = createMockApi(() => now);
    const start = createDemoStarter();
    const id = await start(api);
    expect((await api.listClients())[0]).toMatchObject({ display_name: "Demo client" });
    expect((await api.getBatch(id)).progress.total).toBe(8);
    now = 5000;
    expect(await api.getBatch(id)).toMatchObject({ status: "COMPLETED_WITH_REVIEW", vat_at_risk_fils: 125000 });
  });

  it("blocks overlapping starts and does not retry a failed mutation", async () => {
    const api = createMockApi();
    const create = vi.spyOn(api, "createClient");
    const load = vi.spyOn(api, "loadDemo").mockRejectedValue(new Error("offline"));
    const start = createDemoStarter();
    const first = start(api);
    const second = start(api);
    await Promise.all([
      expect(second).rejects.toBeInstanceOf(DemoStartError),
      expect(first).rejects.toMatchObject({ batchId: expect.any(String) }),
    ]);
    expect(create).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("does not continue if client creation cannot be confirmed", async () => {
    const api = createMockApi();
    vi.spyOn(api, "createClient").mockRejectedValue(new Error("offline"));
    const batch = vi.spyOn(api, "createBatch");
    await expect(createDemoStarter()(api)).rejects.toBeInstanceOf(DemoStartError);
    expect(batch).not.toHaveBeenCalled();
  });

  it("does not reuse a stale mock batch ID after a reload", async () => {
    const a = createMockApi(), b = createMockApi();
    const first = await createDemoStarter()(a);
    const second = await createDemoStarter()(b);
    expect(first).not.toBe(second);
    await expect(b.getBatch(first)).rejects.toMatchObject({ status: 404 });
  });
});

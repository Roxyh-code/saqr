import type { SaqrApi } from "./contracts";

type DemoApi = Pick<SaqrApi, "createClient" | "createBatch" | "loadDemo">;

export class DemoStartError extends Error {
  constructor(public readonly batchId?: string, public readonly busy = false) {
    super(busy ? "A demo is already being started." : "Demo start could not be confirmed.");
    this.name = "DemoStartError";
  }
}

// Only explicit user actions call this coordinator. Never automatically replay writes.
export function createDemoStarter() {
  let pending = false;
  return async (api: DemoApi): Promise<string> => {
    if (pending) throw new DemoStartError(undefined, true);
    pending = true;
    let batchId: string | undefined;
    try {
      const client = await api.createClient({ display_name: "Demo client" });
      if (!client.id.trim()) throw new Error("Invalid client identity");
      const batch = await api.createBatch(client.id);
      if (!batch.id.trim()) throw new Error("Invalid batch identity");
      batchId = batch.id;
      await api.loadDemo(batchId);
      return batchId;
    } catch {
      throw new DemoStartError(batchId);
    } finally {
      pending = false;
    }
  };
}

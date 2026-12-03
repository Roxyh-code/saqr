import { describe, expect, it, vi } from "vitest";
import { createHttpApi } from "@/lib/api/http";
import { ContractError } from "@/lib/api/decode";
import { createApi } from "@/lib/api";

const root = "https://example.invalid/api/v1";
const reply = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
describe("HTTP transport", () => {
  it("encodes identifiers and passes AbortSignal", async () => {
    const signal = new AbortController().signal;
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(reply({ id: "a/b", status: "CREATED", currency: "AED", progress: { total: 0, ready: 0, manual_review: 0, failed: 0 }, vat_at_risk_fils: 0, invoices: [] }));
    await expect(createHttpApi(root, fetcher).getBatch("a/b", signal)).resolves.toMatchObject({ id: "a/b" });
    expect(fetcher).toHaveBeenCalledWith(root + "/batches/a%2Fb", expect.objectContaining({ signal, cache: "no-store", credentials: "omit" }));
  });
  it("sends client ID as JSON for create batch", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(reply({ id: "batch" }, 201));
    await expect(createHttpApi(root, fetcher).createBatch("client")).resolves.toEqual({ id: "batch" });
    expect(fetcher).toHaveBeenCalledWith(root + "/batches", expect.objectContaining({ method: "POST", body: JSON.stringify({ client_id: "client" }), headers: { "Content-Type": "application/json" } }));
  });
  it("sends multipart files without manually setting boundary", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(reply({ batch_id: "batch", accepted: 1, invoices: [{ id: "invoice", status: "UPLOADED" }] }, 202));
    await createHttpApi(root, fetcher).upload("batch", [new File(["synthetic"], "sample.pdf", { type: "application/pdf" })]);
    const init = fetcher.mock.calls[0][1];
    expect(init?.body).toBeInstanceOf(FormData);
    expect((init?.body as FormData).getAll("files")).toHaveLength(1);
    expect(init?.headers).toBeUndefined();
  });
  it.each([400, 404, 500])("maps HTTP %s without leaking provider message", async status => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(reply({ error: { code: "REJECTED", request_id: "request-1", message: "private provider response" } }, status));
    await expect(createHttpApi(root, fetcher).getBatch("batch")).rejects.toMatchObject({ code: "REJECTED", status, requestId: "request-1", message: "Saqr API request failed (REJECTED)" });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("handles network failure without mutation retry", async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("offline"));
    await expect(createHttpApi(root, fetcher).createBatch("client")).rejects.toMatchObject({ code: "NETWORK_ERROR", status: 0 });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("preserves cancellation instead of mapping it to a network error", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(controller.signal.reason);
    await expect(createHttpApi(root, fetcher).getBatch("batch", controller.signal)).rejects.toBe(controller.signal.reason);
  });
  it("rejects successful but malformed JSON", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response("not-json", { status: 200 }));
    await expect(createHttpApi(root, fetcher).getBatch("batch")).rejects.toBeInstanceOf(ContractError);
  });
  it("requires a live URL and rejects invalid URL schemes", () => {
    expect(() => createApi("live")).toThrow();
    expect(() => createHttpApi("file:///tmp/data")).toThrow();
  });
  it("never silently replaces a failed live API with mock", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("offline"));
    try {
      await expect(createApi("live", root).createClient({ display_name: "Example" })).rejects.toMatchObject({ code: "NETWORK_ERROR" });
      expect(fetcher).toHaveBeenCalledTimes(1);
    } finally { fetcher.mockRestore(); }
  });
});

describe("client list transport", () => {
  it("decodes the provisional bare array, passing cancellation", async () => {
    const signal = new AbortController().signal;
    const records = [{ id: "a", display_name: "Synthetic A", contact_email: null }];
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(reply(records));
    await expect(createHttpApi(root, fetcher).listClients(signal)).resolves.toMatchObject(records);
    expect(fetcher).toHaveBeenCalledWith(root + "/clients", expect.objectContaining({ signal, cache: "no-store" }));
  });
  it.each([
    { value: { clients: [] } },
    { value: [{ id: "", display_name: "A" }] },
    { value: [{ id: "a", display_name: " " }] },
    { value: [{ id: "a", display_name: "A" }, { id: "a", display_name: "B" }] },
  ])("rejects malformed client lists", async ({ value }) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(reply(value));
    await expect(createHttpApi(root, fetcher).listClients()).rejects.toBeInstanceOf(ContractError);
  });
});

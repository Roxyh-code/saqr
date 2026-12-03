import { describe, expect, it, vi } from "vitest";
import { prepareUploadFile, fitImageSize, submitUpload, UploadFailure } from "@/lib/upload-pipeline";
import { createMockApi } from "@/lib/api/mock";

const pdf = () => new File(["%PDF-1.4\n%%EOF"], "invoice.pdf", { type: "application/pdf" });
async function setup() {
  const api = createMockApi(() => 0);
  const client = await api.createClient({ display_name: "Synthetic" });
  const { id } = await api.createBatch(client.id);
  return { api, id };
}
describe("upload pipeline", () => {
  it("preserves PDF bytes and dimensions without upscaling", async () => {
    const file = pdf();
    expect(await prepareUploadFile(file)).toBe(file);
    expect(fitImageSize(4800, 3200)).toEqual({ width: 2400, height: 1600 });
    expect(fitImageSize(600, 900)).toEqual({ width: 600, height: 900 });
    expect(fitImageSize(1200, 4800)).toEqual({ width: 600, height: 2400 });
    expect(() => fitImageSize(0, 100)).toThrow();
  });
  it("uploads one record per file and returns the confirmed receipt", async () => {
    const { api, id } = await setup();
    const phase = vi.fn();
    const receipt = await submitUpload(api, id, [pdf(), pdf()], phase);
    expect(receipt.accepted).toBe(2);
    expect(phase.mock.calls.map(call => call[0])).toEqual(["preparing", "uploading"]);
    expect((await api.getBatch(id)).progress.total).toBe(2);
  });
  it("fails before write when cumulative cap is exceeded", async () => {
    const { api, id } = await setup();
    await api.upload(id, Array.from({ length: 19 }, pdf));
    const upload = vi.spyOn(api, "upload");
    await expect(submitUpload(api, id, [pdf(), pdf()], vi.fn())).rejects.toMatchObject({ kind: "safe", message: expect.stringContaining("20") });
    expect(upload).not.toHaveBeenCalled();
  });
  it("does not write after unsupported file preparation", async () => {
    const { api, id } = await setup();
    const upload = vi.spyOn(api, "upload");
    await expect(submitUpload(api, id, [new File(["x"], "bad.svg", { type: "image/svg+xml" })], vi.fn())).rejects.toMatchObject({ kind: "safe" });
    expect(upload).not.toHaveBeenCalled();
  });
  it("treats lost responses and partial receipts as uncertain without replay", async () => {
    const { api, id } = await setup();
    const upload = vi.spyOn(api, "upload").mockRejectedValueOnce(new Error("lost"));
    await expect(submitUpload(api, id, [pdf()], vi.fn())).rejects.toMatchObject({ kind: "uncertain" });
    expect(upload).toHaveBeenCalledTimes(1);
    upload.mockResolvedValueOnce({ batch_id: id, accepted: 1, invoices: [{ id: "one", status: "UPLOADED" }] });
    await expect(submitUpload(api, id, [pdf(), pdf()], vi.fn())).rejects.toBeInstanceOf(UploadFailure);
    expect(upload).toHaveBeenCalledTimes(2);
  });
  it("rejects a wrong batch or duplicate receipt IDs", async () => {
    const { api, id } = await setup();
    const upload = vi.spyOn(api, "upload");
    upload.mockResolvedValueOnce({ batch_id: "other", accepted: 1, invoices: [{ id: "one", status: "UPLOADED" }] });
    await expect(submitUpload(api, id, [pdf()], vi.fn())).rejects.toMatchObject({ kind: "uncertain" });
    upload.mockResolvedValueOnce({ batch_id: id, accepted: 2, invoices: [{ id: "one", status: "UPLOADED" }, { id: "one", status: "UPLOADED" }] });
    await expect(submitUpload(api, id, [pdf(), pdf()], vi.fn())).rejects.toMatchObject({ kind: "uncertain" });
  });
  it("honors cancellation before a write", async () => {
    const { api, id } = await setup();
    const controller = new AbortController();
    controller.abort();
    const upload = vi.spyOn(api, "upload");
    await expect(submitUpload(api, id, [pdf()], vi.fn(), controller.signal)).rejects.toMatchObject({ kind: "safe" });
    expect(upload).not.toHaveBeenCalled();
  });
});

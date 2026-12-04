import type { SaqrApi } from "./contracts";
import { decodeBatch, decodeClient, decodeClientList, decodeId, decodeInvoice, decodeReport, decodeUpload, ContractError } from "./decode";

export class ApiError extends Error {
  constructor(public readonly code: string, public readonly status: number, public readonly requestId?: string) {
    super("Saqr API request failed (" + code + ")"); this.name = "ApiError";
  }
}
function errorFrom(status: number, value: unknown): ApiError {
  if (value && typeof value === "object" && "error" in value) {
    const e = value.error;
    if (e && typeof e === "object" && "code" in e && typeof e.code === "string") {
      return new ApiError(e.code, status, "request_id" in e && typeof e.request_id === "string" ? e.request_id : undefined);
    }
  }
  return new ApiError("HTTP_ERROR", status);
}
export function createHttpApi(baseUrl: string, fetcher: typeof fetch = fetch): SaqrApi {
  const base = new URL(baseUrl);
  if (!["http:", "https:"].includes(base.protocol) || base.username || base.password || base.search || base.hash) throw new Error("Invalid API base URL");
  const root = base.toString().replace(/\/$/, "");
  const request = async <T>(path: string, decode: (v: unknown) => T, init: RequestInit = {}): Promise<T> => {
    let res: Response;
    try { res = await fetcher(root + path, { ...init, cache: "no-store", credentials: "omit" }); }
    catch (e) { if (init.signal?.aborted) throw e; throw new ApiError("NETWORK_ERROR", 0); }
    let data: unknown;
    try { data = await res.json(); } catch { if (!res.ok) throw new ApiError("HTTP_ERROR", res.status); if (res.status !== 204) throw new ContractError("JSON"); }
    if (!res.ok) throw errorFrom(res.status, data);
    return decode(data);
  };
  const post = (body: unknown, signal?: AbortSignal): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  const batch = (id: string) => "/batches/" + encodeURIComponent(id);
  return {
    listClients: (signal) => request("/clients", decodeClientList, { signal }),
    createClient: (input, signal) => request("/clients", decodeClient, post(input, signal)),
    createBatch: (clientId, signal) => request("/batches", decodeId, post({ client_id: clientId }, signal)),
    loadDemo: (id, signal) => request(batch(id) + "/demo", () => undefined, post({}, signal)),
    upload: (id, files, signal) => { const data = new FormData(); for (const file of files) data.append("files", file); return request(batch(id) + "/invoices", decodeUpload, { method: "POST", body: data, signal }); },
    getBatch: (id, signal) => request(batch(id), decodeBatch, { signal }),
    retryInvoice: (id, signal) => request("/invoices/" + encodeURIComponent(id) + "/retry", () => undefined, post({}, signal)),
    getInvoice: (id, signal) => request("/invoices/" + encodeURIComponent(id), decodeInvoice, { signal }),
    getReport: (id, locale, signal) => request(batch(id) + "/report?language=" + encodeURIComponent(locale), decodeReport, { signal }),
    generateReport: (id, locale, signal) => request(batch(id) + "/report/generate", decodeReport, post({ language: locale }, signal)),
  };
}

import type { SaqrApi } from "./contracts";
import { createHttpApi } from "./http";
import { createMockApi } from "./mock";

export function createApi(mode: "mock" | "live", baseUrl?: string): SaqrApi {
  if (mode === "mock") return createMockApi();
  if (!baseUrl) throw new Error("NEXT_PUBLIC_API_BASE_URL is required for live mode");
  return createHttpApi(baseUrl);
}

let browserApi: SaqrApi | undefined;
/** Client-only singleton preserves mock state across client navigation, not reloads. */
export function getBrowserApi(): SaqrApi {
  if (typeof window === "undefined") throw new Error("Browser API must be initialized on the client");
  if (!browserApi) {
    const mode = process.env.NEXT_PUBLIC_API_MODE ?? "live";
    if (mode !== "mock" && mode !== "live") throw new Error("Invalid NEXT_PUBLIC_API_MODE");
    browserApi = createApi(mode, process.env.NEXT_PUBLIC_API_BASE_URL);
  }
  return browserApi;
}

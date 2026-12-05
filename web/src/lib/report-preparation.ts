import { ApiError } from "./api/http";

export function isReportMissing(error: unknown): boolean {
  return error instanceof ApiError && error.code === "REPORT_NOT_FOUND" && error.status === 404;
}

/** Unknown transport, server, conflict and invalid successful responses may conceal a write. */
export function isDefinitivePreparationFailure(error: unknown, writeStarted: boolean): boolean {
  if (!writeStarted) return true;
  if (!(error instanceof ApiError)) return false;
  return [400, 401, 403, 404, 422].includes(error.status)
    || (error.status === 409 && error.code === "BATCH_NOT_COMPLETE");
}

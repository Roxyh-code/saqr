import { describe, expect, it, vi } from "vitest";
import { cameraFailure, releaseStream, captureFrame, acceptedCapture } from "@/lib/camera";

describe("camera helpers", () => {
  it("maps denied and unavailable errors without exposing raw device errors", () => {
    expect(cameraFailure(new DOMException("private device detail", "NotAllowedError"))).toBe("denied");
    expect(cameraFailure(new DOMException("", "NotFoundError"))).toBe("unavailable");
    expect(cameraFailure(new DOMException("", "NotReadableError"))).toBe("busy");
    expect(cameraFailure(new Error("other"))).toBe("unavailable");
  });
  it("stops all tracks", () => {
    const stop = vi.fn();
    releaseStream({ getTracks: () => [{ stop }, { stop }] });
    expect(stop).toHaveBeenCalledTimes(2);
  });
  it("rejects an empty video frame", async () => {
    await expect(captureFrame({ videoWidth: 0, videoHeight: 0 } as HTMLVideoElement)).rejects.toThrow("Camera frame is not ready");
  });
  it("accepts only nonempty images and PDFs for local staging", () => {
    expect(acceptedCapture({ type: "image/jpeg", size: 10 })).toBe(true);
    expect(acceptedCapture({ type: "application/pdf", size: 10 })).toBe(true);
    expect(acceptedCapture({ type: "image/png", size: 0 })).toBe(false);
    expect(acceptedCapture({ type: "text/plain", size: 10 })).toBe(false);
  });
});

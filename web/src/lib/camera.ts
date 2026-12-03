export type CameraFailure = "denied" | "busy" | "unavailable" | "insecure";

export function cameraFailure(error: unknown): CameraFailure {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") return "denied";
  if (name === "NotReadableError" || name === "AbortError") return "busy";
  return "unavailable";
}

export function releaseStream(stream: { getTracks(): readonly { stop(): void }[] } | null | undefined) {
  stream?.getTracks().forEach(track => track.stop());
}

// Capture the complete source frame, not the decorative scan guide.
// Resize/orientation normalization and upload policy are separate tasks.
export async function captureFrame(video: HTMLVideoElement): Promise<File> {
  if (!video.videoWidth || !video.videoHeight || video.readyState < 2) {
    throw new Error("Camera frame is not ready");
  }
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Camera capture is unavailable");
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(value => value ? resolve(value) : reject(new Error("Camera capture failed")), "image/jpeg", 0.92);
  });
  if (blob.type !== "image/jpeg" || !blob.size) throw new Error("Camera capture failed");
  return new File([blob], "invoice-" + Date.now() + ".jpg", { type: blob.type });
}

// Client-side staging guard only; server must validate content/signatures and limits.
export function acceptedCapture(file: Pick<File, "type" | "size">): boolean {
  return file.size > 0 && (file.type.startsWith("image/") || file.type === "application/pdf");
}

import { MAX_BATCH_INVOICES, type SaqrApi, type UploadReceipt } from "./api/contracts";

export const MAX_IMAGE_EDGE = 2400;
const RASTER_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
type UploadApi = Pick<SaqrApi, "getBatch" | "upload">;
export type UploadPhase = "preparing" | "uploading";

export class UploadFailure extends Error {
  constructor(public readonly kind: "safe" | "uncertain", message: string) {
    super(message);
    this.name = "UploadFailure";
  }
}

export function fitImageSize(width: number, height: number) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    throw new Error("Invalid image dimensions");
  }
  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

async function decodeImage(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // Some device formats are decodable only through the browser image element.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export async function prepareUploadFile(file: File): Promise<File> {
  if (file.size === 0) throw new UploadFailure("safe", "Remove empty files before checking.");
  if (file.type === "application/pdf") return file;
  if (!RASTER_TYPES.has(file.type.toLowerCase())) {
    throw new UploadFailure("safe", "Choose a JPEG, PNG, WebP, compatible HEIC image or PDF.");
  }
  let decoded: Awaited<ReturnType<typeof decodeImage>> | undefined;
  let canvas: HTMLCanvasElement | undefined;
  try {
    decoded = await decodeImage(file);
    const size = fitImageSize(decoded.width, decoded.height);
    canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    const type = file.type === "image/png" ? "image/png" : "image/jpeg";
    if (type === "image/jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, size.width, size.height);
    }
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(decoded.source, 0, 0, size.width, size.height);
    const target = canvas;
    const blob = await new Promise<Blob>((resolve, reject) => {
      target.toBlob(value => value ? resolve(value) : reject(new Error("Image encoding failed")), type, 0.92);
    });
    if (blob.type !== type || blob.size === 0) throw new Error("Unexpected image encoding");
    const base = file.name.replace(/\.[^.]+$/, "") || "invoice";
    return new File([blob], base + (type === "image/png" ? ".png" : ".jpg"), { type, lastModified: file.lastModified });
  } catch {
    throw new UploadFailure("safe", "An image couldn’t be read. Remove it or choose another image.");
  } finally {
    decoded?.close();
    if (canvas) { canvas.width = 0; canvas.height = 0; }
  }
}

function confirmReceipt(receipt: UploadReceipt, batchId: string, count: number) {
  const ids = receipt.invoices.map(invoice => invoice.id);
  if (receipt.batch_id !== batchId || receipt.accepted !== count || ids.length !== count ||
      ids.some(id => !id.trim()) || new Set(ids).size !== count) {
    throw new Error("Unconfirmed upload receipt");
  }
}

export async function submitUpload(
  api: UploadApi,
  batchId: string,
  files: readonly File[],
  onPhase: (phase: UploadPhase) => void,
  signal?: AbortSignal,
): Promise<UploadReceipt> {
  let writeStarted = false;
  try {
    signal?.throwIfAborted();
    if (!files.length || files.length > MAX_BATCH_INVOICES) {
      throw new UploadFailure("safe", "Choose between 1 and 20 invoice files.");
    }
    onPhase("preparing");
    const prepared: File[] = [];
    for (const file of files) {
      signal?.throwIfAborted();
      prepared.push(await prepareUploadFile(file));
    }
    signal?.throwIfAborted();
    // Re-read immediately before the write; the server must still enforce the atomic cap.
    const batch = await api.getBatch(batchId, signal);
    if (batch.id !== batchId || batch.progress.total !== batch.invoices.length) {
      throw new UploadFailure("safe", "Couldn’t verify the batch. Try again.");
    }
    if (batch.progress.total + prepared.length > MAX_BATCH_INVOICES) {
      throw new UploadFailure("safe", "You can add up to 20 invoices per batch.");
    }
    signal?.throwIfAborted();
    onPhase("uploading");
    writeStarted = true;
    const receipt = await api.upload(batchId, prepared, signal);
    confirmReceipt(receipt, batchId, prepared.length);
    return receipt;
  } catch (error) {
    if (writeStarted) {
      throw new UploadFailure("uncertain", "Couldn’t confirm the upload. View the batch before adding more files.");
    }
    if (error instanceof UploadFailure) throw error;
    throw new UploadFailure("safe", "Couldn’t prepare the batch. Try again.");
  }
}

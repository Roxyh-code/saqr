"use client";

import { useEffect, useRef } from "react";
import { Card } from "@/components/ui/Card";
import { IconButton } from "@/components/ui/Button";

export type CapturedFile = { id: number; file: File };

function ImagePreview({ file }: { file: File }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const element = image.current;
    if (!element) return;
    const url = URL.createObjectURL(file);
    element.src = url;
    return () => { element.removeAttribute("src"); URL.revokeObjectURL(url); };
  }, [file]);
  // Local, short-lived blob URLs are not eligible for server-side image optimization.
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={image} data-capture-preview="" alt="" className="h-[52px] w-[46px] shrink-0 rounded-icon bg-track object-contain" />;
}

export function CapturedFiles({ files, onRemove, disabled = false }: { files: readonly CapturedFile[]; onRemove: (id: number) => void; disabled?: boolean }) {
  return (
    <section aria-labelledby="captures-title" className="grid min-w-0 gap-3">
      <h2 id="captures-title" aria-live="polite" className="text-title font-extrabold">{files.length} captured</h2>
      {files.length > 0 && (
        <ul className="grid min-w-0 gap-2.5">
          {files.map(({ id, file }, index) => (
            <li key={id}>
              <Card className="flex min-w-0 items-center gap-3 !p-3">
                {file.type.startsWith("image/") ? <ImagePreview file={file} /> : <span aria-hidden="true" className="grid h-[52px] w-[46px] shrink-0 place-items-center rounded-icon bg-surface-accent text-label font-bold">PDF</span>}
                <p className="min-w-0 flex-1 break-all text-row font-bold">{file.name}</p>
                <IconButton variant="text" aria-label={"Remove file " + (index + 1)} disabled={disabled} onClick={() => onRemove(id)} className="shrink-0">
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
                </IconButton>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

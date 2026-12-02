import type { ComponentPropsWithRef } from "react";

type TextFieldProps = Omit<ComponentPropsWithRef<"input">, "id"> & {
  id: string;
  label: string;
  error?: string;
  hint?: string;
};

export function TextField({ id, label, error, hint, className = "", "aria-describedby": describedBy, "aria-invalid": invalid, ...props }: TextFieldProps) {
  const description = [describedBy, hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="font-semibold">{label}</label>
      <input {...props} id={id} aria-describedby={description || undefined} aria-invalid={error ? true : invalid} className={`min-h-[var(--saqr-touch-target)] w-full rounded-control border bg-surface px-3 py-2 text-body text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50 ${error ? "border-risk-high" : "border-muted"} ${className}`} />
      {hint && <p id={`${id}-hint`} className="text-caption text-muted">{hint}</p>}
      {error && <p id={`${id}-error`} className="text-caption text-risk-high">{error}</p>}
    </div>
  );
}

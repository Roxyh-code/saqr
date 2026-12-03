import type { ComponentPropsWithoutRef } from "react";

// Cards are flat: surface + warm hairline, no shadow, fixed padding (docs/25 §5, §6.9).
// The app column never exceeds 430px, so padding must not change at viewport breakpoints.
type SurfaceTone = "default" | "accent";
const tones: Record<SurfaceTone, string> = {
  default: "border border-divider bg-surface",
  accent: "bg-surface-accent",
};

type CardProps = ComponentPropsWithoutRef<"div"> & { tone?: SurfaceTone };

export function Card({ tone = "default", className = "", ...props }: CardProps) {
  return <div {...props} className={`min-w-0 rounded-card p-4 text-foreground ${tones[tone]} ${className}`} />;
}

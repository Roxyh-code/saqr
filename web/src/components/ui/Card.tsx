import type { ComponentPropsWithoutRef } from "react";

type SurfaceTone = "default" | "accent";
const tones: Record<SurfaceTone, string> = {
  default: "bg-surface",
  accent: "bg-surface-accent",
};

type CardProps = ComponentPropsWithoutRef<"div"> & { tone?: SurfaceTone };

export function Card({ tone = "default", className = "", ...props }: CardProps) {
  return <div {...props} className={`min-w-0 rounded-card p-4 text-foreground shadow-card sm:p-5 ${tones[tone]} ${className}`} />;
}

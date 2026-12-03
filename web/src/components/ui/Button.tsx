import type { ComponentPropsWithRef } from "react";

type Variant = "primary" | "secondary" | "whatsapp" | "text";
type ButtonSize = "default" | "large";
type ButtonLayout = "center" | "spread";
const variants: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground",
  secondary: "border border-foreground bg-surface text-foreground",
  whatsapp: "bg-whatsapp text-whatsapp-foreground",
  text: "bg-transparent text-foreground",
};

type ButtonProps = ComponentPropsWithRef<"button"> & { variant?: Variant; size?: ButtonSize; layout?: ButtonLayout };

export function Button({ variant = "primary", size = "default", layout = "center", type = "button", className = "", children, ...props }: ButtonProps) {
  return (
    <button {...props} type={type} className={`inline-flex ${size === "large" ? "min-h-[var(--saqr-primary-action-height)]" : "min-h-[var(--saqr-touch-target)]"} min-w-[var(--saqr-touch-target)] items-center ${layout === "spread" ? "justify-between" : "justify-center"} gap-2 rounded-pill px-5 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}>
      {children}
    </button>
  );
}

type IconButtonProps = Omit<ButtonProps, "aria-label"> & { "aria-label": string };

export function IconButton({ className = "", ...props }: IconButtonProps) {
  return <Button {...props} className={`aspect-square !p-0 ${className}`} />;
}

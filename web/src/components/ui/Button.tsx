import type { ComponentPropsWithRef } from "react";

type Variant = "primary" | "secondary" | "whatsapp" | "text";
type ButtonSize = "default" | "large";
type ButtonLayout = "center" | "spread";

// Recipes: docs/25-visual-language.md §6.4. Labels never wrap; shorten copy instead.
const variants: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground shadow-cta",
  secondary: "border-2 border-foreground bg-surface text-foreground",
  whatsapp: "bg-whatsapp text-whatsapp-foreground",
  text: "bg-transparent text-foreground",
};

const sizes: Record<ButtonSize, string> = {
  default: "min-h-[var(--saqr-touch-target)] px-5 text-body",
  large: "min-h-[var(--saqr-primary-action-height)] px-6 text-[1.0625rem]",
};

type ButtonStyleProps = { variant?: Variant; size?: ButtonSize; layout?: ButtonLayout; className?: string };
type ButtonProps = ComponentPropsWithRef<"button"> & ButtonStyleProps;

export function buttonClassName({ variant = "primary", size = "default", layout = "center", className = "" }: ButtonStyleProps = {}) {
  return `inline-flex ${sizes[size]} min-w-[var(--saqr-touch-target)] items-center ${layout === "spread" ? "justify-between" : "justify-center"} gap-2 whitespace-nowrap rounded-pill font-bold leading-[1.2] transition-transform duration-[var(--saqr-motion-fast)] active:scale-[.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 motion-reduce:transition-none ${variants[variant]} ${className}`;
}

export function Button({ variant = "primary", size = "default", layout = "center", type = "button", className = "", children, ...props }: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={buttonClassName({ variant, size, layout, className })}
    >
      {children}
    </button>
  );
}

type IconButtonProps = Omit<ButtonProps, "aria-label"> & { "aria-label": string };

export function IconButton({ className = "", ...props }: IconButtonProps) {
  return <Button {...props} className={`aspect-square !p-0 ${className}`} />;
}

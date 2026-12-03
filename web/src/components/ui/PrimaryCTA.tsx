import Link from "next/link";
import type { ComponentProps } from "react";
import { Button, buttonClassName } from "./Button";

type PrimaryCTAProps = Omit<ComponentProps<typeof Button>, "variant" | "size" | "layout">;

function GoIcon() {
  return (
    <span aria-hidden="true" className="saqr-cta-go">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" focusable="false">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
    </span>
  );
}

// Shared recipe for real actions and semantic route navigation.
export function PrimaryCTA({ children, className = "", ...props }: PrimaryCTAProps) {
  return (
    <Button {...props} size="large" layout="spread" className={`saqr-primary-cta w-full ${className}`}>
      {children}<GoIcon />
    </Button>
  );
}

export function PrimaryCTALink({ children, className = "", ...props }: ComponentProps<typeof Link>) {
  return (
    <Link {...props} data-single-line="" className={buttonClassName({ size: "large", layout: "spread", className: `saqr-primary-cta w-full ${className}` })}>
      {children}<GoIcon />
    </Link>
  );
}

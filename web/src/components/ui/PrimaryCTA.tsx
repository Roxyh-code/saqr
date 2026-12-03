import type { ComponentProps } from "react";
import { Button } from "./Button";

type PrimaryCTAProps = Omit<ComponentProps<typeof Button>, "variant" | "size" | "layout">;

// Primary action recipe, docs/25-visual-language.md §6.4.
// Native button for actions; navigation will use link semantics when routes exist.
export function PrimaryCTA({ children, className = "", ...props }: PrimaryCTAProps) {
  return (
    <Button {...props} size="large" layout="spread" className={`saqr-primary-cta w-full ${className}`}>
      {children}
      <span aria-hidden="true" className="saqr-cta-go">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" focusable="false">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
    </Button>
  );
}

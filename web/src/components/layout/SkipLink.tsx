export function SkipLink({ label, targetId = "main-content" }: { label: string; targetId?: string }) {
  return <a href={`#${targetId}`} className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:rounded-control focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{label}</a>;
}

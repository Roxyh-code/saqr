export function Spinner({ label }: { label: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-muted">
      <span aria-hidden="true" className="size-5 rounded-full border-2 border-current border-e-transparent motion-safe:animate-spin" />
      <span className="text-caption">{label}</span>
    </span>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`block rounded-control bg-surface-accent motion-safe:animate-pulse ${className}`} />;
}

export type RiskTone = "high" | "medium" | "clear";
export type StatusTone = RiskTone | "processing" | "neutral" | "failed" | "review";

const styles: Record<StatusTone, string> = {
  high: "bg-risk-high-surface text-risk-high",
  medium: "bg-risk-medium-surface text-risk-medium",
  clear: "bg-risk-clear-surface text-risk-clear",
  processing: "bg-surface-accent text-foreground",
  neutral: "bg-surface text-muted",
  failed: "bg-risk-high-surface text-risk-high",
  review: "bg-risk-medium-surface text-risk-medium",
};

export function StatusBadge({ tone, label }: { tone: StatusTone; label: string }) {
  return <span className={`inline-flex max-w-full items-center rounded-pill px-3 py-1 text-caption font-semibold break-words ${styles[tone]}`}>{label}</span>;
}

export function RiskBadge({ risk, label }: { risk: RiskTone; label: string }) {
  return <StatusBadge tone={risk} label={label} />;
}

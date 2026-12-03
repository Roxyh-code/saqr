export type RiskTone = "high" | "medium" | "clear";
export type StatusTone = RiskTone | "processing" | "neutral" | "failed" | "review";

const styles: Record<StatusTone, string> = {
  high: "bg-risk-high-surface text-risk-high",
  medium: "bg-risk-medium-surface text-risk-medium",
  clear: "bg-risk-clear-surface text-risk-clear",
  processing: "bg-surface-accent text-foreground",
  neutral: "bg-surface text-muted",
  failed: "bg-risk-high-surface text-risk-high",
  review: "bg-review-surface text-review",
};

export function StatusBadge({ tone, label }: { tone: StatusTone; label: string }) {
  return <span className={`inline-flex flex-none items-center whitespace-nowrap rounded-pill px-2.5 py-1 text-label font-extrabold ${styles[tone]}`}>{label}</span>;
}

export function RiskBadge({ risk, label }: { risk: RiskTone; label: string }) {
  return <StatusBadge tone={risk} label={label} />;
}

interface ProgressBarProps {
  label: string;
  value: number;
  max?: number;
  valueText?: string;
}

export function ProgressBar({ label, value, max = 100, valueText }: ProgressBarProps) {
  const validMax = Number.isFinite(max) && max > 0;
  const limit = validMax ? max : 100;
  const current = validMax && Number.isFinite(value) ? Math.min(limit, Math.max(0, value)) : undefined;
  return (
    <div className="grid gap-2">
      <span className="text-caption font-semibold">{label}</span>
      <progress aria-label={label} aria-valuetext={current === undefined ? undefined : valueText} value={current} max={limit} className="h-2 w-full overflow-hidden rounded-pill bg-surface-accent accent-primary" />
      {current !== undefined && valueText && <span className="text-caption text-muted">{valueText}</span>}
    </div>
  );
}

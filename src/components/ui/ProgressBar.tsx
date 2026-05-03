interface Props {
  value: number;
  max: number;
  /** 색상 자동: <60% 회색, 60~89% 초록, 90~99% 황색, 100% 진녹, >100% 빨강 */
  showLabel?: boolean;
}

export default function ProgressBar({ value, max, showLabel = true }: Props) {
  const pct = max === 0 ? 0 : Math.min(100, (value / max) * 100);
  let color = "#94a3b8"; // slate-400
  if (pct >= 100 && value > max) color = "#dc2626"; // red-600
  else if (pct >= 100) color = "#047857"; // brand-700
  else if (pct >= 90) color = "#d97706"; // amber-600
  else if (pct >= 60) color = "#10b981"; // brand-500

  return (
    <div className="flex items-center gap-2">
      <div className="progress-track flex-1 min-w-[80px]">
        <div className="progress-fill" style={{ width: pct + "%", background: color }} />
      </div>
      {showLabel && (
        <span className="text-xs text-slate-600 tabular-nums whitespace-nowrap">
          {value} / {max}
        </span>
      )}
    </div>
  );
}

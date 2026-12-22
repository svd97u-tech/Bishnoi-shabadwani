/**
 * Minimal, silky-smooth interactive 1–120 Havan progress bar.
 * Compact mode renders only the clean glossy bar (zero redundant text underneath).
 * Full mode provides a smooth range scrubber from 1 to 120 without 30/60/90 clutter.
 */
export function HavanProgressTrack({
  current,
  total = 120,
  compact = false,
  onSelectStep,
}: {
  current: number;
  total?: number;
  compact?: boolean;
  onSelectStep?: (step: number) => void;
}) {
  const clamped = Math.max(1, Math.min(total, current));
  const rawPct = ((clamped - 1) / Math.max(1, total - 1)) * 100;
  const fillPct = Math.max(4, Math.min(100, (clamped / total) * 100));

  return (
    <div className={compact ? "w-full" : "w-full space-y-1.5"}>
      <div className="relative flex items-center py-0.5">
        <div
          className={`relative w-full overflow-hidden rounded-full bg-surface-2/90 p-[2px] shadow-[inset_0_1px_2px_rgba(0,0,0,0.16)] ring-1 ring-line/60 ${
            compact ? "h-2.5" : "h-3"
          }`}
        >
          <div
            className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#d4521c] via-[#f07d35] to-[#f4c766] shadow-[0_0_8px_rgba(240,125,53,0.4)] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: `${fillPct}%` }}
          >
            <span aria-hidden="true" className="progress-shimmer pointer-events-none absolute inset-0" />
          </div>
        </div>

        {!compact && onSelectStep ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 z-20 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#fffaf0] bg-gradient-to-br from-[#f4c766] to-[#cf4e19] shadow-[0_3px_10px_rgba(229,114,53,0.5)] transition-[left] duration-150 ease-out"
            style={{ left: `calc(${Math.max(2.5, Math.min(97.5, rawPct))}%)` }}
          />
        ) : null}

        {onSelectStep ? (
          <input
            type="range"
            min={1}
            max={total}
            value={clamped}
            aria-label="हवन पाठ शब्द स्लाइडर (1 से 120)"
            onChange={(e) => onSelectStep(Number(e.target.value))}
            className="absolute inset-0 z-30 h-full w-full cursor-pointer opacity-0"
          />
        ) : null}
      </div>

      {!compact ? (
        <div className="flex items-center justify-between text-[11px] font-medium tabular-nums text-muted">
          <span>1</span>
          <span>{total}</span>
        </div>
      ) : null}
    </div>
  );
}

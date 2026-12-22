/**
 * Ultra-clean, modern minimalist 1–120 Havan progress bar.
 * Renders only the sleek glossy gradient track (and smooth tactile thumb when interactive).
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
    <div className="relative flex w-full items-center py-1">
      <div
        className={`relative w-full overflow-hidden rounded-full bg-surface-2/85 ring-1 ring-line/55 ${
          compact ? "h-2" : "h-2.5"
        }`}
      >
        <div
          className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#d44f1a] via-[#ef7e36] to-[#f4c766] shadow-[0_0_12px_rgba(239,126,54,0.45)] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ width: `${fillPct}%` }}
        >
          <span aria-hidden="true" className="progress-shimmer pointer-events-none absolute inset-0" />
        </div>
      </div>

      {!compact && onSelectStep ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 z-20 size-4.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-gradient-to-br from-[#f4c766] to-[#cf4e19] shadow-[0_2px_10px_rgba(229,114,53,0.55)] transition-[left] duration-150 ease-out"
          style={{ left: `calc(${Math.max(2, Math.min(98, rawPct))}%)` }}
        />
      ) : null}

      {onSelectStep ? (
        <input
          type="range"
          min={1}
          max={total}
          value={clamped}
          aria-label="हवन पाठ प्रगति स्लाइडर"
          onChange={(e) => onSelectStep(Number(e.target.value))}
          className="absolute inset-0 z-30 h-full w-full cursor-pointer opacity-0"
        />
      ) : null}
    </div>
  );
}

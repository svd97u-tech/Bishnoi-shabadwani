import { Check } from "lucide-react";

const MILESTONES = [1, 30, 60, 90, 120] as const;

/**
 * Interactive 1–120 Havan progress scrubber & milestone jumper.
 * Rewritten for crisp zero-repetition rendering on 6.3"–6.78" mobile screens.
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
  const displayPct = Math.round((clamped / total) * 100);
  const remaining = Math.max(0, total - clamped);

  return (
    <div className="w-full space-y-2.5">
      {/* Sleek modern interactive scrubber track */}
      <div className="relative flex items-center py-1">
        <div
          className={`relative w-full overflow-hidden rounded-full bg-surface-2/90 p-[2px] shadow-[inset_0_1px_2px_rgba(0,0,0,0.2)] ring-1 ring-line/65 ${
            compact ? "h-2.5" : "h-3.5"
          }`}
        >
          {[25, 50, 75].map((mark) => (
            <span
              key={mark}
              aria-hidden="true"
              className="pointer-events-none absolute top-0.5 bottom-0.5 z-10 w-[1.5px] rounded-full bg-fg/14"
              style={{ left: `${mark}%` }}
            />
          ))}

          <div
            className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#d4521c] via-[#f07d35] to-[#f4c766] shadow-[0_0_10px_rgba(240,125,53,0.45)] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: `${fillPct}%` }}
          >
            <span aria-hidden="true" className="progress-shimmer pointer-events-none absolute inset-0" />
          </div>
        </div>

        {!compact && onSelectStep ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 z-20 size-5.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#fffaf0] bg-gradient-to-br from-[#f4c766] to-[#cf4e19] shadow-[0_3px_12px_rgba(229,114,53,0.55)] transition-[left] duration-150 ease-out"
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

      {compact ? (
        <div className="flex items-center justify-between text-[10px] font-medium tabular-nums text-muted">
          <span className="rounded-full bg-surface-2/80 px-2 py-0.5 text-fg/80 ring-1 ring-line/50">
            {displayPct}% पूर्ण
          </span>
          <span className="text-fg/85">
            {remaining === 0 ? "हवन पाठ पूर्ण ✓" : `${remaining} शब्द शेष`}
          </span>
          <span>लक्ष्य · {total}</span>
        </div>
      ) : (
        <div className="grid grid-cols-5 gap-1.5 text-[11px] font-medium tabular-nums">
          {MILESTONES.map((m) => {
            const reached = clamped >= m;
            const isCurrent = clamped === m;
            const label = m === 1 ? "1" : m === 120 ? "120 ✓" : `${m}`;
            const cls = isCurrent
              ? "bg-gradient-to-r from-[#d4521c] to-[#ef8a3a] font-semibold text-white shadow-sm ring-1 ring-gold/55"
              : m === 120 && reached
                ? "bg-good/15 font-semibold text-good ring-1 ring-good/35"
                : reached
                  ? "bg-gold/16 font-semibold text-gold ring-1 ring-gold/35"
                  : "bg-surface-2/75 text-muted ring-1 ring-line/55 hover:bg-surface-2 hover:text-fg";
            return onSelectStep ? (
              <button
                key={m}
                type="button"
                onClick={() => onSelectStep(m)}
                className={`inline-flex items-center justify-center gap-0.5 rounded-full py-1.5 transition-all duration-150 active:scale-95 ${cls}`}
              >
                {reached && !isCurrent && m !== 120 ? <Check className="size-2.5 shrink-0" /> : null}
                <span>{label}</span>
              </button>
            ) : (
              <span
                key={m}
                className={`inline-flex items-center justify-center gap-0.5 rounded-full py-1.5 ${cls}`}
              >
                {reached && !isCurrent && m !== 120 ? <Check className="size-2.5 shrink-0" /> : null}
                <span>{label}</span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

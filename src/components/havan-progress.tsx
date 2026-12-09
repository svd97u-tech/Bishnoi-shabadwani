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
  const fillPct = clamped === 1 ? 3 : Math.max(3, Math.min(100, (clamped / total) * 100));
  const remaining = Math.max(0, total - clamped);

  return (
    <div className="w-full space-y-2">
      {/* Interactive Scrubbing Track */}
      <div className="relative flex items-center py-1">
        <div
          className={`relative w-full overflow-hidden rounded-full bg-surface-2 p-[2px] ring-1 ring-line/80 ${
            compact ? "h-2.5" : "h-3.5"
          }`}
        >
          {[25, 50, 75].map((mark) => (
            <span
              key={mark}
              aria-hidden="true"
              className="pointer-events-none absolute top-0.5 bottom-0.5 z-10 w-[1.5px] rounded-full bg-fg/15"
              style={{ left: `${mark}%` }}
            />
          ))}

          <div
            className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#d44f1a] via-[#ef7a36] to-[#f3c35f] transition-[width] duration-150 ease-out"
            style={{ width: `${fillPct}%` }}
          >
            <span aria-hidden="true" className="progress-shimmer pointer-events-none absolute inset-0" />
          </div>
        </div>

        {!compact && onSelectStep ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 z-20 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-gradient-to-br from-[#f3c35f] to-[#d44f1a] shadow-[0_2px_8px_rgba(229,114,53,0.45)] transition-[left] duration-100"
            style={{ left: `calc(${Math.max(2, Math.min(98, rawPct))}%)` }}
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
          <span>प्रारंभ · 1</span>
          <span className="text-fg/85">
            {remaining === 0 ? "हवन पाठ पूर्ण ✓" : `${remaining} शब्द बाकी`}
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
              ? "bg-accent font-semibold text-accent-fg shadow-xs ring-1 ring-gold/45"
              : m === 120 && reached
                ? "bg-good/15 font-semibold text-good ring-1 ring-good/35"
                : reached
                  ? "bg-gold/16 font-semibold text-gold ring-1 ring-gold/35"
                  : "bg-surface-2/85 text-muted ring-1 ring-line/60 hover:text-fg";
            return onSelectStep ? (
              <button
                key={m}
                type="button"
                onClick={() => onSelectStep(m)}
                className={`inline-flex items-center justify-center gap-0.5 rounded-xl py-1.5 transition-transform active:scale-95 ${cls}`}
              >
                {reached && !isCurrent && m !== 120 ? <Check className="size-2.5 shrink-0" /> : null}
                <span>{label}</span>
              </button>
            ) : (
              <span
                key={m}
                className={`inline-flex items-center justify-center gap-0.5 rounded-xl py-1.5 ${cls}`}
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

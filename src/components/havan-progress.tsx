const MILESTONES = [30, 60, 90, 120] as const;

export function HavanProgressTrack({
  current,
  total = 120,
  compact = false,
}: {
  current: number;
  total?: number;
  compact?: boolean;
}) {
  const clamped = Math.max(1, Math.min(total, current));
  const pct = Math.round((clamped / total) * 100);
  const remaining = Math.max(0, total - clamped);

  return (
    <div className="w-full">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-medium tabular-nums">
        <span className="inline-flex items-center gap-1.5 text-fg/90">
          <span className="inline-block size-2 rounded-full bg-gold shadow-[0_0_8px_var(--color-gold)]" />
          <span>
            शब्द <strong className="font-bold text-fg">{clamped}</strong> / {total}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="text-muted">
            {remaining === 0 ? "पूर्ण पाठ ✓" : `शेष ${remaining} शब्द`}
          </span>
          <span className="rounded-full bg-accent/18 px-2 py-0.5 font-bold text-accent ring-1 ring-accent/25">
            {pct}%
          </span>
        </span>
      </div>

      <div
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={clamped}
        aria-label="शब्दवाणी हवन पाठ प्रगति"
        className={`relative w-full overflow-hidden rounded-full bg-bg/80 p-0.5 shadow-inner ring-1 ring-line/65 ${
          compact ? "h-3" : "h-3.5"
        }`}
      >
        {/* Milestone ticks */}
        {[25, 50, 75].map((mark) => (
          <span
            key={mark}
            aria-hidden="true"
            className="pointer-events-none absolute top-0.5 bottom-0.5 z-10 w-px bg-line/70"
            style={{ left: `${mark}%` }}
          />
        ))}

        {/* Luminous gradient bar */}
        <div
          className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#d95820] via-accent to-[#ffd373] transition-all duration-500 ease-out shadow-[0_0_14px_rgba(240,186,88,0.55)]"
          style={{ width: `${Math.max(4, pct)}%` }}
        >
          <span aria-hidden="true" className="progress-shimmer pointer-events-none absolute inset-0" />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-0.5 size-2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_8px_#fff]"
          />
        </div>
      </div>

      {!compact ? (
        <div className="mt-1.5 flex items-center justify-between text-[10px] font-medium tabular-nums text-muted">
          <span>प्रारंभ</span>
          {MILESTONES.map((m) => (
            <span
              key={m}
              className={
                clamped >= m
                  ? m === 120
                    ? "font-semibold text-good"
                    : "font-semibold text-gold"
                  : ""
              }
            >
              {m === 120 ? "120 पूर्ण" : m}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

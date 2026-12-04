import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  formatIstDate,
  formatIstTime,
  hinduMonthCalendar,
  istDateKey,
  istParts,
  VAAR_SHORT,
  type CalendarCell,
  type City,
  type HinduDayInfo,
} from "@/lib/panchang";

export function PanchangAngasGrid({
  info,
  compact = false,
}: {
  info: HinduDayInfo;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "mt-3 space-y-2" : "mt-4 space-y-2.5"}>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl bg-surface-2/70 px-3 py-2.5">
          <p className="text-xs text-muted">तिथि</p>
          <p className="mt-0.5 font-medium text-fg">{info.tithiName}</p>
          {info.tithiStart || info.tithiEnd ? (
            <p className="mt-0.5 text-xs tabular-nums text-muted">
              {info.tithiStart ? `${formatIstTime(info.tithiStart)} से ` : ""}
              {info.tithiEnd ? `${formatIstTime(info.tithiEnd)} तक` : ""}
            </p>
          ) : null}
        </div>
        <div className="rounded-xl bg-surface-2/70 px-3 py-2.5">
          <p className="text-xs text-muted">नक्षत्र</p>
          <p className="mt-0.5 font-medium text-fg">{info.nakshatra}</p>
          {info.nakshatraEnd ? (
            <p className="mt-0.5 text-xs tabular-nums text-muted">
              {formatIstTime(info.nakshatraEnd)} तक
            </p>
          ) : null}
        </div>
        <div className="rounded-xl bg-surface-2/70 px-3 py-2.5">
          <p className="text-xs text-muted">योग / करण</p>
          <p className="mt-0.5 font-medium text-fg">
            {info.yoga} · {info.karana}
          </p>
        </div>
        <div className="rounded-xl bg-surface-2/70 px-3 py-2.5">
          <p className="text-xs text-muted">सूर्य / चंद्र राशि</p>
          <p className="mt-0.5 font-medium text-fg">
            {info.rashiSun} / {info.rashiMoon}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl bg-good/10 px-3 py-2">
          <p className="font-medium text-good">अभिजित मुहूर्त</p>
          <p className="mt-0.5 tabular-nums text-fg">
            {info.abhijitMuhurat
              ? `${formatIstTime(info.abhijitMuhurat.start)} – ${formatIstTime(info.abhijitMuhurat.end)}`
              : "बुधवार को वर्जित"}
          </p>
        </div>
        <div className="rounded-xl bg-bad/10 px-3 py-2">
          <p className="font-medium text-bad">राहुकाल</p>
          <p className="mt-0.5 tabular-nums text-fg">
            {formatIstTime(info.rahuKaal.start)} – {formatIstTime(info.rahuKaal.end)}
          </p>
        </div>
      </div>
    </div>
  );
}

export function HinduCalendarWidget({
  now,
  city,
  showEvents = true,
  embedded = false,
}: {
  now: Date;
  city: City;
  showEvents?: boolean;
  embedded?: boolean;
}) {
  const [viewYm, setViewYm] = useState<{ y: number; m: number }>(() => {
    const p = istParts(now);
    return { y: p.y, m: p.m };
  });
  const [selectedKey, setSelectedKey] = useState<string>(() => istDateKey(now));
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const p = istParts(now);
    setViewYm((prev) => prev ?? { y: p.y, m: p.m });
  }, [now]);

  const calendar = useMemo(
    () => hinduMonthCalendar(viewYm.y, viewYm.m, city, now),
    [viewYm.y, viewYm.m, city, now],
  );

  const selectedCell: CalendarCell | null = useMemo(() => {
    return (
      calendar.cells.find((c) => c.dateKey === selectedKey) ??
      calendar.cells.find((c) => c.isToday) ??
      calendar.cells[0] ??
      null
    );
  }, [calendar, selectedKey]);

  const shiftMonth = (delta: number) => {
    const total = viewYm.y * 12 + viewYm.m + delta;
    const nextY = Math.floor(total / 12);
    const nextM = ((total % 12) + 12) % 12;
    setViewYm({ y: nextY, m: nextM });
    const firstKey = `${nextY}-${String(nextM + 1).padStart(2, "0")}-01`;
    const todayKey = istDateKey(now);
    const todayInView = todayKey.startsWith(`${nextY}-${String(nextM + 1).padStart(2, "0")}`);
    setSelectedKey(todayInView ? todayKey : firstKey);
  };

  const jumpToday = () => {
    const p = istParts(now);
    setViewYm({ y: p.y, m: p.m });
    setSelectedKey(istDateKey(now));
  };

  return (
    <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-4">
      <div
        className={
          embedded
            ? "pt-3 lg:col-span-7"
            : "card-elevated mt-3 p-3 sm:p-4 lg:col-span-7"
        }
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) touchStart.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          const start = touchStart.current;
          const t = e.changedTouches[0];
          touchStart.current = null;
          if (!start || !t) return;
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          if (Math.abs(dx) > 55 && Math.abs(dy) < 45) {
            shiftMonth(dx < 0 ? 1 : -1);
          }
        }}
      >
        <div className="flex items-center justify-between gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="पिछला महीना"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-fg transition-transform hover:bg-line active:scale-95 sm:size-10"
          >
            <ChevronLeft className="size-4 sm:size-5" />
          </button>
          <div className="min-w-0 text-center">
            <p className="truncate font-serif text-lg text-fg sm:text-xl">{calendar.monthTitle}</p>
            <p className="truncate text-xs font-medium text-accent">{calendar.hinduSpan}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={jumpToday}
              className="min-h-8 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium text-accent transition-colors hover:bg-line sm:min-h-9 sm:px-3"
            >
              आज
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="अगला महीना"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-fg transition-transform hover:bg-line active:scale-95 sm:size-10"
            >
              <ChevronRight className="size-4 sm:size-5" />
            </button>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-7 gap-1 text-center">
          {VAAR_SHORT.map((day, idx) => (
            <div
              key={day}
              className={`py-1 text-xs font-semibold ${
                idx === 0 ? "text-accent" : "text-muted"
              }`}
            >
              {day}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: calendar.firstWeekday }).map((_, i) => (
            <div key={`empty-${i}`} className="h-12 sm:h-14" aria-hidden="true" />
          ))}
          {calendar.cells.map((cell) => {
            const isSelected = selectedCell?.dateKey === cell.dateKey;
            const isSun = cell.info.weekday === 0;
            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => setSelectedKey(cell.dateKey)}
                className={`relative flex h-12 flex-col items-center justify-center rounded-xl px-0.5 transition-all active:scale-95 sm:h-14 ${
                  isSelected
                    ? "bg-accent text-accent-fg shadow-sm"
                    : cell.isToday
                      ? "bg-accent/15 text-fg ring-1 ring-accent"
                      : cell.isAmavasya
                        ? "bg-surface-2 text-fg ring-1 ring-accent/45 hover:bg-surface-2"
                        : cell.isPurnima
                          ? "bg-surface-2 text-fg ring-1 ring-gold/50 hover:bg-surface-2"
                          : "hover:bg-surface-2/80"
                }`}
              >
                <span
                  className={`text-xs font-semibold leading-none tabular-nums sm:text-sm ${
                    isSelected ? "text-accent-fg" : isSun ? "text-accent" : "text-fg"
                  }`}
                >
                  {cell.day}
                </span>
                <span
                  className={`mt-1 truncate text-xs leading-none ${
                    isSelected
                      ? "text-accent-fg/90"
                      : cell.isAmavasya
                        ? "font-semibold text-accent"
                        : cell.isPurnima
                          ? "font-semibold text-gold"
                          : "text-muted"
                  }`}
                >
                  {cell.info.pakshaShort}
                  {cell.info.tithiShort}
                </span>
                {cell.isFestival && !isSelected ? (
                  <span
                    aria-hidden="true"
                    className={`absolute top-1 right-1 size-1.5 rounded-full ${
                      cell.isPurnima ? "bg-gold" : "bg-accent"
                    }`}
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-3 border-t border-line/60 pt-3 text-xs text-muted sm:gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-accent" />
            अमावस्या / एकादशी / व्रत
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-gold" />
            पूर्णिमा
          </span>
          <span>शु. = शुक्ल · कृ. = कृष्ण</span>
        </div>
      </div>

      <div className="lg:col-span-5">
        {selectedCell ? (
          <div
            className={
              embedded
                ? "mt-3 rounded-2xl bg-surface-2/50 p-3.5 shadow-[0_0_0_1px_var(--color-line)]"
                : "card-elevated mt-3 p-4"
            }
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-accent">
                  चयनित दिन · {formatIstDate(selectedCell.date)}
                </p>
                <h3 className="mt-1 font-serif text-xl text-fg">
                  {selectedCell.info.masa} {selectedCell.info.paksha}, {selectedCell.info.tithiName}
                </h3>
              </div>
              <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium text-gold">
                वि.सं. {selectedCell.info.vikramSamvat}
              </span>
            </div>

            {selectedCell.info.specialTag ? (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1 text-xs font-medium text-accent">
                <Sparkles className="size-3.5" />
                <span>{selectedCell.info.specialTag}</span>
              </p>
            ) : null}

            <PanchangAngasGrid info={selectedCell.info} compact />
          </div>
        ) : null}

        {showEvents && calendar.events.length > 0 ? (
          <div className="mt-4">
            <h3 className="font-serif text-lg text-fg">इस माह के व्रत व पर्व</h3>
            <ul
              className={
                embedded
                  ? "mt-2 divide-y divide-line/60 overflow-hidden rounded-2xl bg-surface-2/40 shadow-[0_0_0_1px_var(--color-line)]"
                  : "card-elevated mt-2.5 divide-y divide-line/70 overflow-hidden"
              }
            >
              {calendar.events.map((ev) => {
                const active = selectedCell?.dateKey === ev.dateKey;
                return (
                  <li key={ev.dateKey}>
                    <button
                      type="button"
                      onClick={() => setSelectedKey(ev.dateKey)}
                      className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-surface-2/60 ${
                        active ? "bg-accent/10" : ""
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-accent/12 text-xs font-semibold tabular-nums text-accent">
                          {ev.day}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-fg">
                            {ev.info.specialTag}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {ev.info.vaar} · {ev.info.masa} {ev.info.paksha} {ev.info.tithiName}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="size-4 shrink-0 text-muted" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}

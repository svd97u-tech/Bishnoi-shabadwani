import { AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, Clock, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  choghadiyaForCivilDay,
  formatIstDate,
  formatIstDay,
  formatIstTime,
  hinduMonthCalendar,
  istDateKey,
  istMidnight,
  istParts,
  kindLabel,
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
  onSelectDate,
}: {
  now: Date;
  city: City;
  showEvents?: boolean;
  embedded?: boolean;
  onSelectDate?: (date: Date) => void;
}) {
  const [viewYm, setViewYm] = useState<{ y: number; m: number }>(() => {
    const p = istParts(now);
    return { y: p.y, m: p.m };
  });
  const [selectedKey, setSelectedKey] = useState<string>(() => istDateKey(now));
  const [eventsExpanded, setEventsExpanded] = useState(false);
  const [dayDetailsOpen, setDayDetailsOpen] = useState(false);
  const [dayChoghaOpen, setDayChoghaOpen] = useState(false);
  const [dayChoghaPhase, setDayChoghaPhase] = useState<"दिन" | "रात">("दिन");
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
    <div className="space-y-3">
      <div
        className={embedded ? "pt-3" : "card-elevated mt-3 p-3.5 sm:p-4"}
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

        <div className="mt-3 grid grid-cols-7 gap-1 text-center">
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

        <div className="mt-1 grid grid-cols-7 gap-1 md:gap-1.5">
          {Array.from({ length: calendar.firstWeekday }).map((_, i) => (
            <div key={`empty-${i}`} className="h-11 sm:h-13 md:h-16" aria-hidden="true" />
          ))}
          {calendar.cells.map((cell) => {
            const isSelected = selectedCell?.dateKey === cell.dateKey;
            const isSun = cell.info.weekday === 0;
            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => {
                  setSelectedKey(cell.dateKey);
                  onSelectDate?.(cell.date);
                }}
                className={`relative flex h-11 flex-col items-center justify-center rounded-xl px-0.5 transition-all active:scale-95 sm:h-13 md:h-16 ${
                  isSelected
                    ? "bg-accent text-accent-fg shadow-sm"
                    : cell.isToday
                      ? "bg-accent/15 text-fg ring-1 ring-accent"
                      : cell.isHoliday
                        ? "bg-good/10 text-fg ring-1 ring-good/40 hover:bg-good/16"
                        : cell.isAmavasya
                          ? "bg-surface-2 text-fg ring-1 ring-accent/45 hover:bg-surface-2"
                          : cell.isPurnima
                            ? "bg-surface-2 text-fg ring-1 ring-gold/50 hover:bg-surface-2"
                            : "hover:bg-surface-2/80"
                }`}
              >
                <span
                  className={`text-xs font-semibold leading-none tabular-nums sm:text-sm md:text-base ${
                    isSelected
                      ? "text-accent-fg"
                      : cell.isHoliday || isSun
                        ? "text-good"
                        : "text-fg"
                  }`}
                >
                  {cell.day}
                </span>
                <span
                  className={`mt-1 truncate text-[10px] leading-none sm:text-[11px] ${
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
                {(cell.isFestival || cell.isHoliday) && !isSelected ? (
                  <span
                    aria-hidden="true"
                    className={`absolute top-1 right-1 size-1.5 rounded-full ${
                      cell.isHoliday ? "bg-good" : cell.isPurnima ? "bg-gold" : "bg-accent"
                    }`}
                  />
                ) : null}
                {cell.isVichhudo && !isSelected ? (
                  <span
                    aria-hidden="true"
                    title="विदर / बिछुड़ो"
                    className="absolute top-1 left-1 size-1.5 rounded-full bg-purple-500"
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5 border-t border-line/60 pt-2.5 text-[11px] text-muted sm:gap-3.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-accent" />
            अमावस्या / एकादशी / व्रत
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-gold" />
            पूर्णिमा
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-good" />
            सरकारी अवकाश
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-purple-500" />
            विदर (बिछुड़ो)
          </span>
          <span>शु. = शुक्ल · कृ. = कृष्ण</span>
        </div>

        {/* Show Vidar notice inside Calendar box ONLY when active today or starting tomorrow/day-after */}
        {(() => {
          const alertVidar = calendar.vichhudoPeriods.filter(
            (vp) => vp.isActiveToday || (vp.daysUntilStart >= 0 && vp.daysUntilStart <= 2),
          );
          if (alertVidar.length === 0) return null;
          return (
            <div className="mt-2 border-t border-line/40 pt-2">
              <ul className="space-y-1">
                {alertVidar.map((vp) => {
                  const statusLabel = vp.isActiveToday
                    ? "अभी चल रहा है"
                    : vp.daysUntilStart === 0
                      ? "आज से"
                      : vp.daysUntilStart === 1
                        ? "कल से"
                        : "परसों से";
                  return (
                    <li
                      key={vp.key}
                      className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl bg-purple-500/8 px-2.5 py-1.5 text-[11px] text-fg"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedKey(vp.startDateKey)}
                        className="inline-flex flex-wrap items-center gap-1 text-left hover:underline"
                      >
                        <span
                          className="size-1.5 shrink-0 rounded-full bg-purple-500"
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-purple-700 dark:text-purple-300">
                          विदर:
                        </span>
                        <span className="font-medium">
                          {formatIstDay(vp.start)} ({formatIstTime(vp.start)})
                        </span>
                        <span className="text-muted">–</span>
                        <span className="font-medium">
                          {formatIstDay(vp.end)} ({formatIstTime(vp.end)})
                        </span>
                      </button>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          vp.isActiveToday
                            ? "bg-purple-500 text-white"
                            : "bg-surface/90 px-2 text-purple-700 ring-1 ring-purple-500/25 dark:text-purple-300"
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })()}
      </div>

      {selectedCell ? (
        <div
          className={
            embedded
              ? "rounded-2xl bg-surface-2/50 p-3.5 shadow-[0_0_0_1px_var(--color-line)]"
              : "card-elevated p-3.5 sm:p-4"
          }
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-accent">
                चयनित दिन · {formatIstDate(selectedCell.date)}
              </p>
              <h3 className="mt-0.5 font-serif text-lg text-fg sm:text-xl">
                {selectedCell.info.masa} {selectedCell.info.paksha}, {selectedCell.info.tithiName}
              </h3>
              <p className="mt-1 text-xs text-muted">
                नक्षत्र: <span className="text-fg">{selectedCell.info.nakshatra}</span> · योग:{" "}
                <span className="text-fg">{selectedCell.info.yoga}</span>
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-gold">
                वि.सं. {selectedCell.info.vikramSamvat}
              </span>
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setDayChoghaOpen((v) => !v)}
                  aria-expanded={dayChoghaOpen}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 transition-colors ${
                    dayChoghaOpen
                      ? "bg-accent text-accent-fg ring-accent"
                      : "bg-surface-2 text-muted ring-line/70 hover:text-fg"
                  }`}
                >
                  <Clock className="size-3" />
                  <span>चौघड़िए</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDayDetailsOpen((v) => !v)}
                  aria-expanded={dayDetailsOpen}
                  className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-muted ring-1 ring-line/70 transition-colors hover:text-fg"
                >
                  <span>{dayDetailsOpen ? "कम देखें" : "पूरा पंचांग"}</span>
                  <ChevronDown
                    className={`size-3 transition-transform duration-200 ${
                      dayDetailsOpen ? "rotate-180 text-accent" : ""
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {selectedCell.info.govtHoliday ? (
              <p className="inline-flex items-center gap-1.5 rounded-full bg-good/15 px-3 py-1 text-xs font-semibold text-good ring-1 ring-good/30">
                <span>🇮🇳 {selectedCell.info.govtHoliday}</span>
              </p>
            ) : null}
            {selectedCell.info.specialTag ? (
              <p className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1 text-xs font-medium text-accent">
                <Sparkles className="size-3.5" />
                <span>{selectedCell.info.specialTag}</span>
              </p>
            ) : null}
            {selectedCell.info.isVichhudo && selectedCell.dateKey !== istDateKey(now) ? (
              <p className="inline-flex items-center gap-1.5 rounded-full bg-purple-500/14 px-3 py-1 text-xs font-medium text-purple-600 ring-1 ring-purple-500/30 dark:text-purple-300">
                <AlertTriangle className="size-3.5 shrink-0" />
                <span>
                  विदर (बिछुड़ो)
                  {selectedCell.info.vichhudoWindow?.start && selectedCell.info.vichhudoWindow?.end
                    ? ` · ${formatIstDay(selectedCell.info.vichhudoWindow.start)} (${formatIstTime(
                        selectedCell.info.vichhudoWindow.start,
                      )}) से ${formatIstDay(selectedCell.info.vichhudoWindow.end)} (${formatIstTime(
                        selectedCell.info.vichhudoWindow.end,
                      )})`
                    : ""}
                </span>
              </p>
            ) : null}
          </div>

          {dayDetailsOpen ? <PanchangAngasGrid info={selectedCell.info} compact /> : null}

          {dayChoghaOpen ? (
            <div className="mt-3 space-y-2 border-t border-line/60 pt-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-accent">
                  चयनित दिन के चौघड़िए ({formatIstDay(selectedCell.date)})
                </span>
                <div className="inline-flex rounded-full bg-surface-2 p-0.5">
                  {(["दिन", "रात"] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setDayChoghaPhase(p)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                        dayChoghaPhase === p ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"
                      }`}
                    >
                      {p === "रात" ? "रात्रि" : "दिन"}
                    </button>
                  ))}
                </div>
              </div>
              {(() => {
                const { daySlots, nightSlots } = choghadiyaForCivilDay(selectedCell.date, city);
                const list = dayChoghaPhase === "दिन" ? daySlots : nightSlots;
                return (
                  <ul className="grid grid-cols-2 gap-1.5">
                    {list.map((slot) => (
                      <li
                        key={`${slot.phase}-${slot.start.toISOString()}`}
                        className="rounded-xl bg-surface-2/70 p-2 ring-1 ring-line/60"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-serif text-xs font-semibold text-fg">{slot.name}</span>
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${
                              slot.kind === "shubh"
                                ? "bg-good/15 text-good"
                                : slot.kind === "madhyam"
                                  ? "bg-warn/15 text-warn"
                                  : "bg-bad/15 text-bad"
                            }`}
                          >
                            {kindLabel(slot.kind)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10px] tabular-nums text-muted">
                          {formatIstTime(slot.start, city.timeZone)} –{" "}
                          {formatIstTime(slot.end, city.timeZone)}
                        </p>
                      </li>
                    ))}
                  </ul>
                );
              })()}
            </div>
          ) : null}
        </div>
      ) : null}

      {showEvents && calendar.events.length > 0 ? (
        <div>
          <button
            type="button"
            onClick={() => setEventsExpanded((v) => !v)}
            aria-expanded={eventsExpanded}
            className={
              embedded
                ? "flex w-full items-center justify-between gap-2.5 rounded-2xl bg-surface-2/55 px-3.5 py-2.5 text-left shadow-[0_0_0_1px_var(--color-line)] transition-colors hover:bg-surface-2"
                : "card-elevated flex w-full items-center justify-between gap-2.5 px-4 py-3 text-left transition-colors hover:bg-surface-2/60"
            }
          >
            <div className="flex min-w-0 items-center gap-2">
              <h3 className="font-serif text-base font-medium text-fg sm:text-lg">
                इस माह के व्रत, पर्व व सरकारी अवकाश
              </h3>
              <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-accent">
                {calendar.events.length}
              </span>
            </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-muted">
              <span>{eventsExpanded ? "छुपाएँ" : "देखें"}</span>
              <ChevronDown
                className={`size-4 transition-transform duration-200 ${
                  eventsExpanded ? "rotate-180 text-accent" : ""
                }`}
              />
            </span>
          </button>

          {eventsExpanded ? (
            <ul
              className={
                embedded
                  ? "mt-2 divide-y divide-line/60 overflow-hidden rounded-2xl bg-surface-2/40 shadow-[0_0_0_1px_var(--color-line)]"
                  : "card-elevated mt-2 divide-y divide-line/70 overflow-hidden"
              }
            >
              {(() => {
                const todayMid = istMidnight(now).getTime();
                return calendar.events.map((ev) => {
                  const active = selectedCell?.dateKey === ev.dateKey;
                  const shortDate = new Intl.DateTimeFormat("hi-IN", {
                    day: "numeric",
                    month: "short",
                    timeZone: "Asia/Kolkata",
                  }).format(ev.date);
                  const diffDays = Math.round(
                    (istMidnight(ev.date).getTime() - todayMid) / 86400000,
                  );
                  const daysBadge =
                    diffDays === 0
                      ? "आज"
                      : diffDays === 1
                        ? "कल"
                        : diffDays > 1
                          ? `${diffDays} दिन बाद`
                          : diffDays === -1
                            ? "कल बीता"
                            : `${Math.abs(diffDays)} दिन पहले`;
                  const badgeClass =
                    diffDays === 0
                      ? "bg-good/15 text-good ring-1 ring-good/35"
                      : diffDays > 0
                        ? "bg-accent/14 text-accent ring-1 ring-accent/30"
                        : "bg-surface-2 text-muted ring-1 ring-line/60";
                  return (
                    <li key={ev.dateKey}>
                      <button
                        type="button"
                        onClick={() => setSelectedKey(ev.dateKey)}
                        className={`flex w-full items-center justify-between gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-surface-2/60 ${
                          active ? "bg-accent/10" : ""
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="inline-flex min-w-[4.5rem] shrink-0 flex-col items-center justify-center rounded-xl bg-accent/14 px-2 py-1 text-center">
                            <span className="text-xs font-bold leading-tight tabular-nums text-accent">
                              {shortDate}
                            </span>
                            <span className="text-[10px] leading-tight text-muted">
                              {ev.info.vaar.replace("वार", "")}
                            </span>
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-fg">
                              {ev.info.govtHoliday && ev.info.specialTag
                                ? `${ev.info.specialTag} · ${ev.info.govtHoliday}`
                                : ev.info.govtHoliday || ev.info.specialTag}
                            </p>
                            <p className="truncate text-xs text-muted">
                              {ev.info.masa} {ev.info.paksha} {ev.info.tithiName}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${badgeClass}`}
                          >
                            {daysBadge}
                          </span>
                          <ChevronRight className="size-4 text-muted" />
                        </div>
                      </button>
                    </li>
                  );
                });
              })()}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

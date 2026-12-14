import { createFileRoute } from "@tanstack/react-router";
import {
  AlertTriangle,
  CalendarDays,
  ChevronDown,
  Clock,
  MapPin,
  MoonStar,
  Sparkles,
  Sunrise,
  Sunset,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CityPickerCard, useSelectedCity } from "@/components/city-picker";
import { HinduCalendarWidget, PanchangAngasGrid } from "@/components/hindu-calendar";
import { PageHeader } from "@/components/reader";
import {
  choghadiya,
  choghadiyaForCivilDay,
  findNextMelaOccurrence,
  formatIstDate,
  formatIstDay,
  formatIstTime,
  formatMelaCountdown,
  hinduDayInfo,
  istDateKey,
  kindLabel,
  melas,
  recentAndUpcomingAmavasya,
  vichhudoStatusAt,
  type Amavasya,
  type ChoghaKind,
  type Slot,
} from "@/lib/panchang";

export const Route = createFileRoute("/panchang")({
  head: () => ({ meta: [{ title: "हिन्दू पंचांग · बिश्नोई शब्दवाणी" }] }),
  component: PanchangPage,
});

function kindBadgeClass(kind: ChoghaKind): string {
  if (kind === "shubh") return "bg-good/15 text-good";
  if (kind === "madhyam") return "bg-warn/15 text-warn";
  return "bg-bad/15 text-bad";
}

function kindDotClass(kind: ChoghaKind): string {
  if (kind === "shubh") return "bg-good";
  if (kind === "madhyam") return "bg-warn";
  return "bg-bad";
}

function kindBarGradient(kind: ChoghaKind): string {
  if (kind === "shubh") return "bg-gradient-to-r from-[#16a34a] via-[#22c55e] to-[#4ade80]";
  if (kind === "madhyam") return "bg-gradient-to-r from-[#d97706] via-[#f59e0b] to-[#fbbf24]";
  return "bg-gradient-to-r from-[#dc2626] via-[#ef4444] to-[#fb7185]";
}

function PanchangPage() {
  const [now, setNow] = useState<Date | null>(null);

  const { city } = useSelectedCity();
  const [detailTab, setDetailTab] = useState<"minimal" | "angas" | "choghadiya">("minimal");
  const [choghaPhase, setChoghaPhase] = useState<"दिन" | "रात" | null>(null);
  const [selectedChoghaDate, setSelectedChoghaDate] = useState<Date | null>(null);
  const [allAmavasyaOpen, setAllAmavasyaOpen] = useState(false);
  const [melasOpen, setMelasOpen] = useState(false);

  useEffect(() => {
    setNow(new Date());
    const t = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(t);
  }, []);

  const todayInfo = useMemo(() => (now ? hinduDayInfo(now, city) : null), [now, city]);
  const vichhudoNow = useMemo(() => (now ? vichhudoStatusAt(now) : null), [now]);
  const board = now ? choghadiya(now, city) : null;
  const moons = now ? recentAndUpcomingAmavasya(now, 2, 6) : [];
  const sortedMelas = useMemo(() => {
    if (!now) return [];
    return melas
      .map((m) => ({
        ...m,
        next: findNextMelaOccurrence(now, m.targets),
      }))
      .sort((a, b) => (a.next?.daysLeft ?? 999) - (b.next?.daysLeft ?? 999));
  }, [now]);

  const targetChoghaDate = selectedChoghaDate ?? now;
  const isTodayChogha = Boolean(now && targetChoghaDate && istDateKey(targetChoghaDate) === istDateKey(now));
  const customChoghaBoard = useMemo(
    () => (targetChoghaDate ? choghadiyaForCivilDay(targetChoghaDate, city) : null),
    [targetChoghaDate, city],
  );

  const slotPct =
    now && board?.current
      ? Math.min(
          100,
          Math.max(
            0,
            ((now.getTime() - board.current.start.getTime()) /
              Math.max(1, board.current.end.getTime() - board.current.start.getTime())) *
              100,
          ),
        )
      : 0;

  const currentIdx = board?.current ? board.slots.indexOf(board.current) : -1;
  const nextSlot = currentIdx >= 0 ? (board?.slots[currentIdx + 1] ?? null) : null;
  const remainingMinutes =
    now && board?.current
      ? Math.max(1, Math.ceil((board.current.end.getTime() - now.getTime()) / 60000))
      : null;
  const activePhase: "दिन" | "रात" =
    choghaPhase ?? (isTodayChogha && board?.current?.phase === "रात" ? "रात" : "दिन");
  const phaseSlots = customChoghaBoard
    ? activePhase === "दिन"
      ? customChoghaBoard.daySlots
      : customChoghaBoard.nightSlots
    : [];

  return (
    <main className="fade-up mx-auto w-full max-w-lg pb-12">
      <PageHeader
        backTo="/"
        title="हिन्दू पंचांग"
        subtitle="तिथि, कैलेंडर, चौघड़िया व अमावस्या"
      />

      <div className="space-y-4 px-3 pt-3 sm:px-4">
        {/* Shared Minimal Collapsible City Search & Selector */}
        <CityPickerCard />

        {/* Minimal Today's Panchang + Live Choghadiya Card */}
        <section className="card-elevated overflow-hidden border border-gold/20 p-4">
          {todayInfo && now ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                  <Sparkles className="size-3" />
                  आज का पंचांग · {city.name}
                </span>
                <span className="text-[11px] font-medium text-gold">
                  वि.सं. {todayInfo.vikramSamvat} · शक {todayInfo.shakaSamvat}
                </span>
              </div>

              <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-serif text-xl leading-snug text-fg sm:text-2xl">
                    {todayInfo.masa} {todayInfo.paksha}, {todayInfo.tithiName}
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">{formatIstDate(now)}</p>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-muted">
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface-2/80 px-2.5 py-1 tabular-nums text-fg">
                    <Sunrise className="size-3 text-gold" />
                    {formatIstTime(todayInfo.sunrise, city.timeZone)}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface-2/80 px-2.5 py-1 tabular-nums text-fg">
                    <Sunset className="size-3 text-accent" />
                    {formatIstTime(todayInfo.sunset, city.timeZone)}
                  </span>
                </div>
              </div>

              {todayInfo.specialTag || vichhudoNow?.active ? (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {todayInfo.specialTag ? (
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] font-medium text-gold">
                      <MoonStar className="size-3" />
                      <span>{todayInfo.specialTag}</span>
                    </div>
                  ) : null}
                  {vichhudoNow?.active ? (
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-purple-500/15 px-2.5 py-0.5 text-[11px] font-medium text-purple-700 ring-1 ring-purple-500/30 dark:text-purple-300">
                      <AlertTriangle className="size-3" />
                      <span>
                        विदर (बिछुड़ो) अभी चल रहा है
                        {vichhudoNow.end
                          ? ` · ${formatIstDay(vichhudoNow.end)} (${formatIstTime(vichhudoNow.end)}) तक`
                          : ""}
                      </span>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Modern Progress Bar Live Choghadiya Card */}
              <div className="mt-3 rounded-2xl border border-gold/25 bg-gradient-to-br from-surface-2/85 via-surface-2/60 to-surface p-3.5 shadow-xs">
                {board?.current ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`grid size-7 shrink-0 place-items-center rounded-xl ${kindBadgeClass(board.current.kind)}`}
                        >
                          <Clock className="size-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-serif text-sm font-bold text-fg">
                              {board.current.name} चौघड़िया
                            </span>
                            <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-muted ring-1 ring-line/60">
                              {board.current.phase}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${kindBadgeClass(board.current.kind)}`}
                            >
                              {kindLabel(board.current.kind)}
                            </span>
                          </div>
                        </div>
                      </div>
                      {remainingMinutes !== null ? (
                        <span className="shrink-0 rounded-full bg-accent/14 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-accent ring-1 ring-accent/25">
                          {remainingMinutes} मि शेष
                        </span>
                      ) : null}
                    </div>

                    <div className="relative mt-3 flex items-center">
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface ring-1 ring-line/60">
                        <div
                          className={`progress-shimmer relative h-full rounded-full transition-all duration-300 ${kindBarGradient(board.current.kind)}`}
                          style={{ width: `${Math.max(4, Math.round(slotPct))}%` }}
                        />
                      </div>
                      <span
                        aria-hidden="true"
                        className={`absolute size-4 -translate-x-1/2 rounded-full border-2 border-surface shadow-sm transition-all duration-300 ${kindDotClass(board.current.kind)}`}
                        style={{ left: `${Math.min(97, Math.max(4, Math.round(slotPct)))}%` }}
                      />
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                      <span className="font-medium tabular-nums text-fg/85">
                        {formatIstTime(board.current.start, city.timeZone)} –{" "}
                        {formatIstTime(board.current.end, city.timeZone)}{" "}
                        <span className="text-muted">({Math.round(slotPct)}%)</span>
                      </span>
                      {nextSlot ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-surface/90 px-2.5 py-0.5 ring-1 ring-line/50">
                          <span>अगला:</span>
                          <span className={`size-1.5 rounded-full ${kindDotClass(nextSlot.kind)}`} />
                          <strong className="font-semibold text-fg">{nextSlot.name}</strong>
                          <span className="tabular-nums">
                            ({formatIstTime(nextSlot.start, city.timeZone)})
                          </span>
                        </span>
                      ) : null}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-muted">चौघड़िया खुल रही है…</p>
                )}
              </div>

              {/* Minimal Segmented View Switcher */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {[
                  { id: "minimal", label: "संक्षिप्त" },
                  { id: "angas", label: "पंचांग अंग" },
                  { id: "choghadiya", label: "चौघड़िया पहर" },
                ].map((tab) => {
                  const active = detailTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDetailTab(tab.id as typeof detailTab)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "bg-accent text-accent-fg shadow-xs"
                          : "bg-surface-2 text-muted hover:text-fg"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {detailTab === "angas" ? <PanchangAngasGrid info={todayInfo} compact /> : null}

              {detailTab === "choghadiya" ? (
                <div className="mt-3 space-y-2.5 border-t border-line/60 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedChoghaDate(now)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                          isTodayChogha
                            ? "bg-accent/18 text-accent ring-1 ring-accent/30"
                            : "bg-surface-2 text-muted hover:text-fg"
                        }`}
                      >
                        आज
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedChoghaDate(new Date(now.getTime() + 86400000))}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                          targetChoghaDate &&
                          istDateKey(targetChoghaDate) ===
                            istDateKey(new Date(now.getTime() + 86400000))
                            ? "bg-accent/18 text-accent ring-1 ring-accent/30"
                            : "bg-surface-2 text-muted hover:text-fg"
                        }`}
                      >
                        कल
                      </button>
                      <input
                        type="date"
                        value={targetChoghaDate ? istDateKey(targetChoghaDate) : istDateKey(now)}
                        aria-label="चौघड़िया तिथि चुनें"
                        onChange={(e) => {
                          if (!e.target.value) return;
                          const [y, m, d] = e.target.value.split("-").map(Number);
                          if (y && m && d) {
                            setSelectedChoghaDate(new Date(Date.UTC(y, m - 1, d, 6, 30)));
                          }
                        }}
                        className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] text-fg ring-1 ring-line/70 outline-none"
                      />
                    </div>

                    <div
                      role="tablist"
                      aria-label="दिन व रात्रि चौघड़िया"
                      className="inline-flex rounded-full bg-surface-2 p-0.5"
                    >
                      {(["दिन", "रात"] as const).map((phase) => {
                        const active = activePhase === phase;
                        return (
                          <button
                            key={phase}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setChoghaPhase(phase)}
                            className={`rounded-full px-3 py-0.5 text-[11px] font-semibold transition-all ${
                              active ? "bg-accent text-accent-fg shadow-xs" : "text-muted hover:text-fg"
                            }`}
                          >
                            {phase === "रात" ? "रात्रि" : "दिन"}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {targetChoghaDate ? (
                    <p className="text-[11px] font-medium text-muted">
                      {isTodayChogha ? "आज के चौघड़िया पहर" : `${formatIstDay(targetChoghaDate)} के चौघड़िया पहर`}
                    </p>
                  ) : null}

                  <ul className="grid grid-cols-2 gap-2">
                    {phaseSlots.map((slot) => (
                      <SlotTile
                        key={`${slot.phase}-${slot.start.toISOString()}`}
                        slot={slot}
                        current={isTodayChogha ? (board?.current ?? null) : null}
                        timeZone={city.timeZone}
                      />
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-muted">पंचांग गणना हो रही है…</p>
          )}
        </section>

        {/* Well-Arranged Monthly Hindu Calendar */}
        {now ? (
          <section>
            <div className="flex items-center gap-2 px-1">
              <CalendarDays className="size-4.5 text-accent" />
              <h2 className="font-serif text-xl text-fg">हिन्दू कैलेंडर</h2>
            </div>
            <HinduCalendarWidget now={now} city={city} onSelectDate={setSelectedChoghaDate} />
          </section>
        ) : null}

        {/* Modern Featured Single Upcoming Amavasya + Tap for Rest */}
        <section>
          <div className="flex items-center gap-2 px-1">
            <MoonStar className="size-4.5 text-accent" />
            <h2 className="font-serif text-xl text-fg">आगामी अमावस्या</h2>
          </div>

          {(() => {
            const upcomingMoons = moons.filter((m) => m.days >= 0);
            const pastMoons = moons.filter((m) => m.days < 0);
            const featuredMoon = upcomingMoons[0] ?? null;
            const otherMoons = [...upcomingMoons.slice(1), ...pastMoons];
            return (
              <div className="mt-2.5 space-y-2.5">
                {featuredMoon ? <FeaturedAmavasyaCard moon={featuredMoon} /> : null}

                {otherMoons.length > 0 ? (
                  <div className="card-elevated overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setAllAmavasyaOpen((v) => !v)}
                      aria-expanded={allAmavasyaOpen}
                      className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors hover:bg-surface-2/60"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-fg sm:text-sm">
                          अन्य अमावस्या देखें (आगामी व पिछली)
                        </span>
                        <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-accent">
                          {otherMoons.length}
                        </span>
                      </div>
                      <ChevronDown
                        className={`size-4 text-muted transition-transform duration-200 ${
                          allAmavasyaOpen ? "rotate-180 text-accent" : ""
                        }`}
                      />
                    </button>

                    {allAmavasyaOpen ? (
                      <ul className="divide-y divide-line/60 border-t border-line/60">
                        {otherMoons.map((m) => (
                          <CompactAmavasyaRow key={m.at.toISOString()} moon={m} />
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })()}
        </section>

        {/* Collapsible Melas Section with Upcoming Date & Days Countdown */}
        <section>
          <button
            type="button"
            onClick={() => setMelasOpen((v) => !v)}
            aria-expanded={melasOpen}
            className="card-elevated flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-surface-2/50"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif text-lg text-fg">प्रमुख बिश्नोई मेले व पर्व</h2>
              <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-accent">
                {melas.length}
              </span>
              {sortedMelas[0]?.next ? (
                <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-semibold text-gold">
                  आगामी: {sortedMelas[0].name} ({formatMelaCountdown(sortedMelas[0].next.daysLeft)})
                </span>
              ) : null}
            </div>
            <ChevronDown
              className={`size-4 shrink-0 text-muted transition-transform duration-200 ${
                melasOpen ? "rotate-180 text-accent" : ""
              }`}
            />
          </button>

          {melasOpen ? (
            <ul className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {sortedMelas.map((m) => (
                <li key={m.name} className="card-elevated p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-serif text-lg text-fg">{m.name}</p>
                    {m.next ? (
                      <span className="rounded-full bg-accent/14 px-2.5 py-0.5 text-[10px] font-bold tabular-nums text-accent ring-1 ring-accent/25">
                        {formatMelaCountdown(m.next.daysLeft)}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-medium text-accent">
                    <span>{m.when}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3" />
                      {m.place}
                    </span>
                  </p>
                  {m.next ? (
                    <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-gold/14 px-2.5 py-0.5 text-[11px] font-semibold text-gold">
                      <CalendarDays className="size-3" />
                      <span>आगामी तिथि: {formatIstDate(m.next.date)}</span>
                    </p>
                  ) : null}
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{m.note}</p>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <p className="rounded-2xl bg-surface/60 px-3.5 py-3 text-xs leading-relaxed text-muted shadow-[0_0_0_1px_var(--color-line)]">
          यह हिन्दू पंचांग पूर्णिमांत प्रणाली व लाहिरी अयन पर आधारित खगोलीय गणना है। तिथि सूर्योदय
          (उदया तिथि) के अनुसार दर्शाई गई है — व्रत व पर्व अपने स्थानीय पंचांग से अवश्य मिला लें।
        </p>
      </div>
    </main>
  );
}

function formatMoonDayBadge(days: number): string {
  if (days === 0) return "आज";
  if (days === 1) return "कल";
  if (days === -1) return "कल (विगत)";
  if (days < 0) return `${Math.abs(days)} दिन पूर्व`;
  return `${days} दिन बाद`;
}

function FeaturedAmavasyaCard({ moon: m }: { moon: Amavasya }) {
  const dayLabel = formatMoonDayBadge(m.days);
  return (
    <div className="relative overflow-hidden rounded-[1.5rem] border border-gold/40 bg-gradient-to-br from-[#8c3714] via-[#63240b] to-[#361306] p-4 text-[#fff6ea] shadow-[0_18px_36px_-16px_rgba(76,25,8,0.52)]">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-8 -right-8 size-36 rounded-full bg-gold/18 blur-2xl"
      />
      <div className="relative space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-white/14 px-2.5 py-0.5 text-[10px] font-semibold text-[#ffd984] ring-1 ring-white/20">
                {m.days === 0 ? "आज विशेष" : "अगली मुख्य अमावस्या"}
              </span>
              <span className="rounded-full bg-[#ffd678] px-2.5 py-0.5 text-[10px] font-bold tabular-nums text-[#2c1206]">
                {dayLabel}
              </span>
              {m.nearMukam ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-gold/25 px-2.5 py-0.5 text-[10px] font-semibold text-[#ffe59e] ring-1 ring-gold/45">
                  <Sparkles className="size-2.5" />
                  मुकाम मेला
                </span>
              ) : null}
            </div>
            <h3 className="mt-2 font-serif text-2xl font-bold tracking-tight text-white">
              {m.masa} अमावस्या
            </h3>
          </div>

          <div className="rounded-2xl bg-black/28 px-3 py-1.5 text-right ring-1 ring-white/15 backdrop-blur-sm">
            <span className="block text-[10px] text-[#edd9c4]">अमावस्या व्रत</span>
            <span className="text-xs font-bold text-[#ffd678]">{formatIstDay(m.vratDate)}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-black/25 px-3 py-2 ring-1 ring-white/12">
            <span className="font-semibold text-[#ffd984]">प्रारंभ</span>
            <span className="font-medium tabular-nums text-white">
              {m.start ? `${formatIstDay(m.start)} · ${formatIstTime(m.start)}` : "—"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-xl bg-black/25 px-3 py-2 ring-1 ring-white/12">
            <span className="font-semibold text-[#ffd984]">समापन</span>
            <span className="font-medium tabular-nums text-white">
              {formatIstDay(m.at)} · {formatIstTime(m.at)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function CompactAmavasyaRow({ moon: m }: { moon: Amavasya }) {
  const dayLabel = formatMoonDayBadge(m.days);
  const isPast = m.days < 0;
  return (
    <li className={`px-3.5 py-2.5 ${isPast ? "opacity-70" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="font-serif text-sm font-semibold text-fg sm:text-base">
            {m.masa} अमावस्या
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
              isPast
                ? "bg-surface-2 text-muted"
                : "bg-accent/14 text-accent ring-1 ring-accent/25"
            }`}
          >
            {dayLabel}
          </span>
          {m.nearMukam ? (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-semibold text-gold">
              <Sparkles className="size-2.5" />
              मुकाम मेला
            </span>
          ) : null}
        </div>
        <span className="text-[11px] font-semibold text-accent">
          व्रत: {formatIstDay(m.vratDate)}
        </span>
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted tabular-nums">
        <span>
          प्रारंभ:{" "}
          <strong className="font-medium text-fg">
            {m.start ? `${formatIstDay(m.start)}, ${formatIstTime(m.start)}` : "—"}
          </strong>
        </span>
        <span>
          समापन:{" "}
          <strong className="font-medium text-fg">
            {formatIstDay(m.at)}, {formatIstTime(m.at)}
          </strong>
        </span>
      </div>
    </li>
  );
}

function SlotTile({
  slot,
  current,
  timeZone = "Asia/Kolkata",
}: {
  slot: Slot;
  current: Slot | null;
  timeZone?: string;
}) {
  const on = current === slot;
  return (
    <li
      className={`relative overflow-hidden rounded-xl p-2.5 transition-all ${
        on
          ? "bg-accent/14 ring-2 ring-accent/70 shadow-sm"
          : "bg-surface-2/65 shadow-[0_0_0_1px_var(--color-line)]"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-2 left-0 w-1 rounded-r-full ${kindDotClass(slot.kind)}`}
      />
      <div className="pl-2">
        <div className="flex items-center justify-between gap-1.5">
          <span className={`font-serif text-sm font-semibold ${on ? "text-accent" : "text-fg"}`}>
            {slot.name}
          </span>
          {on ? (
            <span className="rounded-full bg-accent px-1.5 py-0.5 text-[9px] font-semibold text-accent-fg">
              अभी
            </span>
          ) : (
            <span
              className={`rounded-full px-1.5 py-0.5 text-[9px] font-medium ${kindBadgeClass(slot.kind)}`}
            >
              {kindLabel(slot.kind)}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-[10px] font-medium tabular-nums text-muted">
          {formatIstTime(slot.start, timeZone)} – {formatIstTime(slot.end, timeZone)}
        </p>
      </div>
    </li>
  );
}

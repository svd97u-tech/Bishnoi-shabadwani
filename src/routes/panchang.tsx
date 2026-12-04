import { createFileRoute } from "@tanstack/react-router";
import {
  CalendarDays,
  Clock,
  MapPin,
  MoonStar,
  Sparkles,
  Sunrise,
  Sunset,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { HinduCalendarWidget, PanchangAngasGrid } from "@/components/hindu-calendar";
import { PageHeader } from "@/components/reader";
import {
  choghadiya,
  cities,
  formatIstDate,
  formatIstDay,
  formatIstTime,
  hinduDayInfo,
  istMidnight,
  kindLabel,
  melas,
  recentAndUpcomingAmavasya,
  type ChoghaKind,
  type Slot,
} from "@/lib/panchang";
import { useHydrated, useVault } from "@/lib/store";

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

function PanchangPage() {
  const [now, setNow] = useState<Date | null>(null);

  const cityId = useVault((s) => s.city);
  const setCity = useVault((s) => s.setCity);
  const hydrated = useHydrated();
  const city = cities.find((c) => c.id === (hydrated ? cityId : "jaipur")) ?? cities[0];
  const states = Array.from(new Set(cities.map((c) => c.state)));
  const [selectedState, setSelectedState] = useState<string>("सभी");
  const visibleCities =
    selectedState === "सभी" ? cities : cities.filter((c) => c.state === selectedState);

  useEffect(() => {
    setNow(new Date());
    const t = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(t);
  }, []);

  const todayInfo = useMemo(() => (now ? hinduDayInfo(now, city) : null), [now, city]);
  const board = now ? choghadiya(now, city) : null;
  const moons = now ? recentAndUpcomingAmavasya(now, 2, 6) : [];
  const visibleSlots = board
    ? board.slots.filter((s) => {
        if (!now) return false;
        const start = istMidnight(now).getTime();
        const end = start + 86400000;
        return s.end.getTime() > start && s.start.getTime() < end;
      })
    : [];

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

  return (
    <main className="fade-up pb-10">
      <PageHeader
        backTo="/"
        title="हिन्दू पंचांग"
        subtitle="तिथि, कैलेंडर, नक्षत्र, चौघड़िया व व्रत"
      />

      <div className="px-3 pt-4 sm:px-4 md:px-0">
        <div className="card-elevated space-y-2.5 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-accent">
              <MapPin className="size-3.5" />
              <span>चौघड़िया व पंचांग स्थान: {city.name} ({city.state})</span>
            </span>
            <div className="flex flex-wrap gap-1">
              {["सभी", ...states].map((st) => {
                const active = selectedState === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSelectedState(st)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? "bg-accent text-accent-fg"
                        : "bg-surface-2 text-muted hover:text-fg"
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {visibleCities.map((c) => {
              const on = c.id === city.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCity(c.id)}
                  className={`min-h-9 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all active:scale-95 ${
                    on
                      ? "bg-accent text-accent-fg shadow-sm"
                      : "bg-surface-2 text-fg hover:bg-line"
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-7">
            {todayInfo && now ? (
              <section className="card-elevated p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-medium text-accent">
                    <Sparkles className="size-3.5" />
                    आज का पंचांग · {city.name}
                  </span>
                  <span className="text-xs font-medium text-gold">
                    वि.सं. {todayInfo.vikramSamvat} · शक {todayInfo.shakaSamvat}
                  </span>
                </div>

                <h2 className="mt-3 font-serif text-2xl leading-snug text-fg">
                  {todayInfo.masa} {todayInfo.paksha}, {todayInfo.tithiName}
                </h2>
                <p className="mt-1 text-sm text-muted">{formatIstDate(now)}</p>

                {todayInfo.specialTag ? (
                  <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-gold/15 px-3 py-1 text-xs font-medium text-gold">
                    <MoonStar className="size-3.5" />
                    <span>{todayInfo.specialTag}</span>
                  </div>
                ) : null}

                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <div className="flex items-center gap-2.5 rounded-xl bg-surface-2/80 px-3 py-2.5">
                    <Sunrise className="size-4 shrink-0 text-gold" />
                    <div className="min-w-0">
                      <p className="text-xs text-muted">सूर्योदय</p>
                      <p className="text-sm font-medium tabular-nums text-fg">
                        {formatIstTime(todayInfo.sunrise)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 rounded-xl bg-surface-2/80 px-3 py-2.5">
                    <Sunset className="size-4 shrink-0 text-accent" />
                    <div className="min-w-0">
                      <p className="text-xs text-muted">सूर्यास्त</p>
                      <p className="text-sm font-medium tabular-nums text-fg">
                        {formatIstTime(todayInfo.sunset)}
                      </p>
                    </div>
                  </div>
                </div>

                <PanchangAngasGrid info={todayInfo} />
              </section>
            ) : (
              <div className="card-elevated p-5">
                <p className="text-muted">पंचांग गणना हो रही है…</p>
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            <h2 className="flex items-center gap-2 font-serif text-xl lg:mt-0">
              <Clock className="size-5 text-accent" />
              <span>चौघड़िया · अभी ({city.name})</span>
            </h2>

            <section className="card-elevated mt-2.5 p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted">वर्तमान मुहूर्त</span>
                {board?.current ? (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${kindBadgeClass(board.current.kind)}`}
                  >
                    <span className={`size-1.5 rounded-full ${kindDotClass(board.current.kind)}`} />
                    {kindLabel(board.current.kind)}
                  </span>
                ) : null}
              </div>

              {board?.current ? (
                <>
                  <p className="mt-1.5 font-serif text-3xl">{board.current.name}</p>
                  <p className="mt-1 text-sm tabular-nums text-muted">
                    {board.current.phase} · {formatIstTime(board.current.start)} –{" "}
                    {formatIstTime(board.current.end)}
                  </p>
                  <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="h-full rounded-full bg-accent transition-all duration-300"
                      style={{ width: `${Math.round(slotPct)}%` }}
                    />
                  </div>
                </>
              ) : (
                <p className="mt-2 text-muted">चौघड़िया खुल रही है…</p>
              )}
            </section>
          </div>
        </div>

        {now ? (
          <section className="mt-8">
            <h2 className="flex items-center gap-2 font-serif text-2xl">
              <CalendarDays className="size-5 text-accent" />
              <span>हिन्दू कैलेंडर</span>
            </h2>
            <HinduCalendarWidget now={now} city={city} />
          </section>
        ) : null}

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
          <div>
            <h3 className="font-serif text-2xl">आज के पहर</h3>
            <ul className="card-elevated mt-3 divide-y divide-line/70 overflow-hidden">
              {visibleSlots.map((slot) => (
                <SlotRow
                  key={`${slot.phase}-${slot.start.toISOString()}`}
                  slot={slot}
                  current={board?.current ?? null}
                />
              ))}
            </ul>
          </div>

          <div>
            <h2 className="flex items-center gap-2 font-serif text-2xl">
              <MoonStar className="size-5 text-accent" />
              <span>अमावस्या (पिछली व आने वाली)</span>
            </h2>
            <ul className="mt-3 space-y-3">
              {moons.map((m) => {
                const dayLabel =
                  m.days === 0
                    ? "आज"
                    : m.days === 1
                      ? "कल"
                      : m.days === -1
                        ? "कल (विगत)"
                        : m.days < 0
                          ? `${Math.abs(m.days)} दिन पूर्व`
                          : `${m.days} दिन बाद`;
                return (
                  <li
                    key={m.at.toISOString()}
                    className="relative overflow-hidden rounded-[1.4rem] border border-[#f6cf6b]/30 p-4 text-white shadow-md"
                  >
                    <img
                      src="/images/dhams/mukam.jpg"
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 size-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-r from-black/88 via-[#261109]/84 to-black/75"
                    />
                    <div className="relative space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-serif text-lg font-semibold text-white">
                            {m.masa} अमावस्या
                          </span>
                          <span className="rounded-full bg-[#ffd56b]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#ffd56b]">
                            {dayLabel}
                          </span>
                          {m.nearMukam ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-[#fde9c8]">
                              <Sparkles className="size-3 text-[#ffd56b]" />
                              मुकाम मेला
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-1.5 text-xs text-white/90 sm:grid-cols-2">
                        <p className="rounded-xl bg-black/40 px-3 py-2">
                          <span className="block text-[11px] text-[#ffd56b]">लगने का समय:</span>
                          <span className="font-medium">
                            {m.start
                              ? `${formatIstDay(m.start)} (${formatIstTime(m.start)})`
                              : "—"}
                          </span>
                        </p>
                        <p className="rounded-xl bg-black/40 px-3 py-2">
                          <span className="block text-[11px] text-[#ffd56b]">उतरने का समय:</span>
                          <span className="font-medium">
                            {formatIstDay(m.at)} ({formatIstTime(m.at)})
                          </span>
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <h2 className="mt-8 font-serif text-2xl">मेले और स्मरण</h2>
        <ul className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          {melas.map((m) => (
            <li key={m.name} className="card-elevated p-4">
              <p className="font-serif text-xl">{m.name}</p>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm font-medium text-accent">
                <span>{m.when}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5" />
                  {m.place}
                </span>
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted">{m.note}</p>
            </li>
          ))}
        </ul>

        <p className="mt-6 rounded-2xl bg-surface/60 p-4 text-sm leading-relaxed text-muted shadow-[0_0_0_1px_var(--color-line)]">
          यह हिन्दू पंचांग पूर्णिमांत प्रणाली व लाहिरी अयन पर आधारित खगोलीय गणना है। तिथि सूर्योदय
          (उदया तिथि) के अनुसार दर्शाई गई है — व्रत व पर्व अपने स्थानीय पंचांग से अवश्य मिला लें।
        </p>
      </div>
    </main>
  );
}

function SlotRow({ slot, current }: { slot: Slot; current: Slot | null }) {
  const on = current === slot;
  return (
    <li
      className={`flex items-center justify-between gap-3 px-4 py-3.5 transition-colors ${
        on ? "bg-accent/10" : ""
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className={`size-2 shrink-0 rounded-full ${kindDotClass(slot.kind)}`} />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`font-medium ${on ? "text-accent" : "text-fg"}`}>{slot.name}</span>
            <span className="text-xs text-muted">· {slot.phase}</span>
            {on ? (
              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-fg">
                अभी
              </span>
            ) : null}
          </div>
          <span className="text-xs text-muted">{kindLabel(slot.kind)}</span>
        </div>
      </div>
      <span className="shrink-0 text-sm tabular-nums text-muted">
        {formatIstTime(slot.start)} – {formatIstTime(slot.end)}
      </span>
    </li>
  );
}

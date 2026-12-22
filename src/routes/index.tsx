import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useSmoothSwipe } from "@/components/swipe-deck";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Flame,
  MapPin,
  MoonStar,
  Sparkles,
} from "lucide-react";
import { useApkUpdater } from "@/lib/apk-updater";
import {
  DEFAULT_HOME_CONFIG,
  HomeDeveloperPanel,
  normalizeHomeConfig,
  renderTileIcon,
  type HomeConfig,
  type HomeSectionId,
} from "@/components/developer-home-panel";
import { CityPickerPanel, useSelectedCity } from "@/components/city-picker";
import { HinduCalendarWidget } from "@/components/hindu-calendar";
import { HavanProgressTrack } from "@/components/havan-progress";
import { shabadById, shabads, type Shabad } from "@/data/content";
import {
  formatIstDate,
  formatIstDay,
  formatIstTime,
  hinduDayInfo,
  istParts,
  upcomingAmavasya,
  vichhudoStatusAt,
} from "@/lib/panchang";
import {
  getCachedHomeLayout,
  getCachedShabadOverrides,
  setCachedHomeLayout,
  subscribeHomeLayout,
  subscribeShabadOverrides,
} from "@/lib/shabad-cache";
import { useHydrated, useVault } from "@/lib/store";

export const Route = createFileRoute("/")({
  staleTime: 300_000,
  loader: async () => {
    const [homeRaw, shabadRows] = await Promise.all([
      getCachedHomeLayout(),
      getCachedShabadOverrides(),
    ]);
    return { homeRaw, shabadRows };
  },
  component: Home,
});

const TILE_AURAS = [
  "from-amber-500/14 via-orange-500/6 to-transparent",
  "from-orange-500/16 via-red-500/6 to-transparent",
  "from-yellow-500/14 via-amber-500/6 to-transparent",
  "from-emerald-500/14 via-teal-500/6 to-transparent",
  "from-rose-500/14 via-orange-500/6 to-transparent",
  "from-amber-400/15 via-yellow-500/6 to-transparent",
] as const;

function dayIndex(now: Date): number {
  const p = istParts(now);
  let x = (p.y * 10000 + (p.m + 1) * 100 + p.d) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  x = (x ^ (x >>> 16)) >>> 0;
  return (x % 120) + 1;
}

function Home() {
  const { homeRaw, shabadRows } = Route.useLoaderData();
  const {
    release: apkRelease,
    installed: installedApp,
    hasUpdate: hasApkUpdate,
    downloading: apkDownloading,
    progress: apkProgress,
    startDownload: startApkDownload,
  } = useApkUpdater();
  const [now, setNow] = useState<Date | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [homeCityOpen, setHomeCityOpen] = useState(false);
  const [overrides, setOverrides] = useState<Record<number, Shabad>>(() => {
    const map: Record<number, Shabad> = {};
    for (const r of shabadRows) map[r.id] = r;
    return map;
  });
  const [homeConfig, setHomeConfig] = useState<HomeConfig>(() =>
    homeRaw ? normalizeHomeConfig(homeRaw) : DEFAULT_HOME_CONFIG,
  );
  const [hasSavedHomeConfig, setHasSavedHomeConfig] = useState(() => Boolean(homeRaw));

  const havanAt = useVault((s) => s.havanAt);
  const setHavanAt = useVault((s) => s.setHavanAt);
  const hydrated = useHydrated();

  const havanSwipe = useSmoothSwipe({
    itemKey: hydrated ? havanAt : 1,
    canPrev: hydrated && havanAt > 1,
    canNext: hydrated && havanAt < 120,
    onPrev: () => setHavanAt(havanAt - 1),
    onNext: () => setHavanAt(havanAt + 1),
    disabled: !hydrated,
  });

  useEffect(() => {
    setNow(new Date());
  }, []);

  useEffect(() => {
    const map: Record<number, Shabad> = {};
    for (const r of shabadRows) map[r.id] = r;
    setOverrides(map);
    return subscribeShabadOverrides((rows) => {
      const next: Record<number, Shabad> = {};
      for (const r of rows) next[r.id] = r;
      setOverrides(next);
    });
  }, [shabadRows]);

  useEffect(() => {
    if (homeRaw) {
      setCachedHomeLayout(homeRaw);
      setHomeConfig(normalizeHomeConfig(homeRaw));
      setHasSavedHomeConfig(true);
    }
    return subscribeHomeLayout((raw) => {
      if (raw) {
        setHomeConfig(normalizeHomeConfig(raw));
        setHasSavedHomeConfig(true);
      }
    });
  }, [homeRaw]);

  const { city } = useSelectedCity();
  const amavasya = now ? upcomingAmavasya(now, 1)[0] : undefined;
  const hinduToday = now ? hinduDayInfo(now, city) : null;
  const vichhudoNow = now ? vichhudoStatusAt(now) : null;
  const dailyId = now ? dayIndex(now) : 1;
  const daily = overrides[dailyId] ?? shabadById(dailyId) ?? shabads[0];
  const currentHavan = hydrated ? havanAt : 1;
  const havan = overrides[currentHavan] ?? shabadById(currentHavan);
  const havanPct = Math.round((currentHavan / 120) * 100);

  const renderSection = (sectionId: HomeSectionId): ReactNode => {
    if (sectionId === "panchang") {
      return (
        <section
          key="panchang"
          className={`card-elevated mt-3.5 overflow-hidden p-4 sm:p-5 ${
            amavasya && amavasya.days === 0 ? "ring-1 ring-accent/50" : ""
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHomeCityOpen((v) => !v)}
                  aria-expanded={homeCityOpen}
                  className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent ring-1 ring-accent/25 transition-colors hover:bg-accent/22 active:scale-95"
                >
                  <MoonStar className="size-3.5" />
                  <span>आज का पंचांग · {city.name}</span>
                  <ChevronDown
                    className={`size-3.5 transition-transform duration-200 ${
                      homeCityOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {hinduToday ? (
                  <span className="text-xs font-medium text-gold">
                    वि.सं. {hinduToday.vikramSamvat} · {hinduToday.nakshatra}
                  </span>
                ) : null}
                {vichhudoNow?.active ? (
                  <span className="rounded-full bg-purple-500/15 px-2.5 py-0.5 text-[11px] font-medium text-purple-700 ring-1 ring-purple-500/30 dark:text-purple-300">
                    विदर सक्रिय
                    {vichhudoNow.end
                      ? ` · ${formatIstDay(vichhudoNow.end)} (${formatIstTime(vichhudoNow.end)}) तक`
                      : ""}
                  </span>
                ) : null}
              </div>

              {homeCityOpen ? (
                <div className="mt-2.5 rounded-2xl border border-gold/25 bg-surface-2/60 p-3">
                  <CityPickerPanel compact onSelectDone={() => setHomeCityOpen(false)} />
                </div>
              ) : null}

              <p className="mt-2.5 font-serif text-2xl leading-snug text-fg">
                {hinduToday
                  ? `${hinduToday.masa} ${hinduToday.paksha}, ${hinduToday.tithiName}`
                  : "तिथि व कैलेंडर"}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {now && hinduToday
                  ? `${formatIstDate(now)}${hinduToday.tithiEnd ? ` · ${formatIstTime(hinduToday.tithiEnd)} तक` : ""}`
                  : "पंचांग खुल रहा है…"}
              </p>

              {amavasya ? (
                <p className="mt-2 rounded-xl bg-surface-2/70 px-3 py-2 text-xs leading-relaxed text-muted">
                  <span className="font-medium text-accent">
                    {amavasya.days === 0
                      ? "आज अमावस्या व्रत है"
                      : amavasya.days === 1
                        ? "कल अमावस्या व्रत है"
                        : `अमावस्या (${amavasya.days} दिन बाकी)`}
                  </span>
                  {" · "}
                  {amavasya.start
                    ? `${formatIstDate(amavasya.start)} (${formatIstTime(amavasya.start)}) से `
                    : ""}
                  {formatIstDate(amavasya.at)} ({formatIstTime(amavasya.at)}) तक
                  {amavasya.nearMukam ? " · मुकाम मेले के निकट" : ""}
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setCalendarOpen((v) => !v)}
              aria-expanded={calendarOpen}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-medium text-accent-fg shadow-sm transition-transform active:scale-95"
            >
              <CalendarDays className="size-4" />
              <span>{calendarOpen ? "कैलेंडर बंद करें" : "कैलेंडर खोलें"}</span>
              {calendarOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </button>

            <Link
              to="/panchang"
              className="inline-flex min-h-10 items-center gap-1 rounded-full bg-surface-2 px-3.5 py-2 text-xs font-medium text-fg transition-colors hover:bg-line"
            >
              <span>चौघड़िया व पूरा पंचांग</span>
              <ArrowUpRight className="size-3.5 text-accent" />
            </Link>
          </div>

          {calendarOpen && now ? (
            <div className="mt-3 border-t border-line/70 pt-1">
              <HinduCalendarWidget now={now} city={city} embedded showEvents />
            </div>
          ) : null}
        </section>
      );
    }

    if (sectionId === "search_saved") {
      return null;
    }

    if (sectionId === "daily_havan") {
      const ringRadius = 17;
      const ringCircumference = 2 * Math.PI * ringRadius;
      const ringOffset = ringCircumference * (1 - havanPct / 100);
      return (
        <div
          key="daily_havan"
          className="mt-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-2 md:gap-3"
        >
          {daily ? (
            <Link
              to="/shabad/$id"
              params={{ id: String(daily.id) }}
              className="card-elevated card-interactive group relative flex flex-col justify-between overflow-hidden p-3 pl-4.5 sm:p-3.5 sm:pl-5"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-3 left-0 w-1 rounded-r-full bg-gradient-to-b from-gold via-accent to-gold/40"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-2 -bottom-5 select-none font-serif text-7xl leading-none text-gold/8 transition-transform duration-300 group-hover:scale-105"
              >
                ओ३म्
              </span>
              <div className="relative flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gold/14 px-2 py-0.5 text-[11px] font-medium text-gold ring-1 ring-gold/25">
                  <Sparkles className="size-3" />
                  आज का शब्द · {daily.id}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-accent">
                  पढ़ें
                  <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </div>
              <p className="relative mt-2 line-clamp-2 font-serif text-lg leading-snug text-fg">
                “{daily.opening}”
              </p>
            </Link>
          ) : null}

          <section
            className="card-elevated relative flex flex-col justify-between overflow-hidden touch-pan-y p-3 sm:p-3.5"
            {...havanSwipe.bind}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-br from-accent/10 via-transparent to-gold/8"
            />
            <div className="relative flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="relative grid size-10 shrink-0 place-items-center">
                  <svg className="-rotate-90 size-10" viewBox="0 0 42 42" aria-hidden="true">
                    <circle
                      cx="21"
                      cy="21"
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      className="text-line/80"
                    />
                    <circle
                      cx="21"
                      cy="21"
                      r={ringRadius}
                      fill="none"
                      stroke="url(#havanRingGrad)"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-300"
                    />
                    <defs>
                      <linearGradient id="havanRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#e57235" />
                        <stop offset="100%" stopColor="#f0ba58" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <span className="absolute grid size-7 place-items-center rounded-full bg-accent/18 text-accent">
                    <Flame className="size-3.5" />
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-fg">शब्दवाणी · हवन पाठ</p>
                  <p className="text-[11px] tabular-nums text-gold">
                    शब्द {currentHavan} / 120 · {havanPct}%
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={currentHavan <= 1}
                  onClick={() => setHavanAt(currentHavan - 1)}
                  aria-label="पिछला हवन शब्द"
                  className="grid size-8 place-items-center rounded-full bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] transition-transform active:scale-90 disabled:opacity-35"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <button
                  type="button"
                  disabled={currentHavan >= 120}
                  onClick={() => setHavanAt(currentHavan + 1)}
                  aria-label="अगला हवन शब्द"
                  className="grid size-8 place-items-center rounded-full bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] transition-transform active:scale-90 disabled:opacity-35"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </div>

            <Link
              to="/path"
              style={havanSwipe.style}
              className="relative mt-2 flex items-center justify-between gap-2 rounded-xl bg-surface/75 px-3 py-2 shadow-[inset_0_0_0_1px_var(--color-line)] transition-colors hover:bg-surface"
            >
              <p className="min-w-0 flex-1 truncate font-serif text-[15px] leading-snug text-fg">
                {hydrated && havan ? havan.opening : "क्रम से 120 शब्द पढ़ें"}
              </p>
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-accent">
                खोलें
                <ArrowUpRight className="size-3" />
              </span>
            </Link>

            <div className="relative mt-2">
              <HavanProgressTrack current={currentHavan} compact />
            </div>
          </section>
        </div>
      );
    }

    if (sectionId === "tiles") {
      const visibleTiles = homeConfig.tiles.filter((t) => !t.hidden);
      if (visibleTiles.length === 0) return null;
      return (
        <div key="tiles" className="mt-2.5 grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-3">
          {visibleTiles.map((tile, idx) => {
            const aura = TILE_AURAS[idx % TILE_AURAS.length];
            return (
              <Link
                key={tile.id}
                to={tile.to}
                className="card-elevated card-interactive group relative flex flex-col justify-between overflow-hidden p-3 sm:p-3.5"
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${aura} opacity-85 transition-opacity group-hover:opacity-100`}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-2 -bottom-2 scale-125 text-fg/5 transition-transform duration-300 group-hover:scale-150 group-hover:text-accent/12"
                >
                  {renderTileIcon(tile.icon)}
                </span>
                <div className="relative flex items-center justify-between">
                  <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-accent/25 via-accent/12 to-gold/20 text-accent shadow-xs ring-1 ring-gold/25">
                    {renderTileIcon(tile.icon)}
                  </span>
                  <ChevronRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                </div>
                <div className="relative mt-2.5">
                  <span className="block font-serif text-[17px] leading-snug text-fg sm:text-lg">
                    {tile.title}
                  </span>
                  {tile.subtitle ? (
                    <span className="mt-0.5 block text-[11px] leading-snug text-muted sm:text-xs">
                      {tile.subtitle}
                    </span>
                  ) : null}
                </div>
              </Link>
            );
          })}
        </div>
      );
    }

    if (sectionId === "dham_banner") {
      return (
        <Link
          key="dham_banner"
          to="/dham"
          className="card-elevated card-interactive relative mt-2.5 block overflow-hidden"
        >
          <img
            src="/images/dhams/mukam.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 size-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/70 to-black/40"
          />
          <div className="relative flex items-center justify-between gap-3 p-4 text-white">
            <div className="flex items-center gap-3.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/15 text-[#f2c14e] backdrop-blur-md">
                <MapPin className="size-5" />
              </span>
              <div>
                <span className="block font-serif text-xl leading-tight">
                  {homeConfig.dhamTitle}
                </span>
                {homeConfig.dhamSubtitle ? (
                  <span className="mt-0.5 block text-xs text-white/80">
                    {homeConfig.dhamSubtitle}
                  </span>
                ) : null}
              </div>
            </div>
            <ChevronRight className="size-5 shrink-0 text-white/80" />
          </div>
        </Link>
      );
    }

    return null;
  };

  return (
    <main className="fade-up px-3 pt-4 pb-8 sm:px-4 md:px-0">
      {/* Top Nivan Pranam Showcase Hero Banner */}
      <header
        className="relative overflow-hidden rounded-[2rem] shadow-[0_22px_48px_-18px_rgba(196,81,26,0.62)] ring-1 ring-[#f2c14e]/35"
        style={{
          backgroundImage:
            "radial-gradient(circle at 88% 12%, rgba(242, 193, 78, 0.42), transparent 45%), linear-gradient(135deg, #c9521b 0%, #7d230f 100%)",
        }}
      >
        <img
          src="/images/nivan-pranam-bg.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 size-full object-cover object-center opacity-35 mix-blend-luminosity"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 85% 15%, rgba(242, 193, 78, 0.36), transparent 46%), linear-gradient(135deg, rgba(125, 35, 15, 0.86) 0%, rgba(201, 82, 27, 0.72) 58%, rgba(92, 24, 10, 0.56) 100%)",
          }}
        />
        {/* Rotating sacred mandala watermark */}
        <svg
          viewBox="0 0 200 200"
          aria-hidden="true"
          className="slow-spin pointer-events-none absolute -top-12 -right-12 size-56 text-[#f2c14e]/20"
        >
          <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="4 6" />
          <circle cx="100" cy="100" r="66" fill="none" stroke="currentColor" strokeWidth="1" />
          <polygon
            points="100,14 123,77 186,100 123,123 100,186 77,123 14,100 77,77"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
          />
          <polygon
            points="100,28 118,82 172,100 118,118 100,172 82,118 28,100 82,82"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.9"
            transform="rotate(45 100 100)"
          />
        </svg>

        <div className="relative flex min-h-34 items-center justify-between gap-3 px-4 py-4 text-white md:min-h-42 md:px-6">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/14 px-2.5 py-0.5 ring-1 ring-white/15 backdrop-blur-md">
              <span className="font-serif text-xs leading-none text-[#f2c14e]">ओ३म्</span>
              <span className="text-[11px] font-medium tracking-wide text-[#fbeee3]">
                {homeConfig.bannerBadge}
              </span>
            </div>
            <h1 className="text-sacred mt-2 font-serif text-3xl leading-tight tracking-tight drop-shadow-sm md:text-4xl">
              {homeConfig.bannerTitle}
            </h1>
            <p className="mt-1 text-xs text-[#fbeee3]/90 sm:text-sm">
              {homeConfig.bannerSubtitle}
            </p>
          </div>
          <div className="relative flex shrink-0 items-center justify-center self-center">
            <span
              aria-hidden="true"
              className="slow-spin pointer-events-none absolute -inset-2.5 rounded-full border border-dashed border-[#f2c14e]/55"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1 animate-pulse rounded-full bg-[#f2c14e]/20 blur-md"
            />
            <Link
              to="/jivani"
              aria-label="श्री गुरु जम्भेश्वर भगवान जीवनी"
              className="relative block size-20 overflow-hidden rounded-full border-2 border-[#f2c14e]/80 bg-black p-0.5 shadow-[0_0_28px_rgba(242,193,78,0.42)] transition-transform duration-200 hover:scale-105 active:scale-95 sm:size-24"
            >
              <img
                src="/images/guru-logo.jpg"
                alt="श्री गुरु जम्भेश्वर भगवान"
                className="size-full rounded-full object-cover"
              />
            </Link>
          </div>
        </div>
      </header>

      {hasApkUpdate ? (
        <section
          aria-label="होम ऐप अपडेट सूचना"
          className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-gold/40 bg-gradient-to-r from-accent/15 via-surface to-gold/12 px-3.5 py-2.5 shadow-sm"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-accent-fg shadow-xs">
              <Download className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-fg sm:text-sm">
                नया ऐप अपडेट उपलब्ध ({apkRelease.tag})
              </p>
              <p className="truncate text-[11px] text-muted">
                मौजूदा v{installedApp.versionName}
                {apkRelease.sizeMb ? ` · नया ${apkRelease.sizeMb}` : ""}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Link
              to="/settings"
              className="rounded-full bg-surface-2 px-3 py-1.5 text-[11px] font-medium text-muted ring-1 ring-line hover:text-fg"
            >
              विवरण
            </Link>
            <button
              type="button"
              disabled={apkDownloading}
              onClick={() => void startApkDownload()}
              className="inline-flex items-center gap-1 rounded-full bg-accent px-3.5 py-1.5 text-[11px] font-semibold text-accent-fg shadow-xs active:scale-95 disabled:opacity-60"
            >
              <Download className="size-3.5" />
              <span>
                {apkDownloading
                  ? apkProgress !== null
                    ? `${apkProgress}%`
                    : "डाउनलोड…"
                  : "अभी अपडेट करें"}
              </span>
            </button>
          </div>
        </section>
      ) : null}

      {homeConfig.sections.filter((s) => !s.hidden).map((s) => renderSection(s.id))}

      {homeConfig.footerNote ? (
        <p className="mt-7 rounded-2xl bg-surface/60 px-4 py-3.5 text-sm leading-relaxed text-muted shadow-[0_0_0_1px_var(--color-line)]">
          {homeConfig.footerNote}
        </p>
      ) : null}

      <HomeDeveloperPanel
        config={homeConfig}
        hasSavedConfig={hasSavedHomeConfig}
        onChange={(next, saved) => {
          setCachedHomeLayout(saved ? JSON.stringify(next) : null);
          setHomeConfig(next);
          setHasSavedHomeConfig(saved);
        }}
      />
    </main>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bookmark,
  CalendarDays,
  Check,
  ChevronRight,
  Code2,
  Compass,
  Copy,
  Download,
  Flame,
  Globe,
  HandHeart,
  Heart,
  Info,
  Mail,
  MapPin,
  Moon,
  RefreshCw,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CityPickerCard, useSelectedCity } from "@/components/city-picker";
import { isValidEmailAddress } from "@/components/developer-contact";
import { FontStudio } from "@/components/font-studio";
import { PageHeader } from "@/components/reader";
import { useApkUpdater } from "@/lib/apk-updater";
import { useAppBranding } from "@/lib/app-overrides";
import { formatIstTime, hinduDayInfo } from "@/lib/panchang";
import { shareAppContent } from "@/lib/share-app";
import {
  getSiteConfigCached,
  readLocalJson,
  SETTINGS_LS_KEY,
  subscribeRemoteSync,
} from "@/lib/remote-sync";
import {
  APP_BUILD_VERSION,
  DEFAULT_SETTINGS_INFO,
  normalizeSettingsInfo,
  SETTINGS_INFO_KEY,
  type SettingsInfo,
} from "@/lib/settings-info";
import { DEFAULT_DARK_BRIGHTNESS, DEFAULT_LIGHT_BRIGHTNESS, useHydrated, useVault } from "@/lib/store";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "सेटिंग्स · बिश्नोई शब्दवाणी" }] }),
  loader: async () => {
    const rawInfo = await getSiteConfigCached(SETTINGS_INFO_KEY).catch(() => null);
    return { rawInfo };
  },
  component: SettingsPage,
});

function SettingsPage() {
  const { rawInfo } = Route.useLoaderData();
  const theme = useVault((s) => s.theme);
  const setTheme = useVault((s) => s.setTheme);
  const brightness = useVault((s) => s.brightness);
  const setBrightness = useVault((s) => s.setBrightness);
  const favorites = useVault((s) => s.favorites);
  const savedPieces = useVault((s) => s.savedPieces);
  const havanAt = useVault((s) => s.havanAt);
  const rounds = useVault((s) => s.rounds);
  const jaap = useVault((s) => s.jaap);
  const dhyanSessions = useVault((s) => s.dhyanSessions);
  const dhyanMinutes = useVault((s) => s.dhyanMinutes);
  const hydrated = useHydrated();
  const { city } = useSelectedCity();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
  }, []);
  const todayPanchang = useMemo(() => (now ? hinduDayInfo(now, city) : null), [now, city]);

  const [info, setInfo] = useState<SettingsInfo>(() =>
    rawInfo ? normalizeSettingsInfo(rawInfo) : DEFAULT_SETTINGS_INFO,
  );
  const [shareMsg, setShareMsg] = useState("");
  const [iosCopied, setIosCopied] = useState(false);
  const { branding } = useAppBranding();
  const {
    release: apkRelease,
    installed: installedApp,
    hasUpdate,
    checking: apkChecking,
    downloading: apkDownloading,
    progress: apkProgress,
    status: apkStatus,
    error: apkError,
    checkNow: checkApkNow,
    startDownload: startApkDownload,
  } = useApkUpdater();

  useEffect(() => {
    const applyCached = () => {
      const cached = readLocalJson<string>(SETTINGS_LS_KEY);
      if (cached) setInfo(normalizeSettingsInfo(cached));
    };
    applyCached();
    let active = true;
    const load = () => {
      void getSiteConfigCached(SETTINGS_INFO_KEY)
        .then((raw) => {
          if (active && raw) setInfo(normalizeSettingsInfo(raw));
        })
        .catch(() => undefined);
    };
    const unsub = subscribeRemoteSync(() => {
      applyCached();
      load();
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const isLight = hydrated && theme === "light";
  const defaultThemeBrightness = isLight ? DEFAULT_LIGHT_BRIGHTNESS : DEFAULT_DARK_BRIGHTNESS;
  const totalSaved = hydrated ? favorites.length + savedPieces.length : 0;
  const havanCount = hydrated ? havanAt : 1;
  const havanPct = Math.min(100, Math.round((havanCount / 120) * 100));
  const currentBead = hydrated ? jaap % 108 : 0;
  const beadPct = Math.min(100, Math.round((currentBead / 108) * 100));

  const handleShareApp = async () => {
    setShareMsg("");
    const result = await shareAppContent();
    if (result === "native" || result === "web") {
      setShareMsg("शेयर मेन्यू खोला गया ✓");
    } else if (result === "copied") {
      setShareMsg("ऐप का लिंक कॉपी हो गया ✓");
    }
  };

  return (
    <main className="fade-up pb-10">
      <PageHeader
        backTo="/"
        title="सेटिंग्स"
        subtitle="रंग-रूप, पंचांग शहर, डेवलपर परिचय व ऐप अपडेट"
      />

      <div className="space-y-2.5 px-3 pt-2.5 pb-8 sm:px-4 md:px-0">
        {/* Sahayog & Developer Entry Tile (Compact for 6.3"–6.78" screens) */}
        <Link
          to="/sahayog"
          className="card-interactive relative block overflow-hidden rounded-2xl px-4 py-3.5 text-white shadow-[0_14px_28px_-14px_rgba(196,81,26,0.48)] sm:px-5 sm:py-4"
          style={{
            backgroundImage:
              "radial-gradient(circle at 92% 14%, rgba(242, 193, 78, 0.36), transparent 46%), linear-gradient(135deg, #cf561d 0%, #832712 100%)",
          }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-3 -bottom-4 select-none font-serif text-7xl leading-none text-white/10"
          >
            ॐ
          </span>
          <div className="relative flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/16 text-[#ffd670] ring-1 ring-white/25 backdrop-blur-md">
                <HandHeart className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 className="font-serif text-lg leading-tight text-white sm:text-xl">
                  सहयोग व डेवलपर पेज
                </h2>
                <p className="mt-0.5 truncate text-[11px] text-white/90 sm:text-xs">
                  सेवा-सहयोग, सुझाव भेजें व केंद्रीकृत अप्रूव पैनल
                </p>
              </div>
            </div>
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/18 text-white ring-1 ring-white/25">
              <ChevronRight className="size-4" />
            </span>
          </div>
        </Link>

        {/* Preferences + Font Studio + Panchang & City Search */}
        <section className="card-elevated space-y-2.5 p-3.5 sm:p-4">
          <h2 className="font-serif text-lg text-fg">ऐप की सेटिंग्स</h2>

          {/* Theme Selector: Explicit Dark vs Light */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-2/70 px-3 py-2">
            <div>
              <p className="text-sm font-medium text-fg">रंग-रूप (थीम)</p>
              <p className="text-[11px] text-muted">
                {isLight ? "सवेरा (सिल्क आइवरी) थीम सक्रिय" : "रात्रि (ऑब्सिडियन डार्क) थीम सक्रिय"}
              </p>
            </div>
            <div className="inline-flex rounded-full bg-surface p-0.5 shadow-[0_0_0_1px_var(--color-line)]">
              <button
                type="button"
                onClick={() => setTheme("dark")}
                aria-pressed={!isLight}
                className={`inline-flex min-h-8 items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-all ${
                  !isLight
                    ? "bg-accent text-accent-fg shadow-xs"
                    : "text-muted hover:text-fg"
                }`}
              >
                <Moon className="size-3.5" />
                <span>डार्क</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme("light")}
                aria-pressed={isLight}
                className={`inline-flex min-h-8 items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-all ${
                  isLight
                    ? "bg-accent text-accent-fg shadow-xs"
                    : "text-muted hover:text-fg"
                }`}
              >
                <Sun className="size-3.5" />
                <span>लाइट</span>
              </button>
            </div>
          </div>

          {/* Panchang Summary + Full City Search */}
          <CityPickerCard
            compact
            headerSlot={
              todayPanchang ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/50 bg-surface/55 px-3.5 py-2 text-[11px]">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-fg">
                    <span className="inline-flex items-center gap-1 font-semibold text-accent">
                      <CalendarDays className="size-3.5" />
                      {todayPanchang.masa} {todayPanchang.pakshaShort} {todayPanchang.tithiName}
                    </span>
                    <span className="inline-flex items-center gap-1 text-muted tabular-nums">
                      <Sunrise className="size-3 text-gold" />
                      {formatIstTime(todayPanchang.sunrise, city.timeZone)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-muted tabular-nums">
                      <Sunset className="size-3 text-accent" />
                      {formatIstTime(todayPanchang.sunset, city.timeZone)}
                    </span>
                    {todayPanchang.isVichhudo ? (
                      <span className="rounded-full bg-purple-500/14 px-2 py-0.5 text-[10px] font-semibold text-purple-700 dark:text-purple-300">
                        विदर
                      </span>
                    ) : null}
                  </div>
                  <Link
                    to="/panchang"
                    className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-accent hover:underline"
                  >
                    <span>पंचांग</span>
                    <ChevronRight className="size-3.5" />
                  </Link>
                </div>
              ) : null
            }
          />

          {/* Brightness / Darkness Fine Control */}
          <div className="rounded-xl bg-surface-2/70 px-3 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-fg">रंग की ब्राइटनेस व डार्कनेस</p>
                <p className="text-[11px] text-muted">
                  अपनी आँखों के आराम के अनुसार रंग गहरा या हल्का करें
                </p>
              </div>
              <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-semibold tabular-nums text-accent shadow-[0_0_0_1px_var(--color-line)]">
                {hydrated ? brightness : defaultThemeBrightness}%
              </span>
            </div>

            <div className="mt-2 flex items-center gap-2.5">
              <span className="text-[11px] font-medium text-muted">गहरा</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={hydrated ? brightness : defaultThemeBrightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                aria-label="रंग की ब्राइटनेस और डार्कनेस"
                className="h-1.5 flex-1 cursor-pointer accent-[var(--color-accent)]"
              />
              <span className="text-[11px] font-medium text-muted">हल्का / उजला</span>
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {[
                { label: "गहरा (20%)", value: 20 },
                { label: "संतुलित (45%)", value: 45 },
                { label: "हल्का (65%)", value: 65 },
                { label: "उजला (90%)", value: 90 },
              ].map((preset) => {
                const active = (hydrated ? brightness : defaultThemeBrightness) === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setBrightness(preset.value)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                      active
                        ? "bg-accent text-accent-fg shadow-xs"
                        : "bg-surface text-muted shadow-[0_0_0_1px_var(--color-line)] hover:text-fg"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <FontStudio embedded />
        </section>

        {/* Modern Spiritual Progress Section */}
        <section className="card-elevated relative overflow-hidden border border-gold/20 bg-gradient-to-br from-surface via-surface to-gold/5 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-lg bg-accent/15 text-accent">
                <Sparkles className="size-3.5" />
              </span>
              <h2 className="font-serif text-lg leading-tight text-fg">आपकी आध्यात्मिक प्रगति</h2>
            </div>
            <Link
              to="/jaap"
              className="inline-flex items-center gap-1 rounded-full bg-surface-2/85 px-2.5 py-0.5 text-[10px] font-medium text-muted ring-1 ring-line/60 hover:text-fg"
            >
              <span>ध्यान:</span>
              <strong className="tabular-nums text-fg">
                {hydrated ? dhyanSessions : 0} सत्र · {hydrated ? dhyanMinutes : 0} मि
              </strong>
            </Link>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <Link
              to="/saved"
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-line/70 bg-gradient-to-b from-surface-2/70 to-surface-2/35 p-2.5 transition-all hover:border-accent/40 active:scale-[0.98]"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="grid size-7 place-items-center rounded-lg bg-accent/15 text-accent">
                  <Bookmark className="size-3.5" />
                </span>
                <span className="rounded-full bg-surface/80 px-1.5 py-0.5 text-[9px] font-medium text-muted">
                  संग्रह
                </span>
              </div>
              <div className="mt-2">
                <p className="font-serif text-xl leading-none font-bold tabular-nums text-fg">
                  {totalSaved}
                </p>
                <p className="mt-1 text-[11px] font-medium text-muted">सहेजे पाठ</p>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-surface/80">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-accent to-gold transition-all duration-300"
                  style={{ width: totalSaved > 0 ? "100%" : "18%" }}
                />
              </div>
            </Link>

            <Link
              to="/path"
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-line/70 bg-gradient-to-b from-surface-2/70 to-surface-2/35 p-2.5 transition-all hover:border-accent/40 active:scale-[0.98]"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="grid size-7 place-items-center rounded-lg bg-accent/15 text-accent">
                  <Flame className="size-3.5" />
                </span>
                <span className="rounded-full bg-accent/12 px-1.5 py-0.5 text-[9px] font-semibold tabular-nums text-accent">
                  {havanPct}%
                </span>
              </div>
              <div className="mt-2">
                <p className="font-serif text-xl leading-none font-bold tabular-nums text-fg">
                  {havanCount}
                  <span className="text-[11px] font-normal text-muted">/120</span>
                </p>
                <p className="mt-1 text-[11px] font-medium text-muted">हवन शब्द</p>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-surface/80">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#e57235] to-gold transition-all duration-300"
                  style={{ width: `${Math.max(4, havanPct)}%` }}
                />
              </div>
            </Link>

            <Link
              to="/jaap"
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-line/70 bg-gradient-to-b from-surface-2/70 to-surface-2/35 p-2.5 transition-all hover:border-gold/50 active:scale-[0.98]"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="grid size-7 place-items-center rounded-lg bg-gold/15 text-gold">
                  <Sparkles className="size-3.5" />
                </span>
                <span className="rounded-full bg-gold/12 px-1.5 py-0.5 text-[9px] font-semibold tabular-nums text-gold">
                  {currentBead}/108
                </span>
              </div>
              <div className="mt-2">
                <p className="font-serif text-xl leading-none font-bold tabular-nums text-fg">
                  {hydrated ? rounds : 0}
                </p>
                <p className="mt-1 text-[11px] font-medium text-muted">जाप माला</p>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-surface/80">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-gold to-accent transition-all duration-300"
                  style={{ width: `${Math.max(6, beadPct)}%` }}
                />
              </div>
            </Link>
          </div>
        </section>

        {/* Rewritten Modern Compact Developer Card (Responsive for 6.3"–6.78" screens) */}
        <section className="card-elevated relative overflow-hidden border border-gold/25 bg-surface">
          <div
            aria-hidden="true"
            className="h-1.5 w-full bg-gradient-to-r from-[#e57235] via-[#f0ba58] to-[#b83f16]"
          />
          <div className="p-3.5 sm:p-4">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#e57235]/20 via-accent/15 to-gold/20 text-accent ring-1 ring-gold/30">
                  <Code2 className="size-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold tracking-wide text-accent uppercase">
                      डेवलपर परिचय
                    </span>
                    <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-semibold text-gold">
                      v{APP_BUILD_VERSION}
                    </span>
                  </div>
                  <h2 className="mt-0.5 truncate font-serif text-lg font-semibold leading-tight text-fg sm:text-xl">
                    {info.developerName}
                  </h2>
                  <p className="truncate text-[11px] text-muted">{info.developerRole}</p>
                </div>
              </div>

              {info.developerPlace ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[10px] font-medium text-fg ring-1 ring-line/70">
                  <MapPin className="size-3 text-accent" />
                  <span>{info.developerPlace}</span>
                </span>
              ) : null}
            </div>

            <p className="mt-2.5 rounded-xl bg-surface-2/65 px-3 py-2.5 text-xs leading-relaxed text-fg/90 ring-1 ring-line/60 sm:text-sm">
              {info.developerBio}
            </p>

            {(isValidEmailAddress(info.developerEmail) || info.developerWebsite.trim()) ? (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {isValidEmailAddress(info.developerEmail) ? (
                  <a
                    href={`mailto:${info.developerEmail.trim()}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-[11px] font-medium text-fg ring-1 ring-line hover:bg-line"
                  >
                    <Mail className="size-3 text-accent" />
                    <span>{info.developerEmail.trim()}</span>
                  </a>
                ) : null}
                {info.developerWebsite.trim() ? (
                  <a
                    href={info.developerWebsite.trim()}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-[11px] font-medium text-fg ring-1 ring-line hover:bg-line"
                  >
                    <Globe className="size-3 text-accent" />
                    <span>वेबसाइट</span>
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>

        {/* Android APK + iOS Safari PWA Install Grid (Side by Side on Tablet/Desktop, Compact Stack on Mobile) */}
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {/* Android App Card */}
          <section className="card-elevated flex flex-col justify-between gap-2.5 border border-accent/25 bg-gradient-to-br from-accent/8 via-surface to-surface p-3.5 sm:p-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent/18 text-accent">
                    <Smartphone className="size-4.5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate font-serif text-base font-semibold text-fg">
                      Android ऐप (APK)
                    </h2>
                    <p className="text-[11px] text-muted">सीधे इन-ऐप अपडेट सुविधा</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={apkChecking || apkDownloading}
                  onClick={() => void checkApkNow()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[10px] font-medium text-muted ring-1 ring-line hover:text-fg disabled:opacity-50"
                >
                  <RefreshCw className={`size-3 ${apkChecking ? "animate-spin" : ""}`} />
                  <span>{apkChecking ? "जांच…" : "जांचें"}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                <span className="rounded-full bg-surface-2 px-2 py-0.5 font-medium tabular-nums text-fg ring-1 ring-line">
                  {installedApp.isNative ? "इंस्टॉल्ड:" : "वर्ज़न:"}{" "}
                  <strong className="text-accent">v{installedApp.versionName}</strong>
                </span>
                <span className="rounded-full bg-accent/15 px-2 py-0.5 font-medium tabular-nums text-accent">
                  नवीनतम: {apkRelease.tag}
                  {apkRelease.sizeMb ? ` · ${apkRelease.sizeMb}` : ""}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-medium ${
                    hasUpdate ? "bg-gold/18 text-gold" : "bg-good/15 text-good"
                  }`}
                >
                  {hasUpdate ? "नया अपडेट उपलब्ध" : "अप-टू-डेट ✓"}
                </span>
              </div>

              {apkProgress !== null ? (
                <div className="space-y-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-accent to-gold transition-all duration-200"
                      style={{ width: `${apkProgress}%` }}
                    />
                  </div>
                  <p className="text-right text-[10px] font-medium tabular-nums text-muted">
                    {apkProgress}%
                  </p>
                </div>
              ) : null}
            </div>

            <div className="space-y-1.5">
              {hasUpdate || !installedApp.isNative ? (
                <button
                  type="button"
                  disabled={apkDownloading}
                  onClick={() => void startApkDownload()}
                  className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-accent-fg shadow-xs transition-transform active:scale-[0.98] disabled:opacity-60"
                >
                  <Download className="size-3.5" />
                  <span>
                    {apkDownloading
                      ? apkProgress !== null
                        ? `डाउनलोड… ${apkProgress}%`
                        : "डाउनलोड हो रहा है…"
                      : hasUpdate
                        ? `ऐप को अपडेट करें (${apkRelease.tag})`
                        : `Android APK डाउनलोड करें (${apkRelease.tag})`}
                  </span>
                </button>
              ) : (
                <div className="flex items-center justify-center gap-1.5 rounded-xl bg-good/12 px-3 py-2 text-xs font-semibold text-good ring-1 ring-good/25">
                  <Check className="size-3.5" />
                  <span>ऐप नवीनतम संस्करण (v{installedApp.versionName}) पर अप-टू-डेट है</span>
                </div>
              )}
              {apkStatus ? <p className="text-[11px] font-medium text-good">{apkStatus}</p> : null}
              {apkError ? <p className="text-[11px] font-medium text-bad">{apkError}</p> : null}
            </div>
          </section>

          {/* iOS (iPhone / iPad Safari Add to Home Screen) Card */}
          <section className="card-elevated flex flex-col justify-between gap-2.5 border border-gold/25 bg-gradient-to-br from-gold/8 via-surface to-surface p-3.5 sm:p-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gold/18 text-gold">
                  <Compass className="size-4.5" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate font-serif text-base font-semibold text-fg">
                    iOS / iPhone पर ऐप चलाएँ
                  </h2>
                  <p className="text-[11px] text-muted">Safari द्वारा बिना APK के होम स्क्रीन ऐप</p>
                </div>
              </div>

              <ol className="space-y-1 rounded-xl bg-surface-2/70 p-2.5 text-[11px] leading-relaxed text-fg/90 ring-1 ring-line/60">
                <li>
                  <strong className="text-accent">1.</strong> iPhone के <strong>Safari</strong> ब्राउज़र में{" "}
                  <span className="font-mono text-[10px] text-gold">bishnoi-shabadwani.vercel.app</span> खोलें।
                </li>
                <li>
                  <strong className="text-accent">2.</strong> नीचे मध्य में <strong>Share (⬆️)</strong> बटन पर टैप करें।
                </li>
                <li>
                  <strong className="text-accent">3.</strong>{" "}
                  <strong>&quot;Add to Home Screen&quot;</strong> चुनें — फुल-स्क्रीन ऐप तैयार हो जाएगा।
                </li>
              </ol>
            </div>

            <button
              type="button"
              onClick={() => {
                void navigator.clipboard
                  ?.writeText("https://bishnoi-shabadwani.vercel.app")
                  .then(() => {
                    setIosCopied(true);
                    window.setTimeout(() => setIosCopied(false), 1800);
                  })
                  .catch(() => undefined);
              }}
              className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-surface-2 px-3.5 py-2 text-xs font-semibold text-fg ring-1 ring-line transition-colors hover:bg-line active:scale-[0.98]"
            >
              {iosCopied ? <Check className="size-3.5 text-good" /> : <Copy className="size-3.5 text-accent" />}
              <span>{iosCopied ? "Safari लिंक कॉपी हुआ ✓" : "Safari के लिए लिंक कॉपी करें"}</span>
            </button>
          </section>
        </div>

        {/* Compact Share App Card */}
        <section className="card-elevated p-3.5">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">
                <Share2 className="size-4" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate font-serif text-base font-medium text-fg">
                  ऐप परिवार व सत्संग में साझा करें
                </h2>
                <p className="truncate text-[11px] text-muted">
                  बिश्नोई शब्दवाणी का लिंक सीधे शेयर मेन्यू से भेजें
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleShareApp()}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-fg shadow-xs transition-transform active:scale-95"
            >
              {shareMsg ? <Check className="size-3.5" /> : <Share2 className="size-3.5" />}
              <span>{shareMsg ? "शेयर हुआ" : "शेयर करें"}</span>
            </button>
          </div>
          {shareMsg ? <p className="mt-1.5 text-[11px] font-medium text-good">{shareMsg}</p> : null}
        </section>

        {/* Disclaimer */}
        <section className="card-elevated border border-gold/25 bg-gradient-to-br from-gold/10 via-surface to-surface p-3.5">
          <div className="flex items-start gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-gold/18 text-gold">
              <Info className="size-4" />
            </span>
            <div>
              <h2 className="font-serif text-sm font-semibold text-fg sm:text-base">{branding.disclaimerTitle}</h2>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted sm:text-xs">{branding.disclaimerBody}</p>
            </div>
          </div>
        </section>

        {/* Privacy Policy Summary Card */}
        <section className="card-elevated border border-good/25 bg-gradient-to-br from-good/8 via-surface to-surface p-3.5">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-good/15 text-good">
                <ShieldCheck className="size-4" />
              </span>
              <div>
                <h2 className="font-serif text-sm font-semibold text-fg sm:text-base">
                  गोपनीयता नीति (Privacy Policy)
                </h2>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted sm:text-xs">
                  यह ऐप न तो आपका कोई व्यक्तिगत डेटा एकत्र (collect) करता है और न ही किसी
                  थर्ड-पार्टी के साथ साझा करता है। आपकी जाप, ध्यान व सेटिंग्स केवल आपके डिवाइस पर
                  सुरक्षित रहती हैं।
                </p>
              </div>
            </div>
            <Link
              to="/privacy"
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-2 px-3 py-1 text-[11px] font-semibold text-fg ring-1 ring-line transition-colors hover:bg-line"
            >
              <span>पढ़ें</span>
              <ChevronRight className="size-3.5 text-muted" />
            </Link>
          </div>
        </section>

        {/* Gentle Blessing Footer + Ornament Divider */}
        <footer className="pt-2 text-center">
          <div className="inline-flex items-center justify-center gap-2 text-xs leading-relaxed text-muted">
            <Heart className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
            <p>
              इस आध्यात्मिक यात्रा का हिस्सा बनने के लिए धन्यवाद।
              <br />
              आप सदैव शांत और आनंदित रहें।
            </p>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-line/70" />
            <span className="text-xs text-muted" aria-hidden="true">
              ✦
            </span>
            <span className="h-px flex-1 bg-line/70" />
          </div>
        </footer>
      </div>
    </main>
  );
}

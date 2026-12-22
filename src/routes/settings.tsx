import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bookmark,
  Check,
  ChevronRight,
  Clock,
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
} from "lucide-react";
import { useEffect, useState } from "react";
import { isValidEmailAddress } from "@/components/developer-contact";
import { FontStudio } from "@/components/font-studio";
import { PageHeader } from "@/components/reader";
import { useApkUpdater } from "@/lib/apk-updater";
import { useAppBranding } from "@/lib/app-overrides";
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
    <main className="fade-up pb-24">
      <PageHeader
        backTo="/"
        title="सेटिंग्स"
        subtitle="रंग-रूप, पंचांग शहर, डेवलपर परिचय व ऐप अपडेट"
      />

      <div className="space-y-4 px-3 pt-3 pb-8 sm:px-4 md:px-0">
        {/* 1. Modern Sleek Spiritual Progress Overview */}
        <section className="card-elevated relative overflow-hidden border border-gold/25 bg-gradient-to-br from-surface via-surface to-gold/6 p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-lg bg-accent/16 text-accent">
                <Sparkles className="size-3.5" />
              </span>
              <h2 className="font-serif text-base font-semibold leading-tight text-fg sm:text-lg">
                आपकी आध्यात्मिक प्रगति
              </h2>
            </div>
            <span className="rounded-full bg-gold/14 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-gold ring-1 ring-gold/25">
              {havanPct}% हवन · {hydrated ? rounds : 0} माला
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
            <Link
              to="/path"
              className="flex items-center gap-2.5 rounded-2xl border border-line/65 bg-surface-2/60 px-3 py-2.5 transition-all duration-150 hover:border-accent/45 hover:bg-surface-2 active:scale-[0.98]"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-accent/16 text-accent">
                <Flame className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-1">
                  <span className="truncate text-[11px] font-semibold text-fg">हवन पाठ</span>
                  <span className="text-[10px] font-bold tabular-nums text-accent">
                    {havanCount}/120
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#d4521c] via-[#ef8a3a] to-gold transition-[width] duration-300"
                    style={{ width: `${Math.max(4, havanPct)}%` }}
                  />
                </div>
              </div>
            </Link>

            <Link
              to="/jaap"
              className="flex items-center gap-2.5 rounded-2xl border border-line/65 bg-surface-2/60 px-3 py-2.5 transition-all duration-150 hover:border-gold/55 hover:bg-surface-2 active:scale-[0.98]"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-gold/16 text-gold">
                <Sparkles className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-1">
                  <span className="truncate text-[11px] font-semibold text-fg">जाप माला</span>
                  <span className="text-[10px] font-bold tabular-nums text-gold">
                    {hydrated ? rounds : 0} ({currentBead}/108)
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-gold to-accent transition-[width] duration-300"
                    style={{ width: `${Math.max(5, beadPct)}%` }}
                  />
                </div>
              </div>
            </Link>

            <Link
              to="/jaap"
              className="flex items-center gap-2.5 rounded-2xl border border-line/65 bg-surface-2/60 px-3 py-2.5 transition-all duration-150 hover:border-accent/45 hover:bg-surface-2 active:scale-[0.98]"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-accent/14 text-accent">
                <Clock className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-fg">ध्यान साधना</p>
                <p className="mt-0.5 text-[10px] font-medium tabular-nums text-muted">
                  {hydrated ? dhyanSessions : 0} सत्र · {hydrated ? dhyanMinutes : 0} मि
                </p>
              </div>
            </Link>

            <Link
              to="/saved"
              className="flex items-center gap-2.5 rounded-2xl border border-line/65 bg-surface-2/60 px-3 py-2.5 transition-all duration-150 hover:border-accent/45 hover:bg-surface-2 active:scale-[0.98]"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-gold/15 text-gold">
                <Bookmark className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-fg">सहेजे पाठ</p>
                <p className="mt-0.5 text-[10px] font-medium tabular-nums text-muted">
                  {totalSaved} संग्रह
                </p>
              </div>
            </Link>
          </div>
        </section>

        {/* 2. Combined Developer Profile + Sahayog Hub + Share */}
        <section className="card-elevated relative overflow-hidden border border-gold/25 bg-surface">
          <div
            aria-hidden="true"
            className="h-1.5 w-full bg-gradient-to-r from-[#d4521c] via-[#f4b961] to-[#a93811]"
          />
          <div className="space-y-3 p-3.5 sm:p-4">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#e57235]/20 via-accent/15 to-gold/20 text-accent ring-1 ring-gold/30">
                  <Code2 className="size-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold tracking-wide text-accent uppercase">
                      डेवलपर परिचय एवं सहयोग
                    </span>
                    <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-gold">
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

            <p className="rounded-xl bg-surface-2/60 px-3 py-2.5 text-xs leading-relaxed text-fg/90 ring-1 ring-line/55 sm:text-sm">
              {info.developerBio}
            </p>

            {(isValidEmailAddress(info.developerEmail) || info.developerWebsite.trim()) ? (
              <div className="flex flex-wrap gap-1.5">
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

            <div className="grid grid-cols-1 gap-2 border-t border-line/60 pt-3 sm:grid-cols-[1fr_auto]">
              <Link
                to="/sahayog"
                className="card-interactive relative flex items-center justify-between gap-2.5 overflow-hidden rounded-xl px-4 py-2.5 text-white shadow-[0_10px_22px_-12px_rgba(196,81,26,0.5)]"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 92% 14%, rgba(244, 185, 97, 0.36), transparent 48%), linear-gradient(135deg, #cf561d 0%, #832712 100%)",
                }}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <HandHeart className="size-4.5 shrink-0 text-[#ffd984]" />
                  <div className="min-w-0">
                    <p className="truncate font-serif text-sm font-semibold leading-tight text-white sm:text-base">
                      सहयोग व डेवलपर पेज
                    </p>
                    <p className="truncate text-[10px] text-white/85">
                      सेवा-सहयोग, सुझाव, संपादन व अप्रूवल
                    </p>
                  </div>
                </div>
                <ChevronRight className="size-4 shrink-0 text-white/90" />
              </Link>

              <button
                type="button"
                onClick={() => void handleShareApp()}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-surface-2 px-4 py-2 text-xs font-semibold text-fg ring-1 ring-line transition-all hover:bg-line active:scale-95"
              >
                {shareMsg ? <Check className="size-4 text-good" /> : <Share2 className="size-4 text-accent" />}
                <span>{shareMsg ? "शेयर हुआ ✓" : "ऐप शेयर करें"}</span>
              </button>
            </div>
          </div>
        </section>

        {/* 3. Appearance & Reading Preferences */}
        <section className="space-y-2">
          <h2 className="px-1 text-[11px] font-semibold tracking-wide text-muted uppercase">
            रंग-रूप व पठन
          </h2>
          <div className="card-elevated space-y-2.5 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-2/65 px-3 py-2.5">
              <div>
                <p className="text-sm font-medium text-fg">रंग-रूप (थीम)</p>
                <p className="text-[11px] text-muted">
                  {isLight ? "सवेरा (सिल्क आइवरी) थीम सक्रिय" : "रात्रि (वॉर्म एस्प्रेसो डार्क) थीम सक्रिय"}
                </p>
              </div>
              <div className="inline-flex rounded-full bg-surface p-0.5 shadow-[0_0_0_1px_var(--color-line)]">
                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  aria-pressed={!isLight}
                  className={`inline-flex min-h-8 items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-all ${
                    !isLight ? "bg-accent text-accent-fg shadow-xs" : "text-muted hover:text-fg"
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
                    isLight ? "bg-accent text-accent-fg shadow-xs" : "text-muted hover:text-fg"
                  }`}
                >
                  <Sun className="size-3.5" />
                  <span>लाइट</span>
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-surface-2/65 px-3 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-fg">ब्राइटनेस व डार्कनेस</p>
                  <p className="text-[11px] text-muted">
                    आँखों के आराम के अनुसार रंग गहरा या हल्का करें
                  </p>
                </div>
                <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold tabular-nums text-accent ring-1 ring-line">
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
                <span className="text-[11px] font-medium text-muted">उजला</span>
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
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-all ${
                        active
                          ? "bg-accent text-accent-fg shadow-xs"
                          : "bg-surface text-muted ring-1 ring-line hover:text-fg"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <FontStudio embedded />
          </div>
        </section>

        {/* 4. Refined App Download & Update Section */}
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[11px] font-semibold tracking-wide text-muted uppercase">
              ऐप डाउनलोड व अपडेट
            </h2>
            <button
              type="button"
              disabled={apkChecking || apkDownloading}
              onClick={() => void checkApkNow()}
              className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-[10px] font-medium text-muted ring-1 ring-line transition-colors hover:text-fg disabled:opacity-50"
            >
              <RefreshCw className={`size-3 ${apkChecking ? "animate-spin" : ""}`} />
              <span>{apkChecking ? "जांच…" : "अपडेट जांचें"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {/* Android APK Card */}
            <div className="card-elevated flex flex-col justify-between gap-3 border border-accent/25 bg-gradient-to-br from-accent/10 via-surface to-surface p-4">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/18 text-accent ring-1 ring-accent/25">
                      <Smartphone className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate font-serif text-base font-semibold text-fg">
                        Android ऐप (APK)
                      </h3>
                      <p className="text-[11px] text-muted">
                        सीधे इन-ऐप डाउनलोड व इंस्टॉल
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      hasUpdate
                        ? "bg-gold/18 text-gold ring-1 ring-gold/30"
                        : "bg-good/14 text-good ring-1 ring-good/25"
                    }`}
                  >
                    {hasUpdate ? "अपडेट उपलब्ध" : "नवीनतम"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-surface-2/65 p-2 text-center text-[11px] ring-1 ring-line/55">
                  <div>
                    <p className="text-[10px] text-muted">
                      {installedApp.isNative ? "इंस्टॉल्ड" : "वर्ज़न"}
                    </p>
                    <p className="font-bold tabular-nums text-fg">v{installedApp.versionName}</p>
                  </div>
                  <div className="border-l border-line/70">
                    <p className="text-[10px] text-muted">नवीनतम</p>
                    <p className="font-bold tabular-nums text-accent">
                      {apkRelease.tag}
                      {apkRelease.sizeMb ? ` · ${apkRelease.sizeMb}` : ""}
                    </p>
                  </div>
                </div>

                {apkProgress !== null ? (
                  <div className="space-y-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-accent to-gold transition-all duration-200"
                        style={{ width: `${apkProgress}%` }}
                      />
                    </div>
                    <p className="text-right text-[10px] font-semibold tabular-nums text-accent">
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
                    className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-fg shadow-xs transition-all active:scale-[0.98] disabled:opacity-60"
                  >
                    <Download className="size-3.5" />
                    <span>
                      {apkDownloading
                        ? apkProgress !== null
                          ? `डाउनलोड… ${apkProgress}%`
                          : "डाउनलोड हो रहा है…"
                        : hasUpdate
                          ? `ऐप अपडेट करें (${apkRelease.tag})`
                          : `APK डाउनलोड करें (${apkRelease.tag})`}
                    </span>
                  </button>
                ) : (
                  <div className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-good/12 px-3 py-2 text-xs font-semibold text-good ring-1 ring-good/25">
                    <Check className="size-3.5" />
                    <span>आप नवीनतम संस्करण पर हैं</span>
                  </div>
                )}
                {apkStatus ? <p className="text-[11px] font-medium text-good">{apkStatus}</p> : null}
                {apkError ? <p className="text-[11px] font-medium text-bad">{apkError}</p> : null}
              </div>
            </div>

            {/* iOS Safari App Card */}
            <div className="card-elevated flex flex-col justify-between gap-3 border border-gold/25 bg-gradient-to-br from-gold/10 via-surface to-surface p-4">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold/18 text-gold ring-1 ring-gold/25">
                    <Compass className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate font-serif text-base font-semibold text-fg">
                      iPhone / iPad (iOS)
                    </h3>
                    <p className="text-[11px] text-muted">Safari से होम स्क्रीन पर जोड़ें</p>
                  </div>
                </div>

                <div className="space-y-1.5 rounded-xl bg-surface-2/65 p-2.5 text-[11px] leading-snug text-fg/90 ring-1 ring-line/55">
                  <p>
                    <strong className="text-accent">1.</strong> Safari में{" "}
                    <span className="font-mono text-[10px] text-gold">
                      bishnoi-shabadwani.vercel.app
                    </span>{" "}
                    खोलें।
                  </p>
                  <p>
                    <strong className="text-accent">2.</strong> नीचे <strong>Share</strong> बटन दबाएँ।
                  </p>
                  <p>
                    <strong className="text-accent">3.</strong>{" "}
                    <strong>&quot;Add to Home Screen&quot;</strong> चुनें।
                  </p>
                </div>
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
                className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-surface-2 px-4 py-2 text-xs font-semibold text-fg ring-1 ring-line transition-all hover:bg-line active:scale-[0.98]"
              >
                {iosCopied ? (
                  <Check className="size-3.5 text-good" />
                ) : (
                  <Copy className="size-3.5 text-accent" />
                )}
                <span>{iosCopied ? "लिंक कॉपी हुआ ✓" : "Safari लिंक कॉपी करें"}</span>
              </button>
            </div>
          </div>
        </section>

        {/* 5. Unified Disclaimer (Merged) + Privacy Policy */}
        <section className="space-y-2">
          <h2 className="px-1 text-[11px] font-semibold tracking-wide text-muted uppercase">
            अस्वीकरण एवं गोपनीयता
          </h2>

          <div className="card-elevated divide-y divide-line/60 overflow-hidden border border-line/70">
            <div className="flex items-start gap-3 p-3.5 sm:p-4">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-gold/18 text-gold">
                <Info className="size-4" />
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <h3 className="font-serif text-sm font-semibold text-fg sm:text-base">
                  {branding.disclaimerTitle}
                </h3>
                <p className="text-[11px] leading-relaxed text-muted sm:text-xs">
                  {branding.disclaimerBody}{" "}
                  <Link
                    to="/sahayog"
                    className="font-semibold text-accent underline underline-offset-2"
                  >
                    संपर्क करें
                  </Link>
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2.5 p-3.5 sm:px-4">
              <div className="flex items-center gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-good/15 text-good">
                  <ShieldCheck className="size-4" />
                </span>
                <div>
                  <h3 className="font-serif text-sm font-semibold text-fg">
                    गोपनीयता नीति (Privacy Policy)
                  </h3>
                  <p className="text-[11px] text-muted">
                    कोई व्यक्तिगत डेटा संग्रह या थर्ड-पार्टी शेयरिंग नहीं।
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
          </div>
        </section>

        {/* Centered Red Heart Blessing Footer */}
        <footer className="pt-3 text-center">
          <Heart
            className="mx-auto size-5 fill-rose-500 text-rose-500 drop-shadow-[0_2px_8px_rgba(244,63,94,0.35)]"
            aria-hidden="true"
          />
          <p className="mt-2 text-xs leading-relaxed text-muted">
            इस आध्यात्मिक यात्रा का हिस्सा बनने के लिए धन्यवाद।
            <br />
            आप सदैव शांत और आनंदित रहें।
          </p>
          <div className="mt-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-line/70" />
            <span className="text-xs text-gold/80" aria-hidden="true">
              ✦
            </span>
            <span className="h-px flex-1 bg-line/70" />
          </div>
        </footer>
      </div>
    </main>
  );
}

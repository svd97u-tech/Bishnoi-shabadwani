import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { BookOpen, CircleDot, Download, Home, Search, Settings, Sparkles, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useApkUpdater } from "@/lib/apk-updater";
import { useAppBranding } from "@/lib/app-overrides";
import { applyActiveFonts } from "@/lib/fonts";
import { GlobalLiveTapEditor, GlobalTextOverrideApplier } from "@/lib/global-editor";
import { isOfflineBundleOrigin } from "@/lib/remote-sync";
import { applyThemeDom, useHydrated, useVault } from "@/lib/store";

declare global {
  interface Window {
    __shabadwaniHandleBack?: () => "exit" | "handled";
  }
}

let launchSplashShown = false;

const SECTION_ROOTS = [
  "/shabad",
  "/mantra",
  "/bhajan",
  "/sakhi",
  "/aarti",
  "/kritiyan",
] as const;

function resolveBackTarget(rawPath: string): string | null {
  const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, "") : rawPath;
  if (!path || path === "/") return null;
  for (const root of SECTION_ROOTS) {
    if (path.startsWith(`${root}/`)) {
      return root;
    }
  }
  if (path === "/sahayog" || path === "/privacy") return "/settings";
  return "/";
}

function itemClass(on: boolean): string {
  return (
    "relative flex min-h-12 flex-1 select-none touch-manipulation flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1.5 text-[10px] font-medium transition-all duration-150 active:scale-95 sm:px-2 sm:text-xs " +
    (on
      ? "bg-gradient-to-b from-accent/40 to-gold/25 text-[#ffe1a6] shadow-[inset_0_0_0_1px_rgba(240,186,88,0.52)]"
      : "text-[#f2e5d4]/85 hover:bg-white/10 hover:text-white")
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const theme = useVault((s) => s.theme);
  const brightness = useVault((s) => s.brightness);
  const activeFontId = useVault((s) => s.activeFontId);
  const fontScope = useVault((s) => s.fontScope);
  const customFonts = useVault((s) => s.customFonts);
  const hydrated = useHydrated();
  const [showSplash, setShowSplash] = useState(
    () => typeof window !== "undefined" && isOfflineBundleOrigin() && !launchSplashShown,
  );
  const [fadingSplash, setFadingSplash] = useState(false);
  const { branding } = useAppBranding();
  const {
    release: updateRelease,
    installed: installedApp,
    hasUpdate,
    downloading: updateDownloading,
    progress: updateProgress,
    status: updateStatus,
    error: updateError,
    startDownload: startUpdateDownload,
  } = useApkUpdater();
  const [dismissedTag, setDismissedTag] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    applyThemeDom(theme, brightness);
    applyActiveFonts(activeFontId, fontScope, customFonts);
  }, [hydrated, theme, brightness, activeFontId, fontScope, customFonts]);

  useEffect(() => {
    if (!showSplash || !hydrated) return;
    launchSplashShown = true;
    const tFade = window.setTimeout(() => setFadingSplash(true), 320);
    const tHide = window.setTimeout(() => setShowSplash(false), 520);
    return () => {
      window.clearTimeout(tFade);
      window.clearTimeout(tHide);
    };
  }, [showSplash, hydrated]);

  // Non-blocking Google Fonts load after initial paint (prevents slow iOS cold load)
  useEffect(() => {
    if (typeof document === "undefined" || isOfflineBundleOrigin()) return;
    if (document.getElementById("shabadwani-google-fonts")) return;
    const link = document.createElement("link");
    link.id = "shabadwani-google-fonts";
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Mukta:wght@400;500;600;700&family=Tiro+Devanagari+Hindi&display=swap";
    document.head.appendChild(link);
  }, []);

  // Warm main routes in memory right after boot so tab taps switch in ~0ms
  useEffect(() => {
    if (showSplash || !hydrated) return;
    const timer = window.setTimeout(() => {
      const routes = ["/shabad", "/search", "/jaap", "/settings", "/panchang"] as const;
      for (const to of routes) {
        void router.preloadRoute({ to } as never).catch(() => undefined);
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [showSplash, hydrated, router]);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    if (isOfflineBundleOrigin()) return;
    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.__shabadwaniHandleBack = () => {
      const target = resolveBackTarget(window.location.pathname);
      if (target === null) return "exit";
      void router.navigate({ to: target });
      return "handled";
    };
    return () => {
      delete window.__shabadwaniHandleBack;
    };
  }, [router]);

  const shabadwaniOn = path.startsWith("/shabad") || path === "/path";
  const searchOn = path === "/search";
  const settingsOn =
    path.startsWith("/settings") || path.startsWith("/sahayog") || path.startsWith("/privacy");
  const isSingleScreen = path === "/jaap";

  return (
    <div
      className={
        isSingleScreen
          ? "relative h-[100dvh] w-full overflow-hidden bg-[#140d09] text-fg"
          : "ambient-backdrop min-h-[100dvh] w-full overflow-x-clip bg-bg pt-[env(safe-area-inset-top)] text-fg"
      }
    >
      {isSingleScreen ? (
        <div
          aria-hidden="true"
          style={{ position: "fixed", inset: 0, zIndex: 0 }}
          className="pointer-events-none overflow-hidden bg-[#140d09]"
        >
          <img
            src="/images/jaap-himalaya-bg.webp"
            alt=""
            loading="eager"
            decoding="sync"
            className="size-full object-cover object-center opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#160e0a]/34 via-[#150d09]/20 to-[#0d0805]/48" />
        </div>
      ) : null}
      {showSplash ? (
        <div
          role="status"
          aria-label="शब्दवाणी लोड हो रहा है"
          onClick={() => {
            launchSplashShown = true;
            setFadingSplash(true);
            window.setTimeout(() => setShowSplash(false), 200);
          }}
          className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-[#060403] px-6 text-center transition-opacity duration-200 ${
            fadingSplash || !isOfflineBundleOrigin() ? "pointer-events-none" : ""
          } ${fadingSplash ? "opacity-0" : "opacity-100"}`}
        >
          <div className="relative flex items-center justify-center">
            <span
              aria-hidden="true"
              className="slow-spin absolute -inset-4 rounded-full border border-dashed border-[#f0ba58]/45"
            />
            <span
              aria-hidden="true"
              className="absolute -inset-2 animate-pulse rounded-full bg-[#e57235]/20 blur-xl"
            />
            <div className="relative size-36 overflow-hidden rounded-full border-2 border-[#f0ba58]/70 bg-black p-1 shadow-[0_0_45px_rgba(229,114,53,0.45)] sm:size-40">
              <img
                src="/images/guru-logo.jpg"
                alt="श्री गुरु जम्भेश्वर भगवान"
                className="size-full rounded-full object-cover"
              />
            </div>
          </div>
          <h2 className="text-sacred mt-6 font-serif text-3xl tracking-tight">
            {branding.splashTitle}
          </h2>
          <p className="mt-1 text-xs font-medium tracking-wider text-[#f0ba58]/90">
            {branding.splashMantra}
          </p>
          <div className="mt-5 h-1 w-32 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-[#f0ba58] to-[#e57235]" />
          </div>
        </div>
      ) : null}

      {!showSplash && hasUpdate && path !== "/" && path !== "/settings" && dismissedTag !== updateRelease.tag ? (
        <div
          role="region"
          aria-label="ऐप अपडेट सूचना"
          className="sticky top-0 z-40 mx-auto w-full max-w-xl px-3 pt-[max(0.5rem,env(safe-area-inset-top))] md:max-w-3xl md:px-4 lg:max-w-5xl lg:px-6"
        >
          <div className="rounded-2xl border border-gold/40 bg-surface/95 px-3 py-2.5 shadow-[0_12px_28px_-10px_rgba(0,0,0,0.55)] backdrop-blur-md">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex min-w-0 items-start gap-2.5">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-accent/18 text-accent">
                  <Sparkles className="size-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-xs font-semibold text-fg">
                      नया ऐप अपडेट उपलब्ध ({updateRelease.tag})
                    </p>
                    <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-medium tabular-nums text-muted">
                      मौजूदा: v{installedApp.versionName}
                      {updateRelease.sizeMb ? ` · ${updateRelease.sizeMb}` : ""}
                    </span>
                  </div>
                  {updateStatus ? (
                    <p className="mt-0.5 text-[11px] text-good">{updateStatus}</p>
                  ) : updateError ? (
                    <p className="mt-0.5 text-[11px] text-bad">{updateError}</p>
                  ) : (
                    <p className="mt-0.5 text-[11px] text-muted">
                      एक क्लिक में सीधे इन-ऐप नया संस्करण डाउनलोड व इंस्टॉल करें।
                    </p>
                  )}
                  {updateProgress !== null ? (
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                      <div
                        className="h-full rounded-full bg-accent transition-all duration-200"
                        style={{ width: `${updateProgress}%` }}
                      />
                    </div>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                aria-label="अपडेट सूचना बंद करें"
                onClick={() => setDismissedTag(updateRelease.tag)}
                className="grid size-7 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"
              >
                <X className="size-3.5" />
              </button>
            </div>
            <div className="mt-2 flex items-center justify-end gap-2">
              <Link
                to="/settings"
                onClick={() => setDismissedTag(updateRelease.tag)}
                className="rounded-full bg-surface-2 px-3 py-1 text-[11px] font-medium text-muted hover:text-fg"
              >
                सेटिंग्स देखें
              </Link>
              <button
                type="button"
                disabled={updateDownloading}
                onClick={() => void startUpdateDownload()}
                className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1 text-[11px] font-medium text-accent-fg shadow-xs active:scale-95 disabled:opacity-60"
              >
                <Download className="size-3" />
                <span>
                  {updateDownloading
                    ? updateProgress !== null
                      ? `डाउनलोड… ${updateProgress}%`
                      : "डाउनलोड हो रहा है…"
                    : "अभी अपडेट करें"}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div
        className={`relative z-10 mx-auto w-full max-w-xl md:max-w-3xl md:px-4 lg:max-w-5xl lg:px-6 ${
          isSingleScreen
            ? "h-full overflow-hidden pt-[env(safe-area-inset-top)] pb-[calc(5.15rem+env(safe-area-inset-bottom))]"
            : "min-h-[100dvh] pb-28"
        }`}
      >
        {children}
      </div>

      <GlobalTextOverrideApplier routeKey={path} />
      <GlobalLiveTapEditor />

      {/* Balanced medium-height floating bottom navigation dock */}
      <nav
        aria-label="मुख्य नेविगेशन"
        className={`pointer-events-none fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t ${
          isSingleScreen
            ? "from-black/18 via-transparent to-transparent"
            : "from-black/42 via-black/12 to-transparent"
        } px-3 pt-3.5 pb-[max(0.9rem,calc(env(safe-area-inset-bottom)+0.45rem))]`}
      >
        <div
          className={`glass-dock pointer-events-auto mx-auto flex max-w-md items-center gap-1 rounded-full p-1.5 md:max-w-lg ${
            isSingleScreen ? "!bg-[#1d130d]/68 backdrop-blur-md" : ""
          }`}
        >
          <Link to="/" className={itemClass(path === "/")}>
            {path === "/" ? <span className="absolute -top-0.5 h-0.5 w-5 rounded-full bg-[#f0ba58]" /> : null}
            <Home className="size-4.5 sm:size-5" strokeWidth={path === "/" ? 2.2 : 1.85} />
            <span>होम</span>
          </Link>
          <Link to="/shabad" className={itemClass(shabadwaniOn)}>
            {shabadwaniOn ? <span className="absolute -top-0.5 h-0.5 w-5 rounded-full bg-[#f0ba58]" /> : null}
            <BookOpen className="size-4.5 sm:size-5" strokeWidth={shabadwaniOn ? 2.2 : 1.85} />
            <span>शब्दवाणी</span>
          </Link>
          <Link
            to="/search"
            onClick={() => {
              window.setTimeout(() => {
                const el = document.getElementById("global-search-input");
                if (el instanceof HTMLInputElement) el.focus();
              }, 30);
            }}
            className={itemClass(searchOn)}
          >
            {searchOn ? <span className="absolute -top-0.5 h-0.5 w-5 rounded-full bg-[#f0ba58]" /> : null}
            <Search className="size-4.5 sm:size-5" strokeWidth={searchOn ? 2.2 : 1.85} />
            <span>खोज</span>
          </Link>
          <Link to="/jaap" className={itemClass(path === "/jaap")}>
            {path === "/jaap" ? <span className="absolute -top-0.5 h-0.5 w-5 rounded-full bg-[#f0ba58]" /> : null}
            <CircleDot className="size-4.5 sm:size-5" strokeWidth={path === "/jaap" ? 2.2 : 1.85} />
            <span>जाप</span>
          </Link>
          <Link to="/settings" className={itemClass(settingsOn)}>
            {settingsOn ? <span className="absolute -top-0.5 h-0.5 w-5 rounded-full bg-[#f0ba58]" /> : null}
            <Settings className="size-4.5 sm:size-5" strokeWidth={settingsOn ? 2.2 : 1.85} />
            <span>सेटिंग</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}

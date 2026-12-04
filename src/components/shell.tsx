import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { BookOpen, CircleDot, Home, Search, Settings } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { applyActiveFonts } from "@/lib/fonts";
import { isOfflineBundleOrigin } from "@/lib/remote-sync";
import { applyThemeDom, useHydrated, useVault } from "@/lib/store";

declare global {
  interface Window {
    __jambhHandleBack?: () => "exit" | "handled";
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
  if (path === "/sahayog") return "/settings";
  return "/";
}

function itemClass(on: boolean): string {
  return (
    "relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1.5 text-[10px] font-medium transition-all duration-200 active:scale-95 sm:px-2 sm:text-xs " +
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
  const [showSplash, setShowSplash] = useState(!launchSplashShown);
  const [fadingSplash, setFadingSplash] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    applyThemeDom(theme, brightness);
    applyActiveFonts(activeFontId, fontScope, customFonts);
  }, [hydrated, theme, brightness, activeFontId, fontScope, customFonts]);

  useEffect(() => {
    if (!showSplash || !hydrated) return;
    launchSplashShown = true;
    const tFade = window.setTimeout(() => setFadingSplash(true), 780);
    const tHide = window.setTimeout(() => setShowSplash(false), 1120);
    return () => {
      window.clearTimeout(tFade);
      window.clearTimeout(tHide);
    };
  }, [showSplash, hydrated]);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    if (isOfflineBundleOrigin()) return;
    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.__jambhHandleBack = () => {
      const target = resolveBackTarget(window.location.pathname);
      if (target === null) return "exit";
      void router.navigate({ to: target });
      return "handled";
    };
    return () => {
      delete window.__jambhHandleBack;
    };
  }, [router]);

  const shabadwaniOn = path.startsWith("/shabad") || path === "/path";
  const searchOn = path === "/search";
  const settingsOn = path.startsWith("/settings") || path.startsWith("/sahayog");
  const isSingleScreen = path === "/jaap";

  return (
    <div
      className={`ambient-backdrop w-full overflow-x-clip bg-bg text-fg ${
        isSingleScreen ? "h-dvh overflow-hidden" : "min-h-dvh"
      }`}
    >
      {showSplash ? (
        <div
          role="status"
          aria-label="बिश्नोई शब्दवाणी लोड हो रहा है"
          onClick={() => {
            launchSplashShown = true;
            setFadingSplash(true);
            window.setTimeout(() => setShowSplash(false), 200);
          }}
          className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-[#060403] px-6 text-center transition-opacity duration-300 ${
            fadingSplash ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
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
          <h2 className="text-sacred mt-6 font-serif text-3xl tracking-tight">बिश्नोई शब्दवाणी</h2>
          <p className="mt-1 text-xs font-medium tracking-wider text-[#f0ba58]/90">
            ॥ विष्णु विष्णु तू भण रे प्राणी ॥
          </p>
          <div className="mt-5 h-1 w-32 overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-[#f0ba58] to-[#e57235]" />
          </div>
        </div>
      ) : null}

      <div
        className={`mx-auto w-full max-w-xl md:max-w-3xl md:px-4 lg:max-w-5xl lg:px-6 ${
          isSingleScreen
            ? "h-full overflow-hidden pb-[calc(5.25rem+env(safe-area-inset-bottom))]"
            : "min-h-dvh pb-28"
        }`}
      >
        {children}
      </div>

      {/* Darker contrast backdrop scrim + dock bar so background text never hides nav items */}
      <nav
        aria-label="मुख्य नेविगेशन"
        className="dock-safe pointer-events-none fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/45 via-black/15 to-transparent px-3 pt-4 pb-3"
      >
        <div className="glass-dock pointer-events-auto mx-auto flex max-w-md items-center gap-1 rounded-full p-1.5 md:max-w-lg">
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

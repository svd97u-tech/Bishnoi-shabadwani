import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { BookOpen, CircleDot, Home, Settings } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { applyActiveFonts } from "@/lib/fonts";
import { applyThemeDom, useHydrated, useVault } from "@/lib/store";

declare global {
  interface Window {
    __jambhHandleBack?: () => "exit" | "handled";
  }
}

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
    "relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-2 py-1.5 text-[11px] font-medium transition-all duration-200 active:scale-95 sm:text-xs " +
    (on
      ? "bg-gradient-to-b from-accent/28 to-gold/12 text-accent shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-gold)_42%,transparent)]"
      : "text-fg/80 hover:bg-white/10 hover:text-fg")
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

  useEffect(() => {
    if (!hydrated) return;
    applyThemeDom(theme, brightness);
    applyActiveFonts(activeFontId, fontScope, customFonts);
  }, [hydrated, theme, brightness, activeFontId, fontScope, customFonts]);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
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
  const settingsOn = path.startsWith("/settings") || path.startsWith("/sahayog");
  const isSingleScreen = path === "/jaap";

  return (
    <div
      className={`ambient-backdrop w-full overflow-x-clip bg-bg text-fg ${
        isSingleScreen ? "h-dvh overflow-hidden" : "min-h-dvh"
      }`}
    >
      <div
        className={`mx-auto w-full max-w-xl md:max-w-3xl md:px-4 lg:max-w-5xl lg:px-6 ${
          isSingleScreen
            ? "h-full overflow-hidden pb-[calc(5.25rem+env(safe-area-inset-bottom))]"
            : "min-h-dvh pb-28"
        }`}
      >
        {children}
      </div>
      <nav
        aria-label="मुख्य नेविगेशन"
        className="dock-safe pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-3"
      >
        <div className="glass-dock pointer-events-auto mx-auto flex max-w-md items-center gap-1.5 rounded-full p-1.5 md:max-w-lg">
          <Link to="/" className={itemClass(path === "/")}>
            {path === "/" ? <span className="absolute -top-0.5 h-0.5 w-5 rounded-full bg-gold" /> : null}
            <Home className="size-5" strokeWidth={path === "/" ? 2.15 : 1.75} />
            <span>होम</span>
          </Link>
          <Link to="/shabad" className={itemClass(shabadwaniOn)}>
            {shabadwaniOn ? <span className="absolute -top-0.5 h-0.5 w-5 rounded-full bg-gold" /> : null}
            <BookOpen className="size-5" strokeWidth={shabadwaniOn ? 2.15 : 1.75} />
            <span>शब्दवाणी</span>
          </Link>
          <Link to="/jaap" className={itemClass(path === "/jaap")}>
            {path === "/jaap" ? <span className="absolute -top-0.5 h-0.5 w-5 rounded-full bg-gold" /> : null}
            <CircleDot className="size-5" strokeWidth={path === "/jaap" ? 2.15 : 1.75} />
            <span>जाप</span>
          </Link>
          <Link to="/settings" className={itemClass(settingsOn)}>
            {settingsOn ? <span className="absolute -top-0.5 h-0.5 w-5 rounded-full bg-gold" /> : null}
            <Settings className="size-5" strokeWidth={settingsOn ? 2.15 : 1.75} />
            <span>सेटिंग</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}

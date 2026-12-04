import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, Flame, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { shabadById, type Shabad } from "@/data/content";
import {
  BookmarkButton,
  FontControls,
  VerseBlock,
} from "@/components/reader";
import { useSmoothSwipe } from "@/components/swipe-deck";
import { listShabadOverrides } from "@/lib/shared-texts";
import { useHydrated, useVault } from "@/lib/store";

export const Route = createFileRoute("/path")({
  head: () => ({ meta: [{ title: "हवन पाठ · शब्दवाणी" }] }),
  component: PathPage,
});

function PathPage() {
  const havanAt = useVault((s) => s.havanAt);
  const setHavanAt = useVault((s) => s.setHavanAt);
  const hydrated = useHydrated();
  const [overrides, setOverrides] = useState<Record<number, Shabad>>({});
  const shabad = overrides[havanAt] ?? shabadById(havanAt);

  const swipe = useSmoothSwipe({
    itemKey: havanAt,
    canPrev: havanAt > 1,
    canNext: havanAt < 120,
    onPrev: () => setHavanAt(havanAt - 1),
    onNext: () => setHavanAt(havanAt + 1),
    scrollTopOnChange: true,
    fullScreen: true,
  });

  useEffect(() => {
    let active = true;
    void listShabadOverrides()
      .then((rows) => {
        if (!active) return;
        const map: Record<number, Shabad> = {};
        for (const r of rows) map[r.id] = r;
        setOverrides(map);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target;
      if (target instanceof HTMLElement && target.closest("input, textarea")) return;
      if (e.key === "ArrowRight" && havanAt < 120) setHavanAt(havanAt + 1);
      if (e.key === "ArrowLeft" && havanAt > 1) setHavanAt(havanAt - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [havanAt, setHavanAt]);

  if (!hydrated || !shabad) {
    return (
      <main className="px-4 pt-8">
        <div className="card-elevated p-6">
          <h1 className="font-serif text-3xl">हवन पाठ</h1>
          <p className="mt-2 text-muted">पाठ खुल रहा है…</p>
        </div>
      </main>
    );
  }

  const done = havanAt >= 120;
  const pct = Math.round((shabad.id / 120) * 100);

  return (
    <main className="min-h-[calc(100dvh-7rem)] touch-pan-y pb-6">
      <header className="glass-header sticky top-0 z-20 px-3 pt-3.5 pb-3 sm:px-4 md:rounded-b-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-fg shadow-sm">
              <Flame className="size-5" />
            </span>
            <div>
              <p className="text-xs font-medium text-accent">शब्दवाणी · हवन पाठ</p>
              <h1 className="font-serif text-2xl leading-tight">शब्द {shabad.id}</h1>
            </div>
          </div>
          <div className="flex items-center gap-0.5">
            <BookmarkButton id={shabad.id} />
          </div>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2 p-0.5 ring-1 ring-line/60">
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent via-gold to-[#ffd782] transition-all duration-500 shadow-[0_0_10px_rgba(240,186,88,0.5)]"
              style={{ width: `${Math.max(4, pct)}%` }}
            />
          </div>
          <span className="shrink-0 rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-accent ring-1 ring-accent/25">
            {shabad.id} / 120 ({pct}%)
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-2xl touch-pan-y overflow-x-hidden" {...swipe.bind}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-4 sm:px-4">
          <FontControls />
          <div className="flex items-center gap-2">
            <Link
              to="/shabad"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-3.5 py-2 text-xs font-medium text-fg shadow-[0_0_0_1px_var(--color-line)] hover:bg-surface-2"
            >
              <BookOpen className="size-3.5 text-accent" />
              <span>सूची</span>
            </Link>
            <Link
              to="/shabad/$id"
              params={{ id: String(shabad.id) }}
              className="inline-flex min-h-11 items-center gap-1 rounded-full bg-surface px-3.5 py-2 text-xs font-medium text-muted shadow-[0_0_0_1px_var(--color-line)] hover:bg-surface-2 hover:text-fg"
            >
              <span>शब्द</span>
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>

        <article className="px-3 pt-4 pb-5 sm:px-4" style={swipe.style}>
          <VerseBlock text={shabad.text} badge={`हवन · ${shabad.id} / 120`} />
          <p className="mt-3 text-center text-xs text-muted">
            ← बाएँ या दाएँ स्वाइप करके शब्द बदलें →
          </p>
        </article>

        <div className="grid grid-cols-2 gap-3 px-3 pb-5 sm:px-4">
        <button
          type="button"
          disabled={havanAt <= 1}
          onClick={() => setHavanAt(havanAt - 1)}
          className="card-elevated card-interactive flex min-h-12 items-center justify-center gap-1.5 py-3 pr-4 pl-3 font-medium disabled:pointer-events-none disabled:opacity-40"
        >
          <ChevronLeft className="size-4 text-muted" />
          <span>पिछला</span>
        </button>
        {done ? (
          <button
            type="button"
            onClick={() => setHavanAt(1)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-[var(--radius-card)] bg-accent px-4 py-3 font-medium text-accent-fg shadow-sm transition-transform active:scale-95"
          >
            <RotateCcw className="size-4" />
            <span>फिर शब्द 1</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setHavanAt(havanAt + 1)}
            className="flex min-h-12 items-center justify-center gap-1.5 rounded-[var(--radius-card)] bg-accent py-3 pr-3 pl-4 font-medium text-accent-fg shadow-sm transition-transform active:scale-95"
          >
            <span>अगला शब्द</span>
            <ChevronRight className="size-4" />
          </button>
        )}
        </div>
      </div>
    </main>
  );
}

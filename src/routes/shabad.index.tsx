import { createFileRoute, Link } from "@tanstack/react-router";
import { Bookmark, ChevronRight, Flame, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { shabadById, shabads, type Shabad } from "@/data/content";
import {
  getCachedShabadOverrides,
  subscribeShabadOverrides,
} from "@/lib/shabad-cache";
import { useHydrated, useVault } from "@/lib/store";

export const Route = createFileRoute("/shabad/")({
  head: () => ({ meta: [{ title: "शब्दवाणी · 120 शब्द" }] }),
  staleTime: 300_000,
  loader: () => getCachedShabadOverrides(),
  component: ShabadList,
});

function ShabadList() {
  const loaderRows = Route.useLoaderData();
  const query = useVault((s) => s.query);
  const setQuery = useVault((s) => s.setQuery);
  const onlySaved = useVault((s) => s.onlySaved);
  const setOnlySaved = useVault((s) => s.setOnlySaved);
  const favorites = useVault((s) => s.favorites);
  const havanAt = useVault((s) => s.havanAt);
  const hydrated = useHydrated();
  const [overrides, setOverrides] = useState<Record<number, Shabad>>(() => {
    const map: Record<number, Shabad> = {};
    for (const r of loaderRows) map[r.id] = r;
    return map;
  });

  useEffect(() => {
    const map: Record<number, Shabad> = {};
    for (const r of loaderRows) map[r.id] = r;
    setOverrides(map);
    return subscribeShabadOverrides((rows) => {
      const next: Record<number, Shabad> = {};
      for (const r of rows) next[r.id] = r;
      setOverrides(next);
    });
  }, [loaderRows]);

  const savedIds = hydrated ? favorites : [];
  const currentHavan = hydrated ? havanAt : 1;
  const havanShabad = overrides[currentHavan] ?? shabadById(currentHavan);
  const havanPct = Math.round((currentHavan / 120) * 100);

  const q = query.trim();
  const list = shabads
    .map((s) => overrides[s.id] ?? s)
    .filter((s) => {
      if (onlySaved && !savedIds.includes(s.id)) return false;
      if (!q) return true;
      return String(s.id) === q || s.opening.includes(q) || s.text.includes(q);
    });

  return (
    <main className="pb-6">
      <div className="glass-header sticky top-0 z-20 px-3 pt-5 pb-3.5 sm:px-4 md:rounded-b-2xl">
        <div className="flex items-baseline justify-between gap-2">
          <h1 className="font-serif text-3xl">शब्दवाणी</h1>
          <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs tabular-nums text-muted shadow-[0_0_0_1px_var(--color-line)]">
            {list.length} / 120
          </span>
        </div>
        <p className="mt-0.5 text-sm text-muted">गुरु जम्भेश्वर के 120 शब्द व हवन पाठ</p>

        <label className="relative mt-3 block">
          <span className="sr-only">खोज</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="संख्या (1–120) या पंक्ति खोजें..."
            className="w-full rounded-2xl bg-surface py-3 pr-11 pl-11 text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none transition-shadow placeholder:text-muted focus:shadow-[0_0_0_2px_var(--color-accent)]"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="खोज साफ करें"
              className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </label>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-full bg-surface p-1 shadow-[0_0_0_1px_var(--color-line)]">
            <button
              type="button"
              onClick={() => setOnlySaved(false)}
              className={`min-h-9 rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
                onlySaved ? "text-muted hover:text-fg" : "bg-accent text-accent-fg shadow-sm"
              }`}
            >
              सभी (120)
            </button>
            <button
              type="button"
              onClick={() => setOnlySaved(true)}
              className={`min-h-9 rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
                onlySaved ? "bg-accent text-accent-fg shadow-sm" : "text-muted hover:text-fg"
              }`}
            >
              सहेजे ({savedIds.length})
            </button>
          </div>

          <Link
            to="/path"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-accent/15 px-3.5 py-1.5 text-sm font-medium text-accent shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-accent)_30%,transparent)] transition-transform active:scale-95"
          >
            <Flame className="size-4" />
            <span>हवन पाठ ({currentHavan})</span>
          </Link>
        </div>
      </div>

      {!q && !onlySaved ? (
        <div className="grid grid-cols-1 gap-3 px-3 pt-4 sm:px-4 md:grid-cols-2 md:px-0">
          <Link
            to="/path"
            className="card-elevated card-interactive group relative block overflow-hidden border border-gold/25 bg-gradient-to-br from-accent/14 via-surface to-surface-2 p-4"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-10 -right-10 size-32 rounded-full bg-gold/15 blur-2xl transition-transform duration-300 group-hover:scale-125"
            />
            <div className="relative flex items-center gap-3.5">
              <div className="relative grid size-13 shrink-0 place-items-center">
                <svg className="-rotate-90 size-13" viewBox="0 0 52 52" aria-hidden="true">
                  <circle
                    cx="26"
                    cy="26"
                    r="21"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.5"
                    className="text-line/70"
                  />
                  <circle
                    cx="26"
                    cy="26"
                    r="21"
                    fill="none"
                    stroke="url(#shabadPathRing)"
                    strokeWidth="3.8"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 21}
                    strokeDashoffset={2 * Math.PI * 21 * (1 - havanPct / 100)}
                    className="transition-all duration-500"
                  />
                  <defs>
                    <linearGradient id="shabadPathRing" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#e57235" />
                      <stop offset="100%" stopColor="#f0ba58" />
                    </linearGradient>
                  </defs>
                </svg>
                <span className="absolute grid size-8 place-items-center rounded-full bg-accent/18 text-accent">
                  <Flame className="size-4" />
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-fg">क्रम से हवन पाठ जारी रखें</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-accent/18 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-accent ring-1 ring-accent/25">
                    {currentHavan}/120 · {havanPct}%
                  </span>
                </div>
                <span className="mt-1 block truncate text-xs text-muted">
                  {havanShabad ? `शब्द ${havanShabad.id} · ${havanShabad.opening}` : "120 शब्द क्रम से पढ़ें"}
                </span>
              </div>
              <ChevronRight className="size-4 shrink-0 text-accent transition-transform group-hover:translate-x-0.5" />
            </div>

            <div className="relative mt-3">
              <div className="h-2.5 overflow-hidden rounded-full bg-bg/80 p-0.5 shadow-inner ring-1 ring-line/60">
                <div
                  className="relative h-full rounded-full bg-gradient-to-r from-accent via-gold to-[#ffd782] transition-all duration-500 shadow-[0_0_12px_rgba(240,186,88,0.55)]"
                  style={{ width: `${Math.max(4, havanPct)}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[10px] font-medium tabular-nums text-muted">
                <span>प्रारंभ</span>
                <span className={currentHavan >= 30 ? "text-gold" : ""}>30</span>
                <span className={currentHavan >= 60 ? "text-gold" : ""}>60</span>
                <span className={currentHavan >= 90 ? "text-gold" : ""}>90</span>
                <span className={currentHavan >= 120 ? "text-good font-semibold" : ""}>120 पूर्ण</span>
              </div>
            </div>
          </Link>

          <div className="card-elevated flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-gold">हवन, संध्या व पाहल मंत्र</p>
              <p className="mt-0.5 text-xs text-muted">
                हवन प्रारंभ में ‘ओ३म्’ व अंत में ‘ओ३म् स्वाहा’ बोलकर आहुति दें; अमावस्या पर 120 शब्द व अंत में ‘शुक्ल हंस’ पढ़ें।
              </p>
            </div>
            <Link
              to="/mantra"
              className="shrink-0 rounded-full bg-accent/15 px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent/25"
            >
              मंत्र खोलें
            </Link>
          </div>
        </div>
      ) : null}

      {list.length === 0 ? (
        <div className="px-4 py-14 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-surface text-muted shadow-[0_0_0_1px_var(--color-line)]">
            <Search className="size-6" />
          </div>
          <p className="mt-4 font-serif text-xl text-fg">कोई शब्द नहीं मिला</p>
          <p className="mt-1 text-sm text-muted">दूसरी संख्या या शब्द आज़माएँ।</p>
          {(q || onlySaved) ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setOnlySaved(false);
              }}
              className="mt-4 rounded-full bg-surface px-5 py-2.5 text-sm font-medium text-accent shadow-[0_0_0_1px_var(--color-line)] hover:bg-surface-2"
            >
              सभी शब्द दिखाएँ
            </button>
          ) : null}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-2.5 px-3 pt-4 sm:px-4 md:grid-cols-2 md:gap-3 md:px-0 lg:grid-cols-3">
          {list.map((s) => {
            const saved = savedIds.includes(s.id);
            return (
              <li key={s.id}>
                <Link
                  to="/shabad/$id"
                  params={{ id: String(s.id) }}
                  className="card-elevated card-interactive flex items-center gap-3.5 px-3.5 py-3.5"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-sm font-semibold tabular-nums text-accent">
                    {s.id}
                  </span>
                  <span className="line-clamp-2 min-w-0 flex-1 font-serif text-lg leading-snug text-fg">
                    {s.opening}
                  </span>
                  {saved ? (
                    <Bookmark className="size-4 shrink-0 fill-accent text-accent" />
                  ) : (
                    <ChevronRight className="size-4 shrink-0 text-muted" />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { Bookmark, ChevronLeft, ChevronRight, Flame, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { HavanProgressTrack } from "@/components/havan-progress";
import { shabadById, shabads, type Shabad } from "@/data/content";
import {
  getCachedShabadOverrides,
  subscribeShabadOverrides,
} from "@/lib/shabad-cache";
import { useHydrated, useVault } from "@/lib/store";

export const Route = createFileRoute("/shabad/")({
  head: () => ({ meta: [{ title: "बिश्नोई शब्दवाणी · 120 शब्द" }] }),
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
  const setHavanAt = useVault((s) => s.setHavanAt);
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
      <div className="glass-header sticky top-0 z-20 px-3 pt-[max(0.95rem,env(safe-area-inset-top))] pb-3.5 sm:px-4 md:rounded-b-2xl">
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
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-accent/14 px-3.5 py-1.5 text-xs font-semibold text-accent ring-1 ring-accent/25 transition-transform active:scale-95"
          >
            <Flame className="size-3.5" />
            <span>हवन पाठ</span>
          </Link>
        </div>
      </div>

      {!q && !onlySaved ? (
        <div className="grid grid-cols-1 gap-3 px-3 pt-3.5 sm:px-4 md:grid-cols-2 md:px-0">
          {/* Completely Rewritten Clean Interactive Havan Progress Card */}
          <section className="card-elevated border border-gold/25 bg-gradient-to-br from-accent/8 via-surface to-surface p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#e57235] to-[#b54218] text-white shadow-xs">
                  <Flame className="size-4.5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-serif text-base font-semibold text-fg sm:text-lg">
                      नित्य हवन प्रगति
                    </h2>
                    <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-bold tabular-nums text-accent">
                      {currentHavan}/120
                    </span>
                  </div>
                  <p className="text-[11px] tabular-nums text-muted">
                    {120 - currentHavan === 0
                      ? "सभी 120 शब्द पूर्ण ✓"
                      : `${havanPct}% पूर्ण · ${120 - currentHavan} शब्द शेष`}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={currentHavan <= 1}
                  onClick={() => setHavanAt(currentHavan - 1)}
                  aria-label="पिछला हवन शब्द"
                  className="grid size-8 place-items-center rounded-full bg-surface-2 text-fg ring-1 ring-line transition-transform active:scale-90 disabled:opacity-35"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <button
                  type="button"
                  disabled={currentHavan >= 120}
                  onClick={() => setHavanAt(currentHavan + 1)}
                  aria-label="अगला हवन शब्द"
                  className="grid size-8 place-items-center rounded-full bg-surface-2 text-fg ring-1 ring-line transition-transform active:scale-90 disabled:opacity-35"
                >
                  <ChevronRight className="size-4" />
                </button>
                <Link
                  to="/path"
                  className="ml-0.5 inline-flex h-8 items-center gap-1 rounded-full bg-accent px-3 text-[11px] font-semibold text-accent-fg shadow-xs transition-transform active:scale-95"
                >
                  <span>पढ़ें</span>
                  <ChevronRight className="size-3.5" />
                </Link>
              </div>
            </div>

            <Link
              to="/path"
              className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-surface-2/75 px-3 py-2 text-xs text-fg ring-1 ring-line/65 transition-colors hover:bg-surface-2"
            >
              <span className="min-w-0 flex-1 truncate font-serif text-[15px]">
                {havanShabad ? havanShabad.opening : "क्रम से 120 शब्द पढ़ें"}
              </span>
              <span className="shrink-0 text-[10px] font-semibold text-accent">स्लाइड करें →</span>
            </Link>

            <div className="mt-2.5">
              <HavanProgressTrack
                current={currentHavan}
                onSelectStep={(step) => setHavanAt(step)}
              />
            </div>
          </section>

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
              <li key={s.id} className="cv-row">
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

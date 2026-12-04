import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BookOpen,
  ChevronRight,
  Flame,
  Music,
  Quote,
  ScrollText,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Shabad } from "@/data/content";
import { searchAppContent, type GlobalSearchSection } from "@/lib/global-search";
import {
  getCachedShabadOverrides,
  subscribeShabadOverrides,
} from "@/lib/shabad-cache";
import { useHydrated, useVault } from "@/lib/store";

export const Route = createFileRoute("/search")({
  head: () => ({ meta: [{ title: "खोज · बिश्नोई शब्दवाणी" }] }),
  staleTime: 300_000,
  loader: () => getCachedShabadOverrides(),
  component: SearchPage,
});

const QUICK_CATEGORIES = [
  { to: "/shabad", title: "शब्दवाणी", sub: "120 शब्द", icon: BookOpen },
  { to: "/mantra", title: "मंत्र", sub: "संध्या, हवन, पाहल", icon: Sparkles },
  { to: "/bhajan", title: "भजन व साखियाँ", sub: "राग, स्तुति, दोहे", icon: Music },
  { to: "/aarti", title: "आरती", sub: "संध्या व पूजन", icon: Flame },
  { to: "/kritiyan", title: "व्याख्या व कृतियाँ", sub: "आखड़ी, छप्पय, कवित्त", icon: Quote },
  { to: "/niyam", title: "29 नियम", sub: "धर्म आचरण", icon: ScrollText },
] as const;

function SearchPage() {
  const loaderRows = Route.useLoaderData();
  const query = useVault((s) => s.query);
  const setQuery = useVault((s) => s.setQuery);
  const customItems = useVault((s) => s.customItems);
  const hydrated = useHydrated();
  const navigate = Route.useNavigate();

  const [filter, setFilter] = useState<"all" | GlobalSearchSection>("all");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const focusInput = () => {
      const el = inputRef.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      const len = el.value.length;
      try {
        el.setSelectionRange(len, len);
      } catch {
        // ignore selection range errors
      }
    };
    const raf = window.requestAnimationFrame(focusInput);
    const t1 = window.setTimeout(focusInput, 60);
    const t2 = window.setTimeout(focusInput, 180);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);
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

  const trimmed = query.trim();
  const allMatches = useMemo(
    () => (trimmed ? searchAppContent(trimmed, overrides, hydrated ? customItems : []) : []),
    [trimmed, overrides, hydrated, customItems],
  );
  const filteredMatches = useMemo(
    () => (filter === "all" ? allMatches : allMatches.filter((r) => r.section === filter)),
    [allMatches, filter],
  );
  const availableSections = useMemo(() => {
    const seen = new Map<GlobalSearchSection, string>();
    for (const m of allMatches) {
      if (!seen.has(m.section)) seen.set(m.section, m.sectionLabel);
    }
    return Array.from(seen.entries());
  }, [allMatches]);

  return (
    <main className="fade-up pb-6">
      <div className="glass-header sticky top-0 z-20 px-3 pt-5 pb-3.5 sm:px-4 md:rounded-b-2xl">
        <div className="flex items-baseline justify-between gap-2">
          <h1 className="font-serif text-3xl">खोजें</h1>
          {trimmed ? (
            <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs tabular-nums text-accent shadow-[0_0_0_1px_var(--color-line)]">
              {filteredMatches.length} परिणाम
            </span>
          ) : null}
        </div>
        <p className="mt-0.5 text-sm text-muted">
          शब्दवाणी, मंत्र, भजन, साखी, आरती, व्याख्या, 29 नियम व धाम में खोजें
        </p>

        <form
          className="mt-3"
          onSubmit={(e) => {
            e.preventDefault();
            const top = filteredMatches[0];
            if (top) {
              void navigate(top.params ? { to: top.to, params: top.params } : { to: top.to });
            }
          }}
        >
          <label className="relative block">
            <span className="sr-only">पूरे ऐप में खोजें</span>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" />
            <input
              id="global-search-input"
              ref={inputRef}
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setFilter("all");
              }}
              placeholder="शब्द, मंत्र, भजन, आरती, साखी, व्याख्या या नियम खोजें..."
              className="w-full rounded-2xl bg-surface py-3 pr-11 pl-11 text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none transition-shadow placeholder:text-muted focus:shadow-[0_0_0_2px_var(--color-accent)]"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                }}
                aria-label="खोज साफ करें"
                className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"
              >
                <X className="size-4" />
              </button>
            ) : null}
          </label>
        </form>

        {trimmed && availableSections.length > 1 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                filter === "all"
                  ? "bg-accent text-accent-fg shadow-xs"
                  : "bg-surface text-muted shadow-[0_0_0_1px_var(--color-line)] hover:text-fg"
              }`}
            >
              सभी ({allMatches.length})
            </button>
            {availableSections.map(([sec, label]) => (
              <button
                key={sec}
                type="button"
                onClick={() => setFilter(sec)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  filter === sec
                    ? "bg-accent text-accent-fg shadow-xs"
                    : "bg-surface text-muted shadow-[0_0_0_1px_var(--color-line)] hover:text-fg"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="px-3 pt-4 sm:px-4">
        {!trimmed ? (
          <section>
            <p className="mb-3 text-xs font-medium text-muted">सभी सेक्शन सीधे खोलें</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {QUICK_CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                return (
                  <Link
                    key={cat.to}
                    to={cat.to}
                    className="card-elevated card-interactive flex flex-col justify-between p-4"
                  >
                    <span className="grid size-10 place-items-center rounded-xl bg-accent/15 text-accent">
                      <Icon className="size-5" />
                    </span>
                    <div className="mt-4">
                      <span className="block font-serif text-lg text-fg">{cat.title}</span>
                      <span className="mt-0.5 block text-xs text-muted">{cat.sub}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : filteredMatches.length === 0 ? (
          <div className="card-elevated px-4 py-10 text-center">
            <p className="font-serif text-xl text-fg">कोई परिणाम नहीं मिला</p>
            <p className="mt-1 text-sm text-muted">
              “{trimmed}” से संबंधित कोई शब्द, मंत्र, भजन, आरती या नियम नहीं मिला।
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredMatches.slice(0, 60).map((item) => (
              <Link
                key={item.key}
                to={item.to}
                {...(item.params ? { params: item.params } : {})}
                className="card-elevated card-interactive flex items-start justify-between gap-3 p-3.5 sm:p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                      {item.sectionLabel}
                    </span>
                    <span className="truncate font-serif text-base font-semibold text-fg">
                      {item.title}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted">
                    {item.snippet}
                  </p>
                </div>
                <ChevronRight className="mt-1 size-4 shrink-0 text-muted" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

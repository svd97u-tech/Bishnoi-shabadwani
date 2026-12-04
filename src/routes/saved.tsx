import { createFileRoute, Link } from "@tanstack/react-router";
import { Bookmark, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/reader";
import { shabadById } from "@/data/content";
import { useHydrated, useVault } from "@/lib/store";

export const Route = createFileRoute("/saved")({
  head: () => ({ meta: [{ title: "सहेजे शब्द · बिश्नोई शब्दवाणी" }] }),
  component: SavedPage,
});

function SavedPage() {
  const favorites = useVault((s) => s.favorites);
  const hydrated = useHydrated();
  const list = (hydrated ? favorites : [])
    .map((id) => shabadById(id))
    .filter((s) => s != null)
    .sort((a, b) => a.id - b.id);

  return (
    <main className="fade-up pb-8">
      <PageHeader
        backTo="/"
        title="सहेजे शब्द"
        subtitle={hydrated ? `${list.length} शब्द` : "खुल रहे हैं…"}
      />

      {!hydrated ? (
        <p className="px-4 py-10 text-center text-muted">सहेजे शब्द खुल रहे हैं…</p>
      ) : list.length === 0 ? (
        <div className="px-4 py-14 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-surface text-accent shadow-[0_0_0_1px_var(--color-line)]">
            <Bookmark className="size-6" />
          </div>
          <p className="mt-4 font-serif text-xl text-fg">अभी कोई शब्द सहेजा नहीं</p>
          <p className="mt-1 text-sm text-muted">किसी भी शब्द को खोलकर बुकमार्क चिह्न लगाएँ।</p>
          <Link
            to="/shabad"
            className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-accent-fg shadow-sm transition-transform active:scale-95"
          >
            <span>शब्दवाणी खोलें</span>
            <ChevronRight className="size-4" />
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-2.5 px-3 pt-4 sm:px-4 md:grid-cols-2 md:gap-3 md:px-0 lg:grid-cols-3">
          {list.map((s) => (
            <li key={s.id}>
              <Link
                to="/shabad/$id"
                params={{ id: String(s.id) }}
                className="card-elevated card-interactive flex items-center gap-3.5 px-3.5 py-3.5"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/12 text-sm font-semibold tabular-nums text-accent">
                  {s.id}
                </span>
                <span className="line-clamp-2 min-w-0 flex-1 font-serif text-lg leading-snug text-fg">
                  {s.opening}
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

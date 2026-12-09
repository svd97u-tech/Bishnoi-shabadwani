import { createFileRoute, Link } from "@tanstack/react-router";
import { Bookmark, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  refreshCollectionInitialData,
  type CollectionInitialData,
} from "@/components/collection-views";
import { BookmarkButton, PageHeader, PieceBookmarkButton } from "@/components/reader";
import { shabadById } from "@/data/content";
import { buildUnifiedCollection, COLLECTION_META, type UnifiedPiece } from "@/lib/collections";
import type { SharedCategory } from "@/lib/shared-texts";
import { useHydrated, useVault } from "@/lib/store";

const SAVABLE_KINDS: readonly SharedCategory[] = [
  "mantra",
  "aarti",
  "bhajan",
  "sakhi",
  "kritiyan",
];

export const Route = createFileRoute("/saved")({
  head: () => ({ meta: [{ title: "सहेजे पाठ · बिश्नोई शब्दवाणी" }] }),
  component: SavedPage,
});

function SavedPage() {
  const favorites = useVault((s) => s.favorites);
  const savedPieces = useVault((s) => s.savedPieces);
  const hydrated = useHydrated();
  const [bundles, setBundles] = useState<Partial<Record<SharedCategory, CollectionInitialData>>>(
    {},
  );

  useEffect(() => {
    if (!hydrated || savedPieces.length === 0) return;
    let active = true;
    const neededKinds = SAVABLE_KINDS.filter((k) =>
      savedPieces.some((entry) => entry.startsWith(`${k}:`)),
    );
    for (const k of neededKinds) {
      void refreshCollectionInitialData(k).then((data) => {
        if (!active) return;
        setBundles((prev) => ({ ...prev, [k]: data }));
      });
    }
    return () => {
      active = false;
    };
  }, [hydrated, savedPieces]);

  const shabadList = (hydrated ? favorites : [])
    .map((id) => shabadById(id))
    .filter((s) => s != null)
    .sort((a, b) => a.id - b.id);

  const groupedCollections = useMemo(() => {
    if (!hydrated) return [];
    const groups: Array<{
      kind: SharedCategory;
      title: string;
      detailTo: (typeof COLLECTION_META)[SharedCategory]["detailTo"];
      items: UnifiedPiece[];
    }> = [];
    for (const kind of SAVABLE_KINDS) {
      const ids = savedPieces
        .filter((k) => k.startsWith(`${kind}:`))
        .map((k) => k.slice(kind.length + 1));
      if (ids.length === 0) continue;
      const b = bundles[kind];
      const all = buildUnifiedCollection(
        kind,
        b?.overrides ?? {},
        b?.customRows ?? [],
        b?.savedOrder ?? null,
      );
      const idSet = new Set(ids);
      const matched = all.filter((item) => idSet.has(item.id));
      if (matched.length > 0) {
        groups.push({
          kind,
          title: COLLECTION_META[kind].title,
          detailTo: COLLECTION_META[kind].detailTo,
          items: matched,
        });
      }
    }
    return groups;
  }, [hydrated, savedPieces, bundles]);

  const totalCount =
    shabadList.length + groupedCollections.reduce((acc, g) => acc + g.items.length, 0);

  return (
    <main className="fade-up pb-8">
      <PageHeader
        backTo="/"
        title="सहेजे पाठ"
        subtitle={hydrated ? `${totalCount} सहेजे गए` : "खुल रहे हैं…"}
      />

      {!hydrated ? (
        <p className="px-4 py-10 text-center text-muted">सहेजे पाठ खुल रहे हैं…</p>
      ) : totalCount === 0 ? (
        <div className="px-4 py-14 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-surface text-accent shadow-[0_0_0_1px_var(--color-line)]">
            <Bookmark className="size-6" />
          </div>
          <p className="mt-4 font-serif text-xl text-fg">अभी कोई पाठ सहेजा नहीं</p>
          <p className="mt-1 text-sm text-muted">
            शब्दवाणी, मंत्र, आरती, भजन, साखियाँ या कृतियाँ खोलकर बुकमार्क चिह्न लगाएँ।
          </p>
          <Link
            to="/shabad"
            className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-accent-fg shadow-sm transition-transform active:scale-95"
          >
            <span>शब्दवाणी खोलें</span>
            <ChevronRight className="size-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-6 px-3 pt-4 sm:px-4 md:px-0">
          {shabadList.length > 0 ? (
            <section>
              <h2 className="mb-2.5 font-serif text-lg text-fg">
                शब्दवाणी ({shabadList.length})
              </h2>
              <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2 md:gap-3 lg:grid-cols-3">
                {shabadList.map((s) => (
                  <li key={s.id}>
                    <Link
                      to="/shabad/$id"
                      params={{ id: String(s.id) }}
                      className="card-elevated card-interactive flex items-center gap-3 px-3.5 py-3"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/12 text-sm font-semibold tabular-nums text-accent">
                        {s.id}
                      </span>
                      <span className="line-clamp-2 min-w-0 flex-1 font-serif text-lg leading-snug text-fg">
                        {s.opening}
                      </span>
                      <BookmarkButton id={s.id} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {groupedCollections.map((group) => (
            <section key={group.kind}>
              <h2 className="mb-2.5 font-serif text-lg text-fg">
                {group.title} ({group.items.length})
              </h2>
              <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2 md:gap-3 lg:grid-cols-3">
                {group.items.map((item) => (
                  <li key={`${group.kind}:${item.id}`}>
                    <Link
                      to={group.detailTo}
                      params={{ id: item.id }}
                      className="card-elevated card-interactive flex items-center gap-3 px-3.5 py-3"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-serif text-lg leading-snug text-fg">
                          {item.title}
                        </span>
                        {item.category ? (
                          <span className="mt-0.5 inline-block text-xs text-muted">
                            {item.category}
                          </span>
                        ) : null}
                      </span>
                      <PieceBookmarkButton kind={group.kind} id={item.id} compact />
                      <ChevronRight className="size-4 shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}

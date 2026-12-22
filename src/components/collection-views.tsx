import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookOpenText,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  EyeOff,
  Music,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  FontControls,
  PageHeader,
  PieceBookmarkButton,
  ReaderTop,
  VerseBlock,
} from "@/components/reader";
import { useSmoothSwipe } from "@/components/swipe-deck";
import { mantraVyakhya } from "@/data/mantra-vyakhya";
import { useDeveloperPin } from "@/lib/admin";
import { commitOrStageChange } from "@/lib/pending-changes";
import {
  COLLECTION_LS_PREFIX,
  isOfflineBundleOrigin,
  readLocalJson,
  SYNC_EVENT,
  syncFromRemoteServer,
  writeLocalJson,
} from "@/lib/remote-sync";
import {
  buildUnifiedCollection,
  COLLECTION_META,
  parseCustomRouteId,
  parseOrderConfig,
  type UnifiedPiece,
} from "@/lib/collections";
import {
  getSiteConfig,
  listPieceOverrides,
  type PieceOverride,
} from "@/lib/developer";
import {
  listSharedTexts,
  type SharedCategory,
  type SharedText,
} from "@/lib/shared-texts";
import { verseLines } from "@/lib/verse";

function moveItem<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length || from === to) return arr;
  const copy = [...arr];
  const [picked] = copy.splice(from, 1);
  if (picked === undefined) return arr;
  copy.splice(to, 0, picked);
  return copy;
}

export type CollectionInitialData = {
  kind: SharedCategory;
  overrides: Record<string, PieceOverride>;
  customRows: SharedText[];
  savedOrder: string[] | null;
};

const collectionClientCache = new Map<
  SharedCategory,
  { data: CollectionInitialData; at: number }
>();
const collectionInflight = new Map<SharedCategory, Promise<CollectionInitialData>>();
const collectionListeners = new Map<
  SharedCategory,
  Set<(data: CollectionInitialData) => void>
>();
const COLLECTION_CACHE_TTL_MS = 5 * 60 * 1000;

function subscribeCollectionData(
  kind: SharedCategory,
  cb: (data: CollectionInitialData) => void,
): () => void {
  let set = collectionListeners.get(kind);
  if (!set) {
    set = new Set();
    collectionListeners.set(kind, set);
  }
  set.add(cb);
  return () => {
    set?.delete(cb);
  };
}

function readColLocal(kind: SharedCategory): CollectionInitialData | null {
  return readLocalJson<CollectionInitialData>(`${COLLECTION_LS_PREFIX}${kind}`);
}

function writeColLocal(kind: SharedCategory, data: CollectionInitialData): void {
  writeLocalJson(`${COLLECTION_LS_PREFIX}${kind}`, data);
}

export function invalidateCollectionCache(kind?: SharedCategory): void {
  if (kind) {
    collectionClientCache.delete(kind);
    collectionInflight.delete(kind);
  } else {
    collectionClientCache.clear();
    collectionInflight.clear();
  }
}

async function fetchCollectionFresh(kind: SharedCategory): Promise<CollectionInitialData> {
  if (isOfflineBundleOrigin()) {
    await syncFromRemoteServer();
    return (
      readColLocal(kind) ?? {
        kind,
        overrides: {},
        customRows: [],
        savedOrder: null,
      }
    );
  }
  const [ovRows, sharedRows, orderRaw] = await Promise.all([
    listPieceOverrides({ data: { kind } }),
    listSharedTexts({ data: { category: kind } }),
    getSiteConfig({ data: { key: `order_${kind}` } }),
  ]);
  const overrides: Record<string, PieceOverride> = {};
  for (const r of ovRows) overrides[r.id] = r;
  return {
    kind,
    overrides,
    customRows: sharedRows,
    savedOrder: parseOrderConfig(orderRaw),
  };
}

export function refreshCollectionInitialData(
  kind: SharedCategory,
): Promise<CollectionInitialData> {
  const existing = collectionInflight.get(kind);
  if (existing) return existing;
  const p = fetchCollectionFresh(kind)
    .then((data) => {
      if (typeof window !== "undefined") {
        collectionClientCache.set(kind, { data, at: Date.now() });
        writeColLocal(kind, data);
        const subs = collectionListeners.get(kind);
        if (subs) {
          for (const cb of subs) cb(data);
        }
      }
      return data;
    })
    .catch(() => {
      const local = readColLocal(kind);
      if (local) {
        collectionClientCache.set(kind, { data: local, at: Date.now() });
        return local;
      }
      return {
        kind,
        overrides: {},
        customRows: [],
        savedOrder: null,
      };
    })
    .finally(() => {
      collectionInflight.delete(kind);
    });
  collectionInflight.set(kind, p);
  return p;
}

export async function loadCollectionInitialData(
  kind: SharedCategory,
): Promise<CollectionInitialData> {
  if (typeof window === "undefined") {
    return fetchCollectionFresh(kind).catch(() => ({
      kind,
      overrides: {},
      customRows: [],
      savedOrder: null,
    }));
  }
  const hit = collectionClientCache.get(kind);
  if (hit && Date.now() - hit.at < COLLECTION_CACHE_TTL_MS) {
    return hit.data;
  }
  const local = hit?.data ?? readColLocal(kind);
  void refreshCollectionInitialData(kind);
  return (
    local ?? {
      kind,
      overrides: {},
      customRows: [],
      savedOrder: null,
    }
  );
}

export function CollectionListView({
  kind,
  initialData,
}: {
  kind: SharedCategory;
  initialData?: CollectionInitialData;
}) {
  const router = useRouter();
  const isPair = kind === "bhajan" || kind === "sakhi";
  const [pairTab, setPairTab] = useState<"bhajan" | "sakhi">(
    kind === "sakhi" ? "sakhi" : "bhajan",
  );
  useEffect(() => {
    if (kind === "bhajan" || kind === "sakhi") {
      setPairTab(kind);
    }
  }, [kind]);

  const activeKind: SharedCategory = isPair ? pairTab : kind;
  const meta = COLLECTION_META[activeKind];
  const orderKey = `order_${activeKind}`;
  const { adminPin, approvePin, clearAdminPin } = useDeveloperPin();

  const matchesInitial = initialData && initialData.kind === activeKind;
  const [overrides, setOverrides] = useState<Record<string, PieceOverride>>(
    () => (matchesInitial ? initialData.overrides : {}),
  );
  const [customRows, setCustomRows] = useState<SharedText[]>(
    () => (matchesInitial ? initialData.customRows : []),
  );
  const [savedOrder, setSavedOrder] = useState<string[] | null>(
    () => (matchesInitial ? initialData.savedOrder : null),
  );
  const [selectedCategory, setSelectedCategory] = useState("सभी");

  const [reorderMode, setReorderMode] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [subCategory, setSubCategory] = useState(meta.defaultCategory);
  const [note, setNote] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSubCategory(meta.defaultCategory);
  }, [meta.defaultCategory]);

  useEffect(() => {
    const unsub = subscribeCollectionData(activeKind, (fresh) => {
      setOverrides(fresh.overrides);
      setCustomRows(fresh.customRows);
      setSavedOrder(fresh.savedOrder);
    });
    if (initialData && initialData.kind === activeKind) {
      setOverrides(initialData.overrides);
      setCustomRows(initialData.customRows);
      setSavedOrder(initialData.savedOrder);
    } else {
      const hit = collectionClientCache.get(activeKind);
      if (hit) {
        setOverrides(hit.data.overrides);
        setCustomRows(hit.data.customRows);
        setSavedOrder(hit.data.savedOrder);
      }
      if (!hit || Date.now() - hit.at >= COLLECTION_CACHE_TTL_MS) {
        void refreshCollectionInitialData(activeKind);
      }
    }
    return unsub;
  }, [activeKind, initialData]);

  const allItems = buildUnifiedCollection(activeKind, overrides, customRows, savedOrder);
  const categories = Array.from(new Set(allItems.map((m) => m.category)));
  const activeCategory =
    selectedCategory === "सभी" || categories.includes(selectedCategory)
      ? selectedCategory
      : "सभी";
  const filtered =
    !meta.hasCategories || activeCategory === "सभी"
      ? allItems
      : allItems.filter((m) => m.category === activeCategory);

  const visibleItems = reorderMode ? allItems : filtered;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !text.trim() || !adminPin) return;
    setBusy(true);
    setSaveError("");
    try {
      const subCat = subCategory.trim() || meta.defaultCategory;
      const res = await commitOrStageChange(
        {
          kind: "shared_add",
          category: activeKind,
          title,
          subCategory: subCat,
          note,
          text,
          sectionLabel: `${meta.title} · नया ${meta.singular}`,
          summary: `${meta.title} में नया ${meta.singular} जोड़ा: ${title.trim()}`,
        },
        { adminPin, approvePin },
      );
      if (!res.staged) {
        invalidateCollectionCache(activeKind);
        void refreshCollectionInitialData(activeKind);
        void router.invalidate();
        setTitle("");
        setNote("");
        setText("");
        setAdding(false);
      } else {
        setSaveError(res.message);
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "जोड़ने में त्रुटि हुई।");
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    if (!adminPin) return;
    const ids = allItems.map((item) => item.id);
    const nextOrder = moveItem(ids, index, index + delta);
    if (nextOrder === ids) return;
    const prevOrder = savedOrder;
    setSavedOrder(nextOrder);
    setBusy(true);
    setSaveError("");
    try {
      const res = await commitOrStageChange(
        {
          kind: "site_config",
          configKey: orderKey,
          payload: nextOrder,
          sectionLabel: `${meta.title} · सूची क्रम`,
          previous: prevOrder ?? ids,
          summary: `${meta.title} का क्रम बदला गया`,
        },
        { adminPin, approvePin },
      );
      if (!res.staged) {
        invalidateCollectionCache(activeKind);
        void router.invalidate();
      } else {
        setSaveError(res.message);
      }
    } catch (err) {
      setSavedOrder(prevOrder);
      setSaveError(err instanceof Error ? err.message : "क्रम सहेजने में त्रुटि हुई।");
    } finally {
      setBusy(false);
    }
  };

  const handleResetOrder = async () => {
    if (!adminPin) return;
    setBusy(true);
    setSaveError("");
    try {
      const res = await commitOrStageChange(
        {
          kind: "site_config",
          configKey: orderKey,
          reset: true,
          summary: `${meta.title} मूल क्रम बहाल`,
        },
        { adminPin, approvePin },
      );
      if (!res.staged) {
        setSavedOrder(null);
        setReorderMode(false);
        invalidateCollectionCache(activeKind);
        void router.invalidate();
      } else {
        setSaveError(res.message);
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "मूल क्रम बहाल नहीं हो सका।");
    } finally {
      setBusy(false);
    }
  };

  const handleLock = () => {
    clearAdminPin();
    setAdding(false);
    setReorderMode(false);
    setSaveError("");
  };

  const switchPairTab = (next: "bhajan" | "sakhi") => {
    if (next === pairTab) return;
    setPairTab(next);
    setAdding(false);
    setReorderMode(false);
    setSaveError("");
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", next === "bhajan" ? "/bhajan" : "/sakhi");
    }
  };

  return (
    <main className="fade-up pb-8">
      <PageHeader
        backTo="/"
        title={isPair ? "भजन व साखियाँ" : meta.title}
        subtitle={`${allItems.length} ${meta.subtitleSuffix}`}
      />

      <div className="px-3 pt-4 sm:px-4 md:px-0">
        {isPair ? (
          <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-surface p-1.5 shadow-[0_0_0_1px_var(--color-line)]">
            <button
              type="button"
              onClick={() => switchPairTab("bhajan")}
              className={`min-h-10 rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                pairTab === "bhajan"
                  ? "bg-accent text-accent-fg shadow-sm"
                  : "text-fg hover:bg-surface-2"
              }`}
            >
              भजन
            </button>
            <button
              type="button"
              onClick={() => switchPairTab("sakhi")}
              className={`min-h-10 rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                pairTab === "sakhi"
                  ? "bg-accent text-accent-fg shadow-sm"
                  : "text-fg hover:bg-surface-2"
              }`}
            >
              साखियाँ
            </button>
          </div>
        ) : null}

        {meta.hasCategories && !reorderMode ? (
          <div className="mb-4 flex flex-wrap gap-2">
            {["सभी", ...categories].map((cat) => {
              const on = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-9 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all active:scale-95 ${
                    on
                      ? "bg-accent text-accent-fg shadow-sm"
                      : "bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] hover:bg-surface-2"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        ) : null}

        {reorderMode && adminPin ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-accent/12 px-4 py-2.5 text-xs">
            <span className="font-medium text-accent">
              रीअरेंज मोड: ऊपर (▲) या नीचे (▼) दबाकर क्रम बदलें
            </span>
            {savedOrder ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleResetOrder()}
                className="inline-flex items-center gap-1 rounded-full bg-surface px-3 py-1 text-xs font-medium text-muted hover:text-fg"
              >
                <RotateCcw className="size-3" />
                <span>मूल क्रम</span>
              </button>
            ) : null}
          </div>
        ) : null}

        <ul className={`grid grid-cols-1 md:grid-cols-2 ${activeKind === "mantra" || activeKind === "aarti" ? "gap-2" : "gap-3"}`}>
          {visibleItems.map((item, idx) => (
            <li key={item.id} className="cv-row flex items-stretch gap-2">
              <Link
                to={meta.detailTo}
                params={{ id: item.id }}
                className={`card-elevated card-interactive flex min-w-0 flex-1 items-center ${
                  activeKind === "mantra" || activeKind === "aarti" ? "gap-3 px-3 py-2" : "gap-3.5 p-4"
                }`}
              >
                {meta.iconStyle === "om" ? (
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/12 font-serif text-sm font-bold leading-none text-accent ring-1 ring-accent/20">
                    ओ३म्
                  </span>
                ) : meta.iconStyle === "music" ? (
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/12 text-accent">
                    <Music className="size-4" />
                  </span>
                ) : (
                  <span
                    className={`grid shrink-0 place-items-center rounded-xl bg-accent/12 font-serif font-semibold tabular-nums text-accent ${
                      activeKind === "aarti" ? "size-8 text-sm" : "size-10 text-base"
                    }`}
                  >
                    {idx + 1}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    {meta.hasCategories ? (
                      <span className="inline-block rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-gold">
                        {item.category}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={`${meta.hasCategories ? "mt-0.5 " : ""}block font-serif ${
                      activeKind === "mantra" || activeKind === "aarti"
                        ? "text-base sm:text-lg leading-snug"
                        : "text-xl leading-snug"
                    } text-fg`}
                  >
                    {item.title}
                  </span>
                  <span className="mt-0.5 line-clamp-1 block text-xs text-muted">
                    {activeKind === "mantra" && item.note ? item.note : verseLines(item.text)[0]}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted" />
              </Link>

              {reorderMode && adminPin ? (
                <div className="flex shrink-0 flex-col justify-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy || idx === 0}
                    onClick={() => void handleMove(idx, -1)}
                    aria-label="ऊपर ले जाएँ"
                    className="grid size-9 place-items-center rounded-xl bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] hover:bg-surface-2 disabled:opacity-30"
                  >
                    <ArrowUp className="size-4" />
                  </button>
                  <button
                    type="button"
                    disabled={busy || idx === visibleItems.length - 1}
                    onClick={() => void handleMove(idx, 1)}
                    aria-label="नीचे ले जाएँ"
                    className="grid size-9 place-items-center rounded-xl bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] hover:bg-surface-2 disabled:opacity-30"
                  >
                    <ArrowDown className="size-4" />
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>

        {/* Developer Tools Bar (only shown when unlocked in Settings) */}
        {adminPin ? (
          <section className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface/60 px-4 py-3 shadow-[0_0_0_1px_var(--color-line)]">
              <div className="flex items-center gap-2 text-xs text-muted">
                <ShieldCheck className="size-4 text-good" />
                <span>डेवलपर मोड सक्रिय ({meta.title} जोड़ें / क्रम बदलें)</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReorderMode((v) => !v)}
                  className={`inline-flex min-h-9 items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    reorderMode
                      ? "bg-accent text-accent-fg shadow-sm"
                      : "bg-surface-2 text-fg hover:bg-line"
                  }`}
                >
                  <ArrowUpDown className="size-3.5" />
                  <span>{reorderMode ? "क्रम सहेजा गया" : "क्रम बदलें"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdding((v) => !v)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-fg shadow-sm transition-transform active:scale-95"
                >
                  {adding ? <X className="size-3.5" /> : <Plus className="size-3.5" />}
                  <span>{adding ? "बंद करें" : `+ ${meta.singular} जोड़ें`}</span>
                </button>
                <button
                  type="button"
                  onClick={handleLock}
                  className="min-h-9 rounded-full bg-surface-2 px-3 py-1.5 text-xs text-muted hover:text-fg"
                >
                  लॉक करें
                </button>
              </div>
            </div>

            {saveError ? (
              <p
                className={`mt-2 text-xs ${saveError.includes("प्रतीक्षारत") ? "text-good" : "text-bad"}`}
              >
                {saveError}
              </p>
            ) : null}

            {adding ? (
              <form onSubmit={(e) => void handleAdd(e)} className="card-elevated mt-3 space-y-3 p-4">
              <div className={`grid grid-cols-1 gap-3 ${meta.hasCategories ? "sm:grid-cols-2" : ""}`}>
                <div>
                  <label className="mb-1 block text-xs text-muted">{meta.singular} का शीर्षक</label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={`${meta.singular} का शीर्षक लिखें`}
                    required
                    className="w-full rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none placeholder:text-muted focus:shadow-[0_0_0_2px_var(--color-accent)]"
                  />
                </div>
                {meta.hasCategories ? (
                  <div>
                    <label className="mb-1 block text-xs text-muted">श्रेणी</label>
                    <input
                      value={subCategory}
                      onChange={(e) => setSubCategory(e.target.value)}
                      required
                      className="w-full rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none placeholder:text-muted focus:shadow-[0_0_0_2px_var(--color-accent)]"
                    />
                  </div>
                ) : null}
              </div>

              {meta.hasCategories ? (
                <div className="flex flex-wrap gap-1.5">
                  {Array.from(new Set([...meta.presetCategories, ...categories])).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSubCategory(cat)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        subCategory === cat
                          ? "bg-accent text-accent-fg"
                          : "bg-surface-2 text-muted hover:text-fg"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              ) : null}

              {meta.hasNote ? (
                <div>
                  <label className="mb-1 block text-xs text-muted">संक्षिप्त विवरण (वैकल्पिक)</label>
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="संक्षिप्त परिचय या संदर्भ…"
                    className="w-full rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none placeholder:text-muted focus:shadow-[0_0_0_2px_var(--color-accent)]"
                  />
                </div>
              ) : null}

              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={6}
                required
                placeholder="यहाँ पूरा पाठ लिखें या पेस्ट करें…"
                className="w-full rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm leading-relaxed text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none placeholder:text-muted focus:shadow-[0_0_0_2px_var(--color-accent)]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted">यह सभी उपयोगकर्ताओं को मुख्य सूची में दिखेगा।</span>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-full bg-accent px-5 py-2 text-xs font-medium text-accent-fg shadow-sm transition-transform active:scale-95 disabled:opacity-50"
                >
                  {busy ? "सहेज रहे हैं…" : "प्रकाशित करें"}
                </button>
              </div>
              {saveError ? (
                <p className={`text-xs ${saveError.includes("प्रतीक्षारत") ? "text-good" : "text-bad"}`}>
                  {saveError}
                </p>
              ) : null}
            </form>
          ) : null}
        </section>
        ) : null}
      </div>
    </main>
  );
}

export function CollectionReaderView({
  kind,
  id,
  initialData,
}: {
  kind: SharedCategory;
  id: string;
  initialData?: CollectionInitialData;
}) {
  const router = useRouter();
  const meta = COLLECTION_META[kind];
  const orderKey = `order_${kind}`;
  const navigate = useNavigate();
  const { adminPin, approvePin, clearAdminPin } = useDeveloperPin();

  const matchesInitial = initialData && initialData.kind === kind;
  const [overrides, setOverrides] = useState<Record<string, PieceOverride>>(
    () => (matchesInitial ? initialData.overrides : {}),
  );
  const [customRows, setCustomRows] = useState<SharedText[]>(
    () => (matchesInitial ? initialData.customRows : []),
  );
  const [savedOrder, setSavedOrder] = useState<string[] | null>(
    () => (matchesInitial ? initialData.savedOrder : null),
  );
  const [loaded, setLoaded] = useState(() => Boolean(matchesInitial));

  const [saveError, setSaveError] = useState("");
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editText, setEditText] = useState("");
  const [busy, setBusy] = useState(false);
  const [vyakhyaOpen, setVyakhyaOpen] = useState(true);

  useEffect(() => {
    setEditing(false);
    const unsub = subscribeCollectionData(kind, (fresh) => {
      setOverrides(fresh.overrides);
      setCustomRows(fresh.customRows);
      setSavedOrder(fresh.savedOrder);
      setLoaded(true);
    });
    const hit = collectionClientCache.get(kind);
    if (hit) {
      setOverrides(hit.data.overrides);
      setCustomRows(hit.data.customRows);
      setSavedOrder(hit.data.savedOrder);
      setLoaded(true);
    } else if (initialData && initialData.kind === kind) {
      setOverrides(initialData.overrides);
      setCustomRows(initialData.customRows);
      setSavedOrder(initialData.savedOrder);
      setLoaded(!parseCustomRouteId(id));
    }
    if (!hit || Date.now() - hit.at >= COLLECTION_CACHE_TTL_MS) {
      void refreshCollectionInitialData(kind).finally(() => setLoaded(true));
    }
    return unsub;
  }, [kind, orderKey, id, initialData]);

  const listForNav = buildUnifiedCollection(kind, overrides, customRows, savedOrder, id);
  const navIndex = listForNav.findIndex((item) => item.id === id);
  const piece: UnifiedPiece | undefined = navIndex >= 0 ? listForNav[navIndex] : undefined;
  const prev = navIndex > 0 ? listForNav[navIndex - 1] : undefined;
  const next = navIndex >= 0 && navIndex < listForNav.length - 1 ? listForNav[navIndex + 1] : undefined;

  const swipe = useSmoothSwipe({
    itemKey: id,
    canPrev: Boolean(piece && prev),
    canNext: Boolean(piece && next),
    onPrev: () => {
      if (prev) void navigate({ to: meta.detailTo, params: { id: prev.id } });
    },
    onNext: () => {
      if (next) void navigate({ to: meta.detailTo, params: { id: next.id } });
    },
    disabled: editing || !piece,
    scrollTopOnChange: true,
    fullScreen: true,
  });

  if (!piece && !loaded && parseCustomRouteId(id) !== null) {
    return (
      <main className="px-4 py-16 text-center">
        <p className="font-serif text-xl text-muted">{meta.singular} खुल रहा है…</p>
      </main>
    );
  }

  if (!piece) {
    return (
      <main className="px-4 py-16 text-center">
        <p className="font-serif text-2xl">{meta.notFoundText}</p>
        <Link
          to={meta.listTo}
          className="mt-4 inline-flex items-center rounded-full bg-surface px-5 py-2.5 text-sm font-medium text-accent shadow-[0_0_0_1px_var(--color-line)]"
        >
          {meta.allLabel}
        </Link>
      </main>
    );
  }

  const builtinOverride = piece.source === "builtin" ? overrides[piece.id] : undefined;
  const detailVyakhya = kind === "mantra" ? mantraVyakhya[piece.id] : undefined;
  const badgeText =
    meta.badgeMode === "category"
      ? piece.category
      : meta.badgeMode === "index"
        ? `${meta.singular} ${navIndex + 1}`
        : meta.singular;

  const openEditor = () => {
    setEditTitle(piece.title);
    setEditCategory(piece.category);
    setEditNote(piece.note);
    setEditText(piece.text);
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim() || !editText.trim() || !adminPin) return;
    setBusy(true);
    setSaveError("");
    try {
      const cat = editCategory.trim() || meta.defaultCategory;
      const res =
        piece.source === "custom" && piece.sharedId
          ? await commitOrStageChange(
              {
                kind: "shared_update",
                id: piece.sharedId,
                category: kind,
                title: editTitle,
                subCategory: cat,
                note: editNote,
                text: editText,
                sectionLabel: `${meta.title} · ${piece.title}`,
                previous: {
                  title: piece.title,
                  subCategory: piece.category,
                  note: piece.note,
                  text: piece.text,
                },
                summary: `${meta.title} में "${piece.title}" की जगह "${editTitle.trim()}" संपादित`,
              },
              { adminPin, approvePin },
            )
          : await commitOrStageChange(
              {
                kind: "piece",
                section: kind,
                id: piece.id,
                category: cat,
                title: editTitle,
                note: editNote,
                text: editText,
                hidden: false,
                sectionLabel: `${meta.title} · ${piece.title}`,
                previous: {
                  title: piece.title,
                  category: piece.category,
                  note: piece.note,
                  text: piece.text,
                },
                summary: `${meta.title} में "${piece.title}" की जगह "${editTitle.trim()}" संपादित`,
              },
              { adminPin, approvePin },
            );
      if (!res.staged) {
        if (piece.source === "custom" && piece.sharedId) {
          setCustomRows((cur) =>
            cur.map((r) =>
              r.id === piece.sharedId
                ? { ...r, title: editTitle, subCategory: cat, note: editNote, text: editText }
                : r,
            ),
          );
        } else {
          setOverrides((cur) => ({
            ...cur,
            [piece.id]: {
              kind,
              id: piece.id,
              category: cat,
              title: editTitle,
              note: editNote,
              text: editText,
              hidden: false,
            },
          }));
        }
        setEditing(false);
        invalidateCollectionCache(kind);
        void router.invalidate();
      } else {
        setSaveError(res.message);
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "बदलाव सहेजने में त्रुटि हुई।");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteOrHide = async () => {
    if (!adminPin) return;
    setBusy(true);
    setSaveError("");
    try {
      const res =
        piece.source === "custom" && piece.sharedId
          ? await commitOrStageChange(
              {
                kind: "shared_delete",
                id: piece.sharedId,
                category: kind,
                sectionLabel: `${meta.title} · ${piece.title}`,
                previous: {
                  title: piece.title,
                  subCategory: piece.category,
                  note: piece.note,
                  text: piece.text,
                },
                summary: `${meta.title} से "${piece.title}" हटाने का सुझाव`,
              },
              { adminPin, approvePin },
            )
          : await commitOrStageChange(
              {
                kind: "piece",
                section: kind,
                id: piece.id,
                category: piece.category,
                title: piece.title,
                note: piece.note,
                text: piece.text,
                hidden: true,
                sectionLabel: `${meta.title} · ${piece.title}`,
                previous: {
                  title: piece.title,
                  category: piece.category,
                  note: piece.note,
                  text: piece.text,
                  hidden: false,
                },
                summary: `${meta.title} से "${piece.title}" हटाने/छिपाने का सुझाव`,
              },
              { adminPin, approvePin },
            );
      if (res.staged) {
        setSaveError(res.message);
        return;
      }
      if (piece.source === "custom" && piece.sharedId) {
        const deletedId = piece.sharedId;
        setCustomRows((cur) => cur.filter((r) => r.id !== deletedId));
      } else {
        setOverrides((cur) => ({
          ...cur,
          [piece.id]: {
            kind,
            id: piece.id,
            category: piece.category,
            title: piece.title,
            note: piece.note,
            text: piece.text,
            hidden: true,
          },
        }));
      }
      setEditing(false);
      invalidateCollectionCache(kind);
      void router.invalidate();
      if (next) {
        void navigate({ to: meta.detailTo, params: { id: next.id } });
      } else if (prev) {
        void navigate({ to: meta.detailTo, params: { id: prev.id } });
      } else {
        void navigate({ to: meta.listTo });
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "हटाने में त्रुटि हुई।");
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    if (!adminPin || piece.source !== "builtin") return;
    setBusy(true);
    setSaveError("");
    try {
      const res = await commitOrStageChange(
        {
          kind: "piece",
          section: kind,
          id: piece.id,
          category: piece.category,
          title: piece.title,
          note: piece.note,
          text: piece.text,
          reset: true,
          summary: `${meta.singular} मूल पाठ बहाल: ${piece.title}`,
        },
        { adminPin, approvePin },
      );
      if (res.staged) {
        setSaveError(res.message);
        return;
      }
      setOverrides((cur) => {
        const nextMap = { ...cur };
        delete nextMap[piece.id];
        return nextMap;
      });
      setEditing(false);
      invalidateCollectionCache(kind);
      void router.invalidate();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "मूल पाठ बहाल नहीं हो सका।");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-[calc(100dvh-7rem)] touch-pan-y pb-6">
      <ReaderTop
        backTo={meta.listTo}
        kicker={meta.hasCategories ? piece.category : meta.singular}
        title={piece.title}
        actions={<PieceBookmarkButton kind={kind} id={piece.id} />}
      />

      <div className="mx-auto max-w-2xl touch-pan-y overflow-x-hidden" {...swipe.bind}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-4 sm:px-4">
          <FontControls />
          <span className="text-xs font-medium tabular-nums text-muted">
            {navIndex + 1} / {listForNav.length}
          </span>
        </div>

        {builtinOverride?.hidden ? (
          <div className="px-3 pt-3 sm:px-4">
            <p className="rounded-2xl bg-bad/10 px-4 py-2.5 text-xs text-bad">
              यह {meta.singular} सूची से छिपाया हुआ है। एडिट करके इसे पुनः प्रकाशित कर सकते हैं।
            </p>
          </div>
        ) : null}

        <article className="px-3 pt-4 pb-3 sm:px-4" style={swipe.style}>
          <VerseBlock
            text={piece.text}
            badge={badgeText}
            flow={kind === "mantra" || piece.id === "a16"}
            compact={piece.id === "a16"}
          />
        </article>

        {detailVyakhya ? (
          <div className="px-3 pb-4 sm:px-4">
            <section className="overflow-hidden rounded-2xl border border-line bg-surface">
              <button
                type="button"
                onClick={() => setVyakhyaOpen((v) => !v)}
                className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-surface-2/50"
              >
                <div className="flex items-center gap-2">
                  <BookOpenText className="size-4 text-accent" />
                  <span className="font-serif text-base font-semibold text-fg">
                    विस्तृत व्याख्या एवं शब्दार्थ
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted">
                  <span>{vyakhyaOpen ? "संक्षिप्त" : "पढ़ें"}</span>
                  {vyakhyaOpen ? (
                    <ChevronUp className="size-4" />
                  ) : (
                    <ChevronDown className="size-4" />
                  )}
                </span>
              </button>

              {vyakhyaOpen ? (
                <div className="space-y-4 border-t border-line px-4 py-4">
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold tracking-wide text-accent">
                      मुख्य भाव (सार)
                    </p>
                    <p className="text-sm leading-relaxed text-fg">{detailVyakhya.saar}</p>
                  </div>

                  <div className="space-y-2 border-t border-line/70 pt-3.5">
                    <p className="text-[11px] font-semibold tracking-wide text-gold">
                      विस्तृत व्याख्या
                    </p>
                    <div className="space-y-2.5 text-sm leading-[1.85] text-fg/92">
                      {detailVyakhya.vyakhya.map((para, pIdx) => (
                        <p key={pIdx}>{para}</p>
                      ))}
                    </div>
                  </div>

                  {detailVyakhya.shabdarth.length > 0 ? (
                    <div className="space-y-2 border-t border-line/70 pt-3.5">
                      <p className="text-[11px] font-semibold tracking-wide text-gold">
                        प्रमुख शब्दार्थ
                      </p>
                      <dl className="divide-y divide-line/60 rounded-xl bg-surface-2/65 px-3 py-1">
                        {detailVyakhya.shabdarth.map((entry, sIdx) => (
                          <div
                            key={sIdx}
                            className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:gap-3"
                          >
                            <dt className="shrink-0 font-serif text-sm font-semibold text-accent sm:min-w-36">
                              {entry.term}
                            </dt>
                            <dd className="text-xs leading-relaxed text-fg/90 sm:text-sm">
                              {entry.meaning}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ) : null}

                  {detailVyakhya.vidhi ? (
                    <div className="space-y-1 border-t border-line/70 pt-3.5">
                      <p className="text-[11px] font-semibold tracking-wide text-good">
                        कब और कैसे पाठ करें
                      </p>
                      <p className="text-xs leading-relaxed text-muted sm:text-sm">
                        {detailVyakhya.vidhi}
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="border-t border-line/60 px-4 py-2.5 text-xs leading-relaxed text-muted">
                  {detailVyakhya.saar}
                </p>
              )}
            </section>
          </div>
        ) : piece.note ? (
          <div className="px-3 pb-3 sm:px-4">
            <div className="rounded-2xl border border-gold/25 bg-surface/85 px-4 py-3 shadow-xs">
              <p className="text-[11px] font-semibold tracking-wide text-accent">
                {kind === "mantra" ? "संक्षिप्त भावार्थ व सार" : "संदर्भ व परिचय"}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-fg/90">{piece.note}</p>
            </div>
          </div>
        ) : null}

        <p className="px-3 pb-4 text-center text-[11px] text-muted sm:px-4">
          अगले या पिछले {meta.singular} के लिए बाएँ–दाएँ स्वाइप करें
        </p>

        <div className="grid grid-cols-2 gap-3 px-3 pb-5 sm:px-4">
          {prev ? (
            <Link
              to={meta.detailTo}
              params={{ id: prev.id }}
              className="card-elevated card-interactive flex min-h-12 items-center justify-center gap-1.5 py-3 pr-4 pl-3 font-medium"
            >
              <ChevronLeft className="size-4 text-muted" />
              <span>{meta.prevLabel}</span>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link
              to={meta.detailTo}
              params={{ id: next.id }}
              className="flex min-h-12 items-center justify-center gap-1.5 rounded-[var(--radius-card)] bg-accent py-3 pr-3 pl-4 font-medium text-accent-fg shadow-sm transition-transform active:scale-95"
            >
              <span>{meta.nextLabel}</span>
              <ChevronRight className="size-4" />
            </Link>
          ) : (
            <span />
          )}
        </div>

        {/* Developer Editor (only shown when unlocked in Settings) */}
        {adminPin ? (
          <div className="px-3 pb-4 sm:px-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface/60 px-4 py-3 shadow-[0_0_0_1px_var(--color-line)]">
              <span className="flex items-center gap-1.5 text-xs text-muted">
                <ShieldCheck className="size-4 text-good" />
                <span>{meta.singular} सुधार (डेवलपर मोड)</span>
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => (editing ? setEditing(false) : openEditor())}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-fg"
                >
                  <Pencil className="size-3.5" />
                  <span>{editing ? "बंद करें" : "एडिट करें"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearAdminPin();
                    setEditing(false);
                  }}
                  className="min-h-9 rounded-full bg-surface-2 px-3 py-1.5 text-xs text-muted hover:text-fg"
                >
                  लॉक करें
                </button>
              </div>
            </div>

            {saveError ? (
              <p
                className={`mt-2 text-xs ${saveError.includes("प्रतीक्षारत") ? "text-good" : "text-bad"}`}
              >
                {saveError}
              </p>
            ) : null}

            {editing ? (
              <form onSubmit={(e) => void handleSave(e)} className="card-elevated mt-3 space-y-3 p-4">
              <div className={`grid grid-cols-1 gap-3 ${meta.hasCategories ? "sm:grid-cols-2" : ""}`}>
                <div>
                  <label className="mb-1 block text-xs text-muted">शीर्षक</label>
                  <input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    required
                    className="w-full rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                  />
                </div>
                {meta.hasCategories ? (
                  <div>
                    <label className="mb-1 block text-xs text-muted">श्रेणी</label>
                    <input
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      required
                      className="w-full rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                    />
                  </div>
                ) : null}
              </div>
              {meta.hasNote || editNote ? (
                <div>
                  <label className="mb-1 block text-xs text-muted">संक्षिप्त विवरण / टिप्पणी</label>
                  <input
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    className="w-full rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                  />
                </div>
              ) : null}
              <div>
                <label className="mb-1 block text-xs text-muted">पूरा पाठ</label>
                <textarea
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  rows={7}
                  required
                  className="w-full rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm leading-relaxed text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {builtinOverride ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReset()}
                      className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3.5 py-2 text-xs font-medium text-muted hover:text-fg"
                    >
                      <RotateCcw className="size-3.5" />
                      <span>मूल पाठ पर लौटें</span>
                    </button>
                  ) : null}
                  {piece.source === "custom" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDeleteOrHide()}
                      className="inline-flex items-center gap-1 rounded-full bg-bad/10 px-3.5 py-2 text-xs font-medium text-bad hover:bg-bad/15"
                    >
                      <Trash2 className="size-3.5" />
                      <span>हटाएँ</span>
                    </button>
                  ) : !builtinOverride?.hidden ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDeleteOrHide()}
                      className="inline-flex items-center gap-1 rounded-full bg-bad/10 px-3.5 py-2 text-xs font-medium text-bad hover:bg-bad/15"
                    >
                      <EyeOff className="size-3.5" />
                      <span>सूची से हटाएँ</span>
                    </button>
                  ) : null}
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-full bg-accent px-5 py-2 text-xs font-medium text-accent-fg shadow-sm"
                >
                  {busy ? "सहेज रहे हैं…" : "सहेजें"}
                </button>
              </div>
            </form>
            ) : null}
          </div>
        ) : null}
      </div>
    </main>
  );
}

if (typeof window !== "undefined") {
  window.addEventListener(SYNC_EVENT, () => {
    for (const [kind, subs] of collectionListeners.entries()) {
      const fresh = readColLocal(kind);
      if (fresh) {
        collectionClientCache.set(kind, { data: fresh, at: Date.now() });
        for (const cb of subs) cb(fresh);
      }
    }
  });
}

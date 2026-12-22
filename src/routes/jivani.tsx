import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronDown,
  ChevronUp,
  MapPin,
  Pencil,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  DeveloperToolbar,
  moveArrayItem,
  parseConfigArray,
} from "@/components/developer-list-editor";
import { PageHeader } from "@/components/reader";
import { bishnoiHistory, jivani } from "@/data/content";
import { useDeveloperPin } from "@/lib/admin";
import { commitOrStageChange } from "@/lib/pending-changes";
import { getSiteConfigCached, subscribeRemoteSync } from "@/lib/remote-sync";

type StorySection = (typeof jivani)[number];

export const Route = createFileRoute("/jivani")({
  head: () => ({ meta: [{ title: "जीवनी व इतिहास · श्री गुरु जम्भेश्वर · बिश्नोई शब्दवाणी" }] }),
  component: JivaniPage,
});

function renderEditorialBody(body: string) {
  const lines = body
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div className="space-y-3 text-[15px] leading-[1.9] text-fg/92">
      {lines.map((line, i) => {
        if (line.startsWith("मूल मंत्र:")) {
          return (
            <p
              key={i}
              className="border-l-2 border-accent pl-3 font-serif text-base font-semibold text-fg"
            >
              {line}
            </p>
          );
        }
        if (line.startsWith("•")) {
          const clean = line.replace(/^•\s*/, "");
          const colonIdx = clean.indexOf(":");
          return (
            <p key={i} className="flex items-start gap-2.5 text-sm leading-[1.8]">
              <span className="mt-2.5 size-1 shrink-0 rounded-full bg-gold" aria-hidden="true" />
              <span>
                {colonIdx > 0 && colonIdx < 28 ? (
                  <>
                    <strong className="font-semibold text-fg">
                      {clean.slice(0, colonIdx).trim()}:{" "}
                    </strong>
                    <span className="text-muted">{clean.slice(colonIdx + 1).trim()}</span>
                  </>
                ) : (
                  <span className="text-fg/90">{clean}</span>
                )}
              </span>
            </p>
          );
        }
        return <p key={i}>{line}</p>;
      })}
    </div>
  );
}

function JivaniPage() {
  const { adminPin, approvePin } = useDeveloperPin();
  const [tab, setTab] = useState<"jivani" | "history">("jivani");
  const [jivaniItems, setJivaniItems] = useState<StorySection[]>([...jivani]);
  const [historyItems, setHistoryItems] = useState<StorySection[]>([...bishnoiHistory]);
  const [savedJivani, setSavedJivani] = useState(false);
  const [savedHistory, setSavedHistory] = useState(false);

  const [openIds, setOpenIds] = useState<Record<string, boolean>>({ j1: true, h1: true });
  const [editMode, setEditMode] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    let active = true;
    const load = () => {
      void Promise.all([
        getSiteConfigCached("jivani_items").catch(() => null),
        getSiteConfigCached("history_items").catch(() => null),
      ]).then(([rawJ, rawH]) => {
        if (!active) return;
        const pj = parseConfigArray<StorySection>(rawJ);
        if (pj) {
          setJivaniItems(pj);
          setSavedJivani(true);
        }
        const ph = parseConfigArray<StorySection>(rawH);
        if (ph) {
          setHistoryItems(ph);
          setSavedHistory(true);
        }
      });
    };
    load();
    const unsub = subscribeRemoteSync(load);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const list = tab === "jivani" ? jivaniItems : historyItems;
  const configKey = tab === "jivani" ? "jivani_items" : "history_items";
  const hasSaved = tab === "jivani" ? savedJivani : savedHistory;
  const allOpen = list.every((item) => Boolean(openIds[item.id]));

  const setList = (next: StorySection[]) => {
    if (tab === "jivani") setJivaniItems(next);
    else setHistoryItems(next);
  };

  const toggleAll = () => {
    if (allOpen) {
      setOpenIds((prev) => {
        const next = { ...prev };
        for (const item of list) next[item.id] = false;
        return next;
      });
    } else {
      setOpenIds((prev) => {
        const next = { ...prev };
        for (const item of list) next[item.id] = true;
        return next;
      });
    }
  };

  const persist = async (next: StorySection[]) => {
    const prev = list;
    setList(next);
    if (!adminPin) return;
    setBusy(true);
    setSaveError("");
    try {
      const res = await commitOrStageChange(
        {
          kind: "site_config",
          configKey,
          payload: next,
          sectionLabel: tab === "jivani" ? "गुरु जम्भेश्वर जीवनी" : "बिश्नोई इतिहास",
          previous: prev,
          summary: tab === "jivani" ? "जीवनी अनुभाग में बदलाव" : "बिश्नोई इतिहास में बदलाव",
        },
        { adminPin, approvePin },
      );
      if (!res.staged) {
        if (tab === "jivani") setSavedJivani(true);
        else setSavedHistory(true);
      } else {
        setSaveError(res.message);
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "बदलाव सहेजे नहीं जा सके।");
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    if (!adminPin) return;
    setBusy(true);
    setSaveError("");
    try {
      const res = await commitOrStageChange(
        {
          kind: "site_config",
          configKey,
          reset: true,
          summary: tab === "jivani" ? "जीवनी मूल रूप बहाल" : "इतिहास मूल रूप बहाल",
        },
        { adminPin, approvePin },
      );
      if (!res.staged) {
        if (tab === "jivani") {
          setJivaniItems([...jivani]);
          setSavedJivani(false);
        } else {
          setHistoryItems([...bishnoiHistory]);
          setSavedHistory(false);
        }
        setEditingIndex(null);
        setEditMode(false);
      } else {
        setSaveError(res.message);
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "मूल विवरण बहाल नहीं हो सका।");
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = () => {
    const newId = `sec-${Date.now()}`;
    const next: StorySection[] = [
      ...list,
      {
        id: newId,
        badge: tab === "jivani" ? "प्रसंग" : "इतिहास",
        title: "नया शीर्षक",
        body: "विवरण यहाँ लिखें।",
      },
    ];
    setOpenIds((prev) => ({ ...prev, [newId]: true }));
    setEditMode(true);
    setEditingIndex(next.length - 1);
    void persist(next);
  };

  return (
    <main className="fade-up mx-auto w-full max-w-2xl pb-24">
      <PageHeader
        backTo="/"
        title="जीवनी व इतिहास"
        subtitle={
          tab === "jivani"
            ? "श्री गुरु जम्भेश्वर भगवान · 1451–1536 ई."
            : "बिश्नोई समाज · 1485 ई. से आज तक"
        }
      />

      <div className="space-y-4 px-3 pt-4 sm:px-4">
        {/* Clean Minimal Tab Row + Expand All */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-full bg-surface p-1 ring-1 ring-line">
            <button
              type="button"
              onClick={() => {
                setTab("jivani");
                setEditingIndex(null);
              }}
              className={`min-h-9 rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
                tab === "jivani"
                  ? "bg-accent text-accent-fg shadow-xs"
                  : "text-muted hover:text-fg"
              }`}
            >
              गुरु जीवनी
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("history");
                setEditingIndex(null);
              }}
              className={`min-h-9 rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
                tab === "history"
                  ? "bg-accent text-accent-fg shadow-xs"
                  : "text-muted hover:text-fg"
              }`}
            >
              बिश्नोई इतिहास
            </button>
          </div>

          <button
            type="button"
            onClick={toggleAll}
            className="rounded-full px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface hover:text-fg"
          >
            {allOpen ? "संक्षिप्त करें" : "सभी अध्याय खोलें"}
          </button>
        </div>

        {/* Quiet Editorial Accordion Chapters */}
        <section className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {list.map((sec, idx) => {
            const isOpen = Boolean(openIds[sec.id]) || (editMode && editingIndex === idx);
            const isEditing = editMode && Boolean(adminPin) && editingIndex === idx;
            const preview = sec.body.split("\n")[0]?.replace(/^•\s*/, "") ?? "";
            const nextItem = list[idx + 1];

            return (
              <article key={sec.id} id={`chapter-${sec.id}`} className="scroll-mt-20">
                <button
                  type="button"
                  onClick={() =>
                    setOpenIds((prev) => ({
                      ...prev,
                      [sec.id]: !isOpen,
                    }))
                  }
                  className="flex w-full items-start justify-between gap-3 px-4 py-4 text-left transition-colors hover:bg-surface-2/40 sm:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-muted">
                      <span className="font-semibold tabular-nums text-accent">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{sec.badge}</span>
                    </div>
                    <h2 className="mt-1 font-serif text-lg font-semibold leading-snug text-fg sm:text-xl">
                      {sec.title}
                    </h2>
                    {!isOpen && preview ? (
                      <p className="mt-1 line-clamp-1 text-xs text-muted sm:text-sm">{preview}</p>
                    ) : null}
                  </div>
                  <span className="mt-2 grid size-8 shrink-0 place-items-center rounded-full text-muted">
                    {isOpen ? (
                      <ChevronUp className="size-4.5" />
                    ) : (
                      <ChevronDown className="size-4.5" />
                    )}
                  </span>
                </button>

                {isOpen ? (
                  <div className="border-t border-line/60 px-4 pt-3.5 pb-5 sm:px-5">
                    {renderEditorialBody(sec.body)}

                    {nextItem && !editMode ? (
                      <div className="mt-4 flex justify-end border-t border-line/50 pt-3">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenIds((prev) => ({
                              ...prev,
                              [sec.id]: false,
                              [nextItem.id]: true,
                            }));
                            window.setTimeout(() => {
                              document
                                .getElementById(`chapter-${nextItem.id}`)
                                ?.scrollIntoView({ behavior: "smooth", block: "start" });
                            }, 60);
                          }}
                          className="text-xs font-medium text-accent hover:underline"
                        >
                          अगला: {nextItem.title} →
                        </button>
                      </div>
                    ) : null}

                    {editMode && adminPin ? (
                      <div className="mt-4 border-t border-line pt-3">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy || idx === 0}
                              onClick={() => void persist(moveArrayItem(list, idx, -1))}
                              className="grid size-8 place-items-center rounded-lg bg-surface-2 text-fg disabled:opacity-30"
                              aria-label="ऊपर ले जाएँ"
                            >
                              <ArrowUp className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busy || idx === list.length - 1}
                              onClick={() => void persist(moveArrayItem(list, idx, 1))}
                              className="grid size-8 place-items-center rounded-lg bg-surface-2 text-fg disabled:opacity-30"
                              aria-label="नीचे ले जाएँ"
                            >
                              <ArrowDown className="size-3.5" />
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingIndex(isEditing ? null : idx)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-accent/15 px-2.5 text-xs font-medium text-accent"
                            >
                              <Pencil className="size-3.5" />
                              <span>{isEditing ? "बंद" : "एडिट"}</span>
                            </button>
                            {list.length > 1 ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setEditingIndex(null);
                                  void persist(list.filter((_, sIdx) => sIdx !== idx));
                                }}
                                className="grid size-8 place-items-center rounded-lg bg-bad/15 text-bad"
                                aria-label="हटाएँ"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            ) : null}
                          </div>
                        </div>

                        {isEditing ? (
                          <div className="mt-3 space-y-2">
                            <input
                              value={sec.badge}
                              onChange={(e) =>
                                setList(
                                  list.map((it, sIdx) =>
                                    sIdx === idx ? { ...it, badge: e.target.value } : it,
                                  ),
                                )
                              }
                              placeholder="बैज"
                              className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg ring-1 ring-line outline-none"
                            />
                            <input
                              value={sec.title}
                              onChange={(e) =>
                                setList(
                                  list.map((it, sIdx) =>
                                    sIdx === idx ? { ...it, title: e.target.value } : it,
                                  ),
                                )
                              }
                              placeholder="शीर्षक"
                              className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg ring-1 ring-line outline-none"
                            />
                            <textarea
                              rows={5}
                              value={sec.body}
                              onChange={(e) =>
                                setList(
                                  list.map((it, sIdx) =>
                                    sIdx === idx ? { ...it, body: e.target.value } : it,
                                  ),
                                )
                              }
                              placeholder="विवरण"
                              className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg ring-1 ring-line outline-none"
                            />
                            <div className="flex justify-end">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setEditingIndex(null);
                                  void persist(list);
                                }}
                                className="rounded-full bg-accent px-4 py-1.5 text-xs font-medium text-accent-fg"
                              >
                                {busy ? "सहेज रहे हैं…" : "सहेजें"}
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })}
        </section>

        <DeveloperToolbar
          label={tab === "jivani" ? "गुरु जीवनी" : "बिश्नोई इतिहास"}
          editMode={editMode}
          onToggleEdit={(v) => {
            setEditMode(v);
            if (!v) setEditingIndex(null);
          }}
          onAdd={handleAdd}
          hasSaved={hasSaved}
          onReset={() => void handleReset()}
          busy={busy}
          errorMsg={saveError}
        />

        <div className="grid grid-cols-2 gap-3 pt-1">
          <Link
            to="/shabad"
            className="card-elevated card-interactive flex items-center justify-center gap-2 p-3.5 text-sm font-medium text-accent"
          >
            <BookOpen className="size-4" />
            <span>शब्दवाणी पढ़ें</span>
          </Link>
          <Link
            to="/dham"
            className="card-elevated card-interactive flex items-center justify-center gap-2 p-3.5 text-sm font-medium text-fg"
          >
            <MapPin className="size-4 text-accent" />
            <span>प्रमुख धाम</span>
          </Link>
        </div>
      </div>
    </main>
  );
}

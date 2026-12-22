import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, BookOpen, MapPin, Pencil, Trash2 } from "lucide-react";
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

function JivaniPage() {
  const { adminPin, approvePin } = useDeveloperPin();
  const [tab, setTab] = useState<"jivani" | "history">("jivani");
  const [jivaniItems, setJivaniItems] = useState<StorySection[]>([...jivani]);
  const [historyItems, setHistoryItems] = useState<StorySection[]>([...bishnoiHistory]);
  const [savedJivani, setSavedJivani] = useState(false);
  const [savedHistory, setSavedHistory] = useState(false);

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

  const setList = (next: StorySection[]) => {
    if (tab === "jivani") setJivaniItems(next);
    else setHistoryItems(next);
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
    const next: StorySection[] = [
      ...list,
      {
        id: `sec-${Date.now()}`,
        badge: tab === "jivani" ? "प्रसंग" : "इतिहास",
        title: "नया शीर्षक",
        body: "विवरण यहाँ लिखें।",
      },
    ];
    setEditMode(true);
    setEditingIndex(next.length - 1);
    void persist(next);
  };

  return (
    <main className="fade-up pb-10">
      <PageHeader
        backTo="/"
        title="जीवनी व इतिहास"
        subtitle="श्री गुरु जम्भेश्वर एवं बिश्नोई समाज का इतिहास"
      />

      <div className="px-3 pt-4 sm:px-4 md:px-0">
        <div className="inline-flex rounded-full bg-surface p-1 shadow-[0_0_0_1px_var(--color-line)]">
          <button
            type="button"
            onClick={() => {
              setTab("jivani");
              setEditingIndex(null);
            }}
            className={`min-h-9 rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
              tab === "jivani" ? "bg-accent text-accent-fg shadow-sm" : "text-muted hover:text-fg"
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
              tab === "history" ? "bg-accent text-accent-fg shadow-sm" : "text-muted hover:text-fg"
            }`}
          >
            बिश्नोई इतिहास
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {list.map((sec, idx) => {
            const isEditing = editMode && Boolean(adminPin) && editingIndex === idx;
            return (
              <article key={sec.id} className="card-elevated p-4 sm:p-5">
                <span className="inline-flex rounded-full bg-accent/12 px-2.5 py-0.5 text-xs font-medium text-accent">
                  {sec.badge}
                </span>
                <h2 className="mt-2 font-serif text-xl text-fg">{sec.title}</h2>
                <div className="mt-2 space-y-2 text-sm leading-relaxed text-muted">
                  {sec.body.split("\n").map((line, i) => (
                    <p key={i} className={line.startsWith("मूल मंत्र:") ? "font-medium text-fg" : ""}>
                      {line}
                    </p>
                  ))}
                </div>

                {editMode && adminPin ? (
                  <div className="mt-3 border-t border-line/60 pt-3">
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
                            className="grid size-8 place-items-center rounded-lg bg-bad/10 text-bad"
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
                          className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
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
                          className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                        />
                        <textarea
                          rows={4}
                          value={sec.body}
                          onChange={(e) =>
                            setList(
                              list.map((it, sIdx) =>
                                sIdx === idx ? { ...it, body: e.target.value } : it,
                              ),
                            )
                          }
                          placeholder="विवरण"
                          className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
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
              </article>
            );
          })}
        </div>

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

        <div className="mt-4 grid grid-cols-2 gap-3">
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

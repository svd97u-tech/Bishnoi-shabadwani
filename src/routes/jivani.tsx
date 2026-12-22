import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Flame,
  Landmark,
  MapPin,
  Pencil,
  ScrollText,
  Sparkles,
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

function renderRichBody(body: string) {
  const lines = body
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const bulletLines = lines.filter((l) => l.startsWith("•"));
  const isFactGrid = bulletLines.length >= 5 && bulletLines.length === lines.length;

  if (isFactGrid) {
    return (
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {bulletLines.map((line, i) => {
          const clean = line.replace(/^•\s*/, "");
          const colonIdx = clean.indexOf(":");
          if (colonIdx > 0 && colonIdx < 32) {
            const label = clean.slice(0, colonIdx).trim();
            const val = clean.slice(colonIdx + 1).trim();
            return (
              <div
                key={i}
                className="rounded-xl bg-surface-2/80 px-3 py-2 ring-1 ring-line/80"
              >
                <dt className="text-[11px] font-semibold text-gold">{label}</dt>
                <dd className="mt-0.5 text-xs leading-relaxed text-fg sm:text-[13px]">{val}</dd>
              </div>
            );
          }
          return (
            <div
              key={i}
              className="rounded-xl bg-surface-2/80 px-3 py-2 text-xs leading-relaxed text-fg ring-1 ring-line/80"
            >
              {clean}
            </div>
          );
        })}
      </dl>
    );
  }

  return (
    <div className="space-y-2.5">
      {lines.map((line, i) => {
        if (line.startsWith("मूल मंत्र:")) {
          return (
            <div
              key={i}
              className="rounded-2xl border border-gold/35 bg-gradient-to-r from-accent/14 via-gold/10 to-transparent px-3.5 py-2.5 text-sm font-semibold text-fg"
            >
              {line}
            </div>
          );
        }
        if (line.startsWith("•")) {
          const clean = line.replace(/^•\s*/, "");
          const colonIdx = clean.indexOf(":");
          return (
            <div
              key={i}
              className="flex items-start gap-2.5 rounded-xl bg-surface-2/65 px-3 py-2 text-xs leading-relaxed text-fg/95 ring-1 ring-line/65 sm:text-sm"
            >
              <span
                aria-hidden="true"
                className="mt-2 size-1.5 shrink-0 rounded-full bg-accent"
              />
              <span>
                {colonIdx > 0 && colonIdx < 28 ? (
                  <>
                    <strong className="font-semibold text-gold">
                      {clean.slice(0, colonIdx).trim()}:{" "}
                    </strong>
                    {clean.slice(colonIdx + 1).trim()}
                  </>
                ) : (
                  clean
                )}
              </span>
            </div>
          );
        }
        if (line.includes("“सिर साटे")) {
          return (
            <blockquote
              key={i}
              className="border-l-4 border-accent bg-surface-2/70 py-2.5 pr-3 pl-3.5 text-xs leading-relaxed text-fg sm:text-sm"
            >
              {line}
            </blockquote>
          );
        }
        return (
          <p key={i} className="text-sm leading-[1.78] text-fg/90">
            {line}
          </p>
        );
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

  const jumpToSection = (id: string) => {
    const el = document.getElementById(`story-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <main className="fade-up pb-24">
      <PageHeader
        backTo="/"
        title="जीवनी व इतिहास"
        subtitle="श्री गुरु जम्भेश्वर भगवान एवं बिश्नोई समाज"
      />

      <div className="space-y-4 px-3 pt-3 sm:px-4 md:px-0">
        {/* Adaptive Heritage Hero */}
        <section
          className="relative overflow-hidden rounded-[1.5rem] border border-gold/35 p-4 text-[#fff8ef] shadow-[0_14px_30px_-14px_rgba(110,44,14,0.42)] sm:p-5"
          style={{
            backgroundImage:
              tab === "jivani"
                ? "radial-gradient(85% 95% at 92% 10%, rgba(251, 196, 98, 0.34), transparent 56%), linear-gradient(135deg, #be501c 0%, #863112 58%, #58200c 100%)"
                : "radial-gradient(85% 95% at 92% 10%, rgba(116, 198, 157, 0.25), transparent 56%), linear-gradient(135deg, #3f5d3f 0%, #2a422b 58%, #1e2f1f 100%)",
          }}
        >
          <div className="relative flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              {tab === "jivani" ? (
                <div className="relative shrink-0">
                  <div className="size-16 overflow-hidden rounded-full border-2 border-[#ffd984]/80 bg-black/20 p-0.5 shadow-md sm:size-18">
                    <img
                      src="/images/guru-logo.jpg"
                      alt="श्री गुरु जम्भेश्वर भगवान"
                      className="size-full rounded-full object-cover"
                    />
                  </div>
                </div>
              ) : (
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/14 text-[#ffe3a3] ring-1 ring-white/22 sm:size-16">
                  <Landmark className="size-7" />
                </span>
              )}

              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/16 px-2.5 py-0.5 text-[10px] font-semibold text-[#ffe3a3] ring-1 ring-white/20">
                  <Sparkles className="size-2.5" />
                  {tab === "jivani" ? "1451 – 1536 ई." : "1485 ई. से आज तक"}
                </span>
                <h2 className="mt-1 font-serif text-xl font-semibold leading-tight text-white sm:text-2xl">
                  {tab === "jivani"
                    ? "श्री गुरु जम्भेश्वर भगवान"
                    : "बिश्नोई समाज का गौरवमयी इतिहास"}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#fff2e3]/90 sm:text-sm">
                  {tab === "jivani"
                    ? "॥ ओ३म् विष्णु विष्णु तू भण रे प्राणी ॥"
                    : "“सिर साटे रूंख रहे तो भी सस्तो जाण” — प्रकृति व जीव-रक्षा की अमर परंपरा"}
                </p>
              </div>
            </div>
          </div>

          <div className="relative mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(tab === "jivani"
              ? [
                  { k: "1451 ई.", v: "पीपासर में जन्म" },
                  { k: "120", v: "पावन शब्दवाणी" },
                  { k: "29", v: "धर्म नियम" },
                  { k: "51 वर्ष", v: "धर्म-उपदेश काल" },
                ]
              : [
                  { k: "1485 ई.", v: "समराथल स्थापना" },
                  { k: "1730 ई.", v: "खेजड़ली बलिदान" },
                  { k: "363", v: "अमर शहीद" },
                  { k: "84 गाँव", v: "पर्यावरण संकल्प" },
                ]
            ).map((stat) => (
              <div
                key={stat.k}
                className="rounded-xl bg-white/12 px-3 py-2 text-center ring-1 ring-white/16"
              >
                <p className="font-serif text-sm font-bold text-[#ffe3a3] sm:text-base">{stat.k}</p>
                <p className="text-[10px] text-white/85 sm:text-[11px]">{stat.v}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Full-width Modern Segmented Switcher */}
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-surface p-1 ring-1 ring-line">
          <button
            type="button"
            onClick={() => {
              setTab("jivani");
              setEditingIndex(null);
            }}
            className={`min-h-10 rounded-xl px-3 py-2 text-xs font-semibold transition-all sm:text-sm ${
              tab === "jivani"
                ? "bg-accent text-accent-fg shadow-xs"
                : "text-muted hover:text-fg"
            }`}
          >
            गुरु जीवनी ({jivaniItems.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("history");
              setEditingIndex(null);
            }}
            className={`min-h-10 rounded-xl px-3 py-2 text-xs font-semibold transition-all sm:text-sm ${
              tab === "history"
                ? "bg-accent text-accent-fg shadow-xs"
                : "text-muted hover:text-fg"
            }`}
          >
            बिश्नोई इतिहास ({historyItems.length})
          </button>
        </div>

        {/* Horizontal Quick-Jump Chapter Chips */}
        <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 sm:-mx-4 sm:px-4 md:mx-0 md:px-0">
          {list.map((sec, idx) => (
            <button
              key={`chip-${sec.id}`}
              type="button"
              onClick={() => jumpToSection(sec.id)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-[11px] font-medium text-fg ring-1 ring-line transition-colors hover:border-accent hover:text-accent active:scale-95"
            >
              <span className="font-bold text-gold">{idx + 1}.</span>
              <span>{sec.badge}</span>
            </button>
          ))}
        </div>

        {/* Structured Vertical Timeline */}
        <div className="relative space-y-3 pl-4 before:absolute before:top-3 before:bottom-3 before:left-[7px] before:w-0.5 before:bg-gradient-to-b before:from-accent before:via-gold/60 before:to-line sm:pl-6 sm:before:left-[9px]">
          {list.map((sec, idx) => {
            const isEditing = editMode && Boolean(adminPin) && editingIndex === idx;
            return (
              <article
                id={`story-${sec.id}`}
                key={sec.id}
                className="card-elevated relative scroll-mt-20 border border-line p-4 sm:p-5"
              >
                {/* Timeline Node */}
                <span
                  aria-hidden="true"
                  className="absolute top-5 -left-[18px] grid size-3.5 place-items-center rounded-full bg-accent ring-4 ring-bg sm:-left-[23px] sm:size-4"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex rounded-full bg-gold/20 px-2.5 py-0.5 text-[11px] font-bold text-gold ring-1 ring-gold/30">
                      {sec.badge}
                    </span>
                    <span className="text-[11px] font-medium text-muted">
                      प्रसंग {idx + 1} / {list.length}
                    </span>
                  </div>
                </div>

                <h3 className="mt-2 font-serif text-lg font-semibold leading-snug text-fg sm:text-xl">
                  {sec.title}
                </h3>

                <div className="mt-3">{renderRichBody(sec.body)}</div>

                {editMode && adminPin ? (
                  <div className="mt-3.5 border-t border-line pt-3">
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
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-accent/18 px-2.5 text-xs font-medium text-accent"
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

        {/* Quick Related Navigation */}
        <div className="grid grid-cols-2 gap-2.5 pt-1 sm:grid-cols-4">
          {[
            { to: "/shabad" as const, icon: BookOpen, label: "शब्दवाणी" },
            { to: "/niyam" as const, icon: ScrollText, label: "29 धर्म नियम" },
            { to: "/dham" as const, icon: MapPin, label: "प्रमुख धाम" },
            { to: "/aarti" as const, icon: Flame, label: "आरती व भजन" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="card-elevated card-interactive flex flex-col items-center justify-center gap-1.5 border border-line p-3 text-center text-xs font-semibold text-fg"
              >
                <Icon className="size-4.5 text-accent" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </main>
  );
}

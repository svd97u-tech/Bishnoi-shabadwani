import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDown,
  ArrowUp,
  Droplets,
  Flame,
  HeartHandshake,
  Leaf,
  Pencil,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import {
  DeveloperToolbar,
  moveArrayItem,
  parseConfigArray,
} from "@/components/developer-list-editor";
import { PageHeader } from "@/components/reader";
import { niyam, type Niyam } from "@/data/content";
import { useDeveloperPin } from "@/lib/admin";
import { commitOrStageChange } from "@/lib/pending-changes";
import { getSiteConfigCached, subscribeRemoteSync } from "@/lib/remote-sync";

export const Route = createFileRoute("/niyam")({
  head: () => ({ meta: [{ title: "29 नियम · बिश्नोई शब्दवाणी" }] }),
  component: NiyamPage,
});

const CONFIG_KEY = "niyam_items";

function groupIcon(group: string): ReactNode {
  if (group === "घर और शुद्धि") return <Droplets className="size-4" />;
  if (group === "उपासना") return <Flame className="size-4" />;
  if (group === "आचरण") return <HeartHandshake className="size-4" />;
  if (group === "जीव और धरती") return <Leaf className="size-4" />;
  return <ShieldCheck className="size-4" />;
}

function NiyamPage() {
  const { adminPin, approvePin } = useDeveloperPin();
  const [items, setItems] = useState<Niyam[]>([...niyam]);
  const [hasSaved, setHasSaved] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");

  const [selectedGroup, setSelectedGroup] = useState<string>("सभी");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let active = true;
    const load = () => {
      void getSiteConfigCached(CONFIG_KEY)
        .then((raw) => {
          if (!active) return;
          const parsed = parseConfigArray<Niyam>(raw);
          if (parsed) {
            setItems(parsed);
            setHasSaved(true);
          }
        })
        .catch(() => undefined);
    };
    load();
    const unsub = subscribeRemoteSync(load);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const persist = async (next: Niyam[]) => {
    const prev = items;
    setItems(next);
    if (!adminPin) return;
    setBusy(true);
    setSaveError("");
    try {
      const res = await commitOrStageChange(
        {
          kind: "site_config",
          configKey: CONFIG_KEY,
          payload: next,
          sectionLabel: "29 धर्म नियम",
          previous: prev,
          summary: "29 धर्म नियम सूची में बदलाव",
        },
        { adminPin, approvePin },
      );
      if (!res.staged) setHasSaved(true);
      else setSaveError(res.message);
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
          configKey: CONFIG_KEY,
          reset: true,
          summary: "29 नियम मूल सूची बहाल",
        },
        { adminPin, approvePin },
      );
      if (!res.staged) {
        setItems([...niyam]);
        setHasSaved(false);
        setEditingIndex(null);
        setEditMode(false);
      } else {
        setSaveError(res.message);
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "मूल सूची बहाल नहीं हो सकी।");
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = () => {
    const nextNum = items.reduce((m, r) => Math.max(m, r.n), 0) + 1;
    const next: Niyam[] = [
      ...items,
      {
        n: nextNum,
        group: items[items.length - 1]?.group || "आचरण",
        title: "नया नियम",
        detail: "नियम का संक्षिप्त विवरण लिखें।",
      },
    ];
    setSelectedGroup("सभी");
    setQuery("");
    setEditMode(true);
    setEditingIndex(next.length - 1);
    void persist(next);
  };

  const groups = Array.from(new Set(items.map((r) => r.group)));
  const activeGroup =
    selectedGroup === "सभी" || groups.includes(selectedGroup) ? selectedGroup : "सभी";
  const q = query.trim();
  const filtered = editMode
    ? items
    : items.filter((r) => {
        if (activeGroup !== "सभी" && r.group !== activeGroup) return false;
        if (!q) return true;
        return String(r.n) === q || r.title.includes(q) || r.detail.includes(q) || r.group.includes(q);
      });

  let last = "";

  return (
    <main className="fade-up pb-10">
      <PageHeader
        backTo="/"
        title="29 नियम"
        subtitle="बिश्नोई धर्म की पावन आचार संहिता"
      />

      <div className="px-3 pt-4 sm:px-4 md:px-0">
        <div
          className="relative overflow-hidden rounded-2xl p-4 text-white shadow-sm"
          style={{
            backgroundImage: "linear-gradient(135deg, #c9521b 0%, #7d2511 100%)",
          }}
        >
          <div className="flex items-center gap-2 text-xs font-medium text-white/85">
            <Sparkles className="size-3.5 text-[#f2c14e]" />
            <span>बीस + नौ = बिश्नोई</span>
          </div>
          <p className="mt-1.5 font-serif text-lg leading-relaxed text-white">
            “उनतीस धर्म की आखड़ी, हिरदै धरियो जोय। जाम्भेजी कृपा करी, नाम विश्नोई होय।”
          </p>
        </div>

        {!editMode ? (
          <>
            <label className="relative mt-4 block">
              <span className="sr-only">नियम खोजें</span>
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="नियम संख्या (1–29) या विषय खोजें..."
                className="w-full rounded-2xl bg-surface py-3 pr-10 pl-10 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none placeholder:text-muted focus:shadow-[0_0_0_2px_var(--color-accent)]"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="खोज साफ करें"
                  className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"
                >
                  <X className="size-4" />
                </button>
              ) : null}
            </label>

            <div className="mt-3.5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedGroup("सभी")}
                className={`min-h-9 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all active:scale-95 ${
                  activeGroup === "सभी"
                    ? "bg-accent text-accent-fg shadow-sm"
                    : "bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] hover:bg-surface-2"
                }`}
              >
                सभी ({items.length})
              </button>
              {groups.map((g) => {
                const on = activeGroup === g;
                const count = items.filter((r) => r.group === g).length;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setSelectedGroup(g)}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all active:scale-95 ${
                      on
                        ? "bg-accent text-accent-fg shadow-sm"
                        : "bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] hover:bg-surface-2"
                    }`}
                  >
                    {groupIcon(g)}
                    <span>
                      {g} ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        ) : null}

        {filtered.length === 0 ? (
          <div className="card-elevated mt-5 p-8 text-center">
            <p className="font-serif text-lg text-fg">कोई नियम नहीं मिला</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedGroup("सभी");
              }}
              className="mt-3 rounded-full bg-surface-2 px-4 py-2 text-xs font-medium text-accent"
            >
              सभी नियम दिखाएँ
            </button>
          </div>
        ) : (
          <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {filtered.map((rule, idx) => {
              const head = !editMode && rule.group !== last;
              last = rule.group;
              const isEditing = editMode && Boolean(adminPin) && editingIndex === idx;
              return (
                <li key={`${rule.n}-${idx}`} className={head ? "md:col-span-2" : ""}>
                  {head ? (
                    <div className="flex items-center gap-2 pt-3 pb-2 text-xs font-semibold tracking-wide text-accent">
                      {groupIcon(rule.group)}
                      <span>{rule.group}</span>
                    </div>
                  ) : null}
                  <div className="card-elevated relative overflow-hidden p-4 pl-5">
                    <div
                      aria-hidden="true"
                      className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-accent"
                    />
                    <div className="flex items-start gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/12 text-sm font-bold tabular-nums text-accent">
                        {rule.n}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className="text-xs font-medium text-gold">
                          नियम {rule.n} · {rule.group}
                        </span>
                        <h3 className="mt-0.5 font-serif text-xl leading-snug text-fg">
                          {rule.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-muted">{rule.detail}</p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line/50 pt-1.5">
                          {editMode && adminPin ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy || idx === 0}
                                onClick={() => void persist(moveArrayItem(items, idx, -1))}
                                className="grid size-8 place-items-center rounded-lg bg-surface-2 text-fg disabled:opacity-30"
                                aria-label="ऊपर ले जाएँ"
                              >
                                <ArrowUp className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={busy || idx === items.length - 1}
                                onClick={() => void persist(moveArrayItem(items, idx, 1))}
                                className="grid size-8 place-items-center rounded-lg bg-surface-2 text-fg disabled:opacity-30"
                                aria-label="नीचे ले जाएँ"
                              >
                                <ArrowDown className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingIndex(isEditing ? null : idx)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg bg-accent/15 px-2.5 text-xs font-medium text-accent"
                              >
                                <Pencil className="size-3.5" />
                                <span>{isEditing ? "बंद" : "एडिट"}</span>
                              </button>
                              {items.length > 1 ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setEditingIndex(null);
                                    void persist(items.filter((_, rIdx) => rIdx !== idx));
                                  }}
                                  className="grid size-8 place-items-center rounded-lg bg-bad/10 text-bad"
                                  aria-label="हटाएँ"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                        </div>

                        {isEditing ? (
                          <div className="mt-3 space-y-2 border-t border-line/60 pt-3">
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="number"
                                value={rule.n}
                                onChange={(e) => {
                                  const next = items.map((it, rIdx) =>
                                    rIdx === idx ? { ...it, n: Number(e.target.value) || it.n } : it,
                                  );
                                  setItems(next);
                                }}
                                placeholder="संख्या"
                                className="rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                              />
                              <input
                                value={rule.group}
                                onChange={(e) => {
                                  const next = items.map((it, rIdx) =>
                                    rIdx === idx ? { ...it, group: e.target.value } : it,
                                  );
                                  setItems(next);
                                }}
                                placeholder="श्रेणी"
                                className="rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                              />
                            </div>
                            <input
                              value={rule.title}
                              onChange={(e) => {
                                const next = items.map((it, rIdx) =>
                                  rIdx === idx ? { ...it, title: e.target.value } : it,
                                );
                                setItems(next);
                              }}
                              placeholder="शीर्षक"
                              className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                            />
                            <textarea
                              rows={3}
                              value={rule.detail}
                              onChange={(e) => {
                                const next = items.map((it, rIdx) =>
                                  rIdx === idx ? { ...it, detail: e.target.value } : it,
                                );
                                setItems(next);
                              }}
                              placeholder="विवरण"
                              className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                            />
                            <div className="flex justify-end">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setEditingIndex(null);
                                  void persist(items);
                                }}
                                className="rounded-full bg-accent px-4 py-1.5 text-xs font-medium text-accent-fg"
                              >
                                {busy ? "सहेज रहे हैं…" : "सहेजें"}
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <DeveloperToolbar
          label="29 नियम"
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
      </div>
    </main>
  );
}

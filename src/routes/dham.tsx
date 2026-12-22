import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, CalendarDays, MapPin, Pencil, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import {
  DeveloperToolbar,
  moveArrayItem,
  parseConfigArray,
} from "@/components/developer-list-editor";
import { PageHeader } from "@/components/reader";
import { dhams, type Dham } from "@/data/content";
import { useDeveloperPin } from "@/lib/admin";
import {
  dhamMelaTargets,
  findNextMelaOccurrence,
  formatIstDay,
  formatMelaCountdown,
} from "@/lib/panchang";
import { commitOrStageChange } from "@/lib/pending-changes";
import { getSiteConfigCached, subscribeRemoteSync } from "@/lib/remote-sync";
import { useHydrated } from "@/lib/store";

export const Route = createFileRoute("/dham")({
  head: () => ({ meta: [{ title: "दर्शनीय स्थल · अष्टधाम · बिश्नोई शब्दवाणी" }] }),
  component: DhamPage,
});

const CONFIG_KEY = "dham_items";

function DhamPage() {
  const { adminPin, approvePin } = useDeveloperPin();
  const hydrated = useHydrated();
  const [now] = useState<Date>(() => new Date());
  const [items, setItems] = useState<Dham[]>([...dhams]);
  const [hasSaved, setHasSaved] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    let active = true;
    const load = () => {
      void getSiteConfigCached(CONFIG_KEY)
        .then((raw) => {
          if (!active) return;
          const parsed = parseConfigArray<Dham>(raw);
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

  const persist = async (next: Dham[]) => {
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
          sectionLabel: "प्रमुख बिश्नोई धाम (अष्टधाम)",
          previous: prev,
          summary: "दर्शनीय स्थल (अष्टधाम) सूची में बदलाव",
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
          summary: "दर्शनीय स्थल मूल सूची बहाल",
        },
        { adminPin, approvePin },
      );
      if (!res.staged) {
        setItems([...dhams]);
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
    const next: Dham[] = [
      ...items,
      {
        name: "नया पावन धाम",
        place: "जिला / राज्य",
        mela: "प्रमुख मेला तिथि",
        note: "इस पावन स्थल का संक्षिप्त विवरण लिखें।",
        image: "/images/dhams/mukam.jpg",
      },
    ];
    setEditMode(true);
    setEditingIndex(next.length - 1);
    void persist(next);
  };

  return (
    <main className="fade-up pb-8">
      <PageHeader
        backTo="/"
        title="दर्शनीय स्थल · अष्टधाम"
        subtitle="पावन धाम, इतिहास और मेले की तिथियाँ"
      />
      <div className="px-3 pt-4 sm:px-4 md:px-0">
        <ol className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((d, i) => {
            const isEditing = editMode && Boolean(adminPin) && editingIndex === i;
            return (
              <li key={`${d.name}-${i}`} className="card-elevated relative overflow-hidden">
                <div className="relative min-h-52">
                  <img
                    src={d.image || "/images/dhams/mukam.jpg"}
                    alt={d.name}
                    loading="lazy"
                    className="absolute inset-0 size-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/68 to-black/35"
                  />
                  <div className="relative flex min-h-52 flex-col justify-between p-5 text-white">
                    <div className="flex items-center justify-between gap-2">
                      <span className="grid size-9 place-items-center rounded-xl bg-white/15 text-sm font-semibold tabular-nums text-white backdrop-blur-md">
                        {i + 1}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-3 py-1 text-xs text-white/90 backdrop-blur-md">
                        <MapPin className="size-3.5 shrink-0 text-[#f2c14e]" />
                        <span>{d.place}</span>
                      </span>
                    </div>

                    <div className="mt-6">
                      <h2 className="font-serif text-2xl leading-tight text-white">{d.name}</h2>
                      <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#e06d34]/25 px-3 py-1 text-xs font-medium text-[#ffd8a8] ring-1 ring-[#e06d34]/50 backdrop-blur-sm">
                        <CalendarDays className="size-3.5 shrink-0 text-[#f2c14e]" />
                        <span>{d.mela}</span>
                      </div>
                      {(() => {
                        if (!hydrated) return null;
                        const targets = dhamMelaTargets(d.name);
                        const nextMela = findNextMelaOccurrence(now, targets);
                        if (!nextMela) return null;
                        return (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-medium text-[#ffe3a3] ring-1 ring-gold/40 backdrop-blur-sm">
                              <span>आगामी: {formatIstDay(nextMela.date)}</span>
                            </span>
                            <span className="rounded-full bg-[#f2c15a] px-2 py-0.5 text-[10px] font-bold text-[#1e1209]">
                              {formatMelaCountdown(nextMela.daysLeft)}
                            </span>
                          </div>
                        );
                      })()}
                      <p className="mt-2 text-sm leading-relaxed text-white/90">{d.note}</p>
                    </div>
                  </div>
                </div>

                {editMode && adminPin ? (
                  <div className="border-t border-line bg-surface p-3">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy || i === 0}
                          onClick={() => void persist(moveArrayItem(items, i, -1))}
                          className="grid size-8 place-items-center rounded-lg bg-surface-2 text-fg disabled:opacity-30"
                          aria-label="ऊपर ले जाएँ"
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busy || i === items.length - 1}
                          onClick={() => void persist(moveArrayItem(items, i, 1))}
                          className="grid size-8 place-items-center rounded-lg bg-surface-2 text-fg disabled:opacity-30"
                          aria-label="नीचे ले जाएँ"
                        >
                          <ArrowDown className="size-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingIndex(isEditing ? null : i)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-accent/15 px-2.5 text-xs font-medium text-accent"
                        >
                          <Pencil className="size-3.5" />
                          <span>{isEditing ? "बंद करें" : "एडिट"}</span>
                        </button>
                        {items.length > 1 ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setEditingIndex(null);
                              void persist(items.filter((_, idx) => idx !== i));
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
                      <div className="mt-3 space-y-2 border-t border-line/60 pt-3">
                        <input
                          value={d.name}
                          onChange={(e) => {
                            const next = items.map((it, idx) =>
                              idx === i ? { ...it, name: e.target.value } : it,
                            );
                            setItems(next);
                          }}
                          placeholder="धाम का नाम"
                          className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                        />
                        <input
                          value={d.place}
                          onChange={(e) => {
                            const next = items.map((it, idx) =>
                              idx === i ? { ...it, place: e.target.value } : it,
                            );
                            setItems(next);
                          }}
                          placeholder="स्थान"
                          className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                        />
                        <input
                          value={d.mela}
                          onChange={(e) => {
                            const next = items.map((it, idx) =>
                              idx === i ? { ...it, mela: e.target.value } : it,
                            );
                            setItems(next);
                          }}
                          placeholder="मेला तिथि"
                          className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                        />
                        <input
                          value={d.image}
                          onChange={(e) => {
                            const next = items.map((it, idx) =>
                              idx === i ? { ...it, image: e.target.value } : it,
                            );
                            setItems(next);
                          }}
                          placeholder="फ़ोटो पाथ (/images/dhams/...)"
                          className="w-full rounded-xl bg-surface-2 px-3 py-2 text-xs text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                        />
                        <textarea
                          rows={3}
                          value={d.note}
                          onChange={(e) => {
                            const next = items.map((it, idx) =>
                              idx === i ? { ...it, note: e.target.value } : it,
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
                ) : null}
              </li>
            );
          })}
        </ol>

        <DeveloperToolbar
          label="दर्शनीय स्थल"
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

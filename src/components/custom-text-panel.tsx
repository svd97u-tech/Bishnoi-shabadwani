import { Pencil, Plus, ShieldCheck, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useDeveloperPin } from "@/lib/admin";
import {
  COLLECTION_LS_PREFIX,
  isOfflineBundleOrigin,
  readLocalJson,
  syncFromRemoteServer,
} from "@/lib/remote-sync";
import {
  addSharedText,
  deleteSharedText,
  listSharedTexts,
  updateSharedText,
  type SharedCategory,
  type SharedText,
} from "@/lib/shared-texts";
import { verseLines } from "@/lib/verse";

const LABELS: Record<SharedCategory, { singular: string; plural: string }> = {
  mantra: { singular: "मंत्र", plural: "अतिरिक्त मंत्र-संग्रह" },
  aarti: { singular: "आरती", plural: "अतिरिक्त आरती-संग्रह" },
  bhajan: { singular: "भजन", plural: "अतिरिक्त भजन-संग्रह" },
  sakhi: { singular: "साखी", plural: "अतिरिक्त साखियाँ" },
  kritiyan: { singular: "रचना", plural: "अतिरिक्त व्याख्या व कृतियाँ" },
};

export function CustomTextSection({ category }: { category: SharedCategory }) {
  const { adminPin, clearAdminPin } = useDeveloperPin();
  const [items, setItems] = useState<SharedText[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<number | null>(null);

  const [saveError, setSaveError] = useState("");
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editText, setEditText] = useState("");
  const [busy, setBusy] = useState(false);

  const label = LABELS[category];

  useEffect(() => {
    let active = true;
    if (isOfflineBundleOrigin()) {
      void syncFromRemoteServer().finally(() => {
        if (!active) return;
        const cached = readLocalJson<{ customRows?: SharedText[] }>(
          `${COLLECTION_LS_PREFIX}${category}`,
        );
        setItems(Array.isArray(cached?.customRows) ? cached.customRows : []);
        setLoading(false);
      });
      return () => {
        active = false;
      };
    }
    void listSharedTexts({ data: { category } })
      .then((rows) => {
        if (active) setItems(rows);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !text.trim() || !adminPin) return;
    setBusy(true);
    setSaveError("");
    try {
      const created = await addSharedText({
        data: { category, title, text, pin: adminPin },
      });
      setItems((prev) => [created, ...prev]);
      setTitle("");
      setText("");
      setAdding(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "जोड़ने में त्रुटि हुई।");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!adminPin) return;
    setBusy(true);
    setSaveError("");
    try {
      await deleteSharedText({ data: { id, pin: adminPin } });
      setItems((prev) => prev.filter((item) => item.id !== id));
      if (openId === id) setOpenId(null);
      if (editingId === id) setEditingId(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "हटाने में त्रुटि हुई।");
    } finally {
      setBusy(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent, id: number) => {
    e.preventDefault();
    if (!editTitle.trim() || !editText.trim() || !adminPin) return;
    setBusy(true);
    setSaveError("");
    try {
      const updated = await updateSharedText({
        data: { id, title: editTitle, text: editText, pin: adminPin },
      });
      setItems((prev) => prev.map((it) => (it.id === id ? updated : it)));
      setEditingId(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "अपडेट करने में त्रुटि हुई।");
    } finally {
      setBusy(false);
    }
  };

  const handleLock = () => {
    clearAdminPin();
    setAdding(false);
    setEditingId(null);
    setSaveError("");
  };

  return (
    <section className="mt-7">
      {items.length > 0 ? (
        <div>
          <h2 className="font-serif text-xl text-fg">{label.plural}</h2>
          <ul className="mt-3 space-y-2.5">
            {items.map((item) => {
              const expanded = openId === item.id;
              return (
                <li key={item.id} className="card-elevated overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenId(expanded ? null : item.id)}
                    className="flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-surface-2/50"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-serif text-lg text-fg">{item.title}</p>
                      {!expanded ? (
                        <p className="mt-0.5 line-clamp-1 text-xs text-muted">
                          {verseLines(item.text)[0]}
                        </p>
                      ) : null}
                    </div>
                    <span className="text-xs font-medium text-accent">
                      {expanded ? "बंद करें" : "पढ़ें"}
                    </span>
                  </button>
                  {expanded ? (
                    <div className="border-t border-line/70 px-4 pt-3 pb-4">
                      <div className="font-serif text-lg leading-relaxed text-fg">
                        {verseLines(item.text).map((line, i) => (
                          <p key={i} className="mb-2 last:mb-0">
                            {line}
                          </p>
                        ))}
                      </div>
                      {adminPin ? (
                        <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-line/50 pt-2">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                if (editingId === item.id) {
                                  setEditingId(null);
                                } else {
                                  setEditTitle(item.title);
                                  setEditText(item.text);
                                  setEditingId(item.id);
                                }
                              }}
                              className="inline-flex min-h-10 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/10 disabled:opacity-40"
                            >
                              <Pencil className="size-3.5" />
                              <span>{editingId === item.id ? "रद्द करें" : "एडिट"}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDelete(item.id)}
                              className="inline-flex min-h-10 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-bad hover:bg-bad/10 disabled:opacity-40"
                            >
                              <Trash2 className="size-3.5" />
                              <span>हटाएँ</span>
                            </button>
                          </div>
                        </div>
                      ) : null}
                      {adminPin && editingId === item.id ? (
                        <form
                          onSubmit={(e) => void handleUpdate(e, item.id)}
                          className="mt-3 space-y-2.5 border-t border-line/50 pt-3"
                        >
                          <input
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            required
                            placeholder="शीर्षक"
                            className="w-full rounded-xl bg-surface-2 px-3.5 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none focus:shadow-[0_0_0_2px_var(--color-accent)]"
                          />
                          <textarea
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            rows={5}
                            required
                            placeholder="पाठ"
                            className="w-full rounded-xl bg-surface-2 px-3.5 py-2 text-sm leading-relaxed text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none focus:shadow-[0_0_0_2px_var(--color-accent)]"
                          />
                          <div className="flex justify-end">
                            <button
                              type="submit"
                              disabled={busy}
                              className="rounded-full bg-accent px-4 py-1.5 text-xs font-medium text-accent-fg shadow-sm disabled:opacity-50"
                            >
                              {busy ? "सहेज रहे हैं…" : "सहेजें"}
                            </button>
                          </div>
                        </form>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : loading ? (
        <p className="text-xs text-muted">संग्रह जाँच रहे हैं…</p>
      ) : null}

      {adminPin ? (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface/60 px-4 py-3 shadow-[0_0_0_1px_var(--color-line)]">
            <div className="flex items-center gap-2 text-xs text-muted">
              <ShieldCheck className="size-4 text-good" />
              <span>एडमिन मोड सक्रिय (सभी उपयोगकर्ताओं को दिखेगा)</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAdding((v) => !v)}
                className="inline-flex min-h-9 items-center gap-1 rounded-full bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-fg shadow-sm transition-transform active:scale-95"
              >
                {adding ? <X className="size-3.5" /> : <Plus className="size-3.5" />}
                <span>{adding ? "बंद करें" : `+ ${label.singular} जोड़ें`}</span>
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

          {saveError ? <p className="mt-2 text-xs text-bad">{saveError}</p> : null}

          {adding ? (
            <form onSubmit={(e) => void handleAdd(e)} className="card-elevated mt-3 space-y-3 p-4">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={`${label.singular} का शीर्षक`}
            required
            className="w-full rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none placeholder:text-muted focus:shadow-[0_0_0_2px_var(--color-accent)]"
          />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
            required
            placeholder="यहाँ पूरा पाठ लिखें या पेस्ट करें…"
            className="w-full rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm leading-relaxed text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none placeholder:text-muted focus:shadow-[0_0_0_2px_var(--color-accent)]"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted">यह सभी उपयोगकर्ताओं को दिखाई देगा।</span>
            <button
              type="submit"
              disabled={busy}
              className="rounded-full bg-accent px-5 py-2 text-xs font-medium text-accent-fg shadow-sm transition-transform active:scale-95 disabled:opacity-50"
            >
              {busy ? "सहेज रहे हैं…" : "प्रकाशित करें"}
            </button>
          </div>
            </form>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

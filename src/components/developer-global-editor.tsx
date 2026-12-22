import { Pencil, Plus, RotateCcw, Search, Trash2, Wand2 } from "lucide-react";
import { useState } from "react";
import { useDeveloperPin } from "@/lib/admin";
import {
  GLOBAL_TEXT_OVERRIDES_KEY,
  useGlobalTextRules,
  useLiveTapEditMode,
  type GlobalTextRule,
} from "@/lib/global-editor";
import { commitOrStageChange } from "@/lib/pending-changes";

export function DeveloperGlobalEditor() {
  const { adminPin, approvePin } = useDeveloperPin();
  const { rules, setRules, loading } = useGlobalTextRules();
  const { enabled: liveTapOn, setEnabled: setLiveTapOn } = useLiveTapEditMode();

  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  if (!adminPin) return null;

  const persistRules = async (nextRules: GlobalTextRule[], summary: string) => {
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await commitOrStageChange(
        {
          kind: "site_config",
          configKey: GLOBAL_TEXT_OVERRIDES_KEY,
          payload: nextRules,
          sectionLabel: "A–Z यूनिवर्सल टेक्स्ट बदलाव",
          previous: rules,
          summary,
        },
        { adminPin, approvePin },
      );
      if (!res.staged) {
        setRules(nextRules);
      }
      setMsg(res.message);
      return !res.staged;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "बदलाव सहेजने में त्रुटि हुई।");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanFind = findText.trim();
    if (!cleanFind) return;
    const idx = rules.findIndex((r) => r.find === cleanFind);
    const nextRules: GlobalTextRule[] =
      idx >= 0
        ? rules.map((r, i) => (i === idx ? { ...r, replace: replaceText } : r))
        : [...rules, { id: `rule-${Date.now()}`, find: cleanFind, replace: replaceText }];
    const ok = await persistRules(
      nextRules,
      `A–Z बदलाव: "${cleanFind.slice(0, 32)}" → "${replaceText.slice(0, 32)}"`,
    );
    if (ok) {
      setFindText("");
      setReplaceText("");
    }
  };

  const handleDeleteRule = async (id: string) => {
    const target = rules.find((r) => r.id === id);
    const nextRules = rules.filter((r) => r.id !== id);
    await persistRules(nextRules, `A–Z नियम हटाया: "${target?.find.slice(0, 32) ?? id}"`);
  };

  const handleResetAll = async () => {
    await persistRules([], "सभी A–Z यूनिवर्सल टेक्स्ट बदलाव हटाए गए");
  };

  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? rules.filter(
        (r) => r.find.toLowerCase().includes(q) || r.replace.toLowerCase().includes(q),
      )
    : rules;

  return (
    <section
      data-global-editor-ui="true"
      className="space-y-3 rounded-xl border border-accent/35 bg-surface-2/55 p-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent/18 text-accent">
            <Wand2 className="size-4" />
          </span>
          <div>
            <h3 className="text-xs font-semibold text-fg sm:text-sm">
              A–Z यूनिवर्सल टेक्स्ट एडिटर
            </h3>
            <p className="text-[11px] text-muted">
              ऐप में कहीं भी कोई शब्द, शीर्षक, बटन या पंक्ति तुरंत बदलें
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setLiveTapOn(!liveTapOn)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all active:scale-95 ${
            liveTapOn
              ? "bg-good text-[#0a2214] shadow-xs"
              : "bg-surface text-fg ring-1 ring-line hover:bg-line"
          }`}
        >
          <Pencil className="size-3" />
          <span>{liveTapOn ? "लाइव टैप-एडिट: चालू ✓" : "लाइव टैप-एडिट चालू करें"}</span>
        </button>
      </div>

      {liveTapOn ? (
        <p className="rounded-lg bg-good/12 px-2.5 py-1.5 text-[11px] text-good ring-1 ring-good/25">
          अब ऐप के किसी भी पेज (होम, शब्दवाणी, मंत्र, जाप, सेटिंग, पंचांग) पर जाकर किसी भी टेक्स्ट पर टैप करें और तुरंत बदलें।
        </p>
      ) : null}

      <form onSubmit={(e) => void handleAddRule(e)} className="space-y-2">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            placeholder="पुराना शब्द / वाक्य लिखें…"
            required
            className="rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none focus:ring-2 focus:ring-accent"
          />
          <input
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="नया शब्द / वाक्य लिखें…"
            className="rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none focus:ring-2 focus:ring-accent"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-fg shadow-xs disabled:opacity-60"
          >
            <Plus className="size-3.5" />
            <span>{busy ? "सहेज रहे हैं…" : "नियम जोड़ें / लागू करें"}</span>
          </button>
          {rules.length > 0 ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleResetAll()}
              className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[11px] font-medium text-muted ring-1 ring-line hover:text-bad"
            >
              <RotateCcw className="size-3" />
              <span>सभी रीसेट करें</span>
            </button>
          ) : null}
        </div>
      </form>

      {msg ? <p className="text-xs font-medium text-good">{msg}</p> : null}
      {err ? <p className="text-xs font-medium text-bad">{err}</p> : null}

      {rules.length > 3 ? (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="सक्रिय नियम खोजें…"
            className="w-full rounded-lg bg-surface py-1.5 pr-3 pl-8 text-xs text-fg ring-1 ring-line outline-none"
          />
        </div>
      ) : null}

      {filtered.length > 0 ? (
        <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
          {filtered.map((rule) => (
            <li
              key={rule.id}
              className="flex items-start justify-between gap-2 rounded-lg bg-surface p-2 text-[11px] ring-1 ring-line/70"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="truncate text-bad line-through decoration-bad/70">{rule.find}</p>
                <p className="truncate font-semibold text-good">
                  → {rule.replace || "(हटाया गया)"}
                </p>
              </div>
              <button
                type="button"
                aria-label="नियम हटाएँ"
                disabled={busy}
                onClick={() => void handleDeleteRule(rule.id)}
                className="grid size-6 shrink-0 place-items-center rounded-md text-muted hover:bg-bad/12 hover:text-bad"
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : !loading ? (
        <p className="text-[11px] text-muted">
          अभी कोई सक्रिय A–Z टेक्स्ट बदलाव नहीं है।
        </p>
      ) : null}
    </section>
  );
}

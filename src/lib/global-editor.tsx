import { Pencil, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDeveloperPin } from "@/lib/admin";
import { commitOrStageChange } from "@/lib/pending-changes";
import { getSiteConfigCached, subscribeRemoteSync } from "@/lib/remote-sync";

export const GLOBAL_TEXT_OVERRIDES_KEY = "global_text_overrides";
const LIVE_EDIT_SESSION_KEY = "bishnoi-shabadwani-live-tap-edit-v1";
const LIVE_EDIT_EVENT = "shabadwani-live-tap-edit-change";

export type GlobalTextRule = {
  id: string;
  find: string;
  replace: string;
  note?: string;
};

export function normalizeGlobalTextRules(raw: string | null): GlobalTextRule[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: GlobalTextRule[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Partial<GlobalTextRule>;
      if (typeof obj.find !== "string" || !obj.find) continue;
      if (typeof obj.replace !== "string") continue;
      out.push({
        id: typeof obj.id === "string" && obj.id.trim() ? obj.id : `rule-${out.length + 1}`,
        find: obj.find,
        replace: obj.replace,
        note: typeof obj.note === "string" && obj.note.trim() ? obj.note.trim() : undefined,
      });
    }
    return out;
  } catch {
    return [];
  }
}

export function applyTextRulesToString(source: string, rules: GlobalTextRule[]): string {
  if (!source || rules.length === 0) return source;
  let next = source;
  for (const rule of rules) {
    if (!rule.find) continue;
    if (next.includes(rule.find)) {
      next = next.split(rule.find).join(rule.replace);
    }
  }
  return next;
}

export function readLiveTapEditEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(LIVE_EDIT_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

export function setLiveTapEditEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (enabled) sessionStorage.setItem(LIVE_EDIT_SESSION_KEY, "1");
    else sessionStorage.removeItem(LIVE_EDIT_SESSION_KEY);
  } catch {
    // ignore storage failures
  }
  window.dispatchEvent(new Event(LIVE_EDIT_EVENT));
}

export function useLiveTapEditMode(): {
  enabled: boolean;
  setEnabled: (next: boolean) => void;
} {
  const [enabled, setEnabledState] = useState(false);

  useEffect(() => {
    setEnabledState(readLiveTapEditEnabled());
    const onChange = () => setEnabledState(readLiveTapEditEnabled());
    window.addEventListener(LIVE_EDIT_EVENT, onChange);
    return () => window.removeEventListener(LIVE_EDIT_EVENT, onChange);
  }, []);

  const setEnabled = useCallback((next: boolean) => {
    setLiveTapEditEnabled(next);
    setEnabledState(next);
  }, []);

  return { enabled, setEnabled };
}

export function useGlobalTextRules(): {
  rules: GlobalTextRule[];
  setRules: (next: GlobalTextRule[]) => void;
  loading: boolean;
} {
  const [rules, setRules] = useState<GlobalTextRule[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = () => {
      void getSiteConfigCached(GLOBAL_TEXT_OVERRIDES_KEY)
        .then((raw) => {
          if (!active) return;
          setRules(normalizeGlobalTextRules(raw));
        })
        .catch(() => undefined)
        .finally(() => {
          if (active) setLoading(false);
        });
    };
    load();
    const unsub = subscribeRemoteSync(load);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  return { rules, setRules, loading };
}

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "TEXTAREA",
  "INPUT",
  "SELECT",
  "OPTION",
  "CODE",
  "PRE",
]);

function shouldSkipElement(el: Element | null): boolean {
  if (!el) return true;
  if (SKIP_TAGS.has(el.tagName)) return true;
  if (el.closest("[data-global-editor-ui='true']")) return true;
  if (el instanceof HTMLElement && el.isContentEditable) return true;
  return false;
}

// Store true original text per DOM Text node so edits/removals stay reversible
const originalTextMap = new WeakMap<Text, string>();
const lastAppliedMap = new WeakMap<Text, string>();

export function GlobalTextOverrideApplier({ routeKey }: { routeKey: string }) {
  const { rules } = useGlobalTextRules();
  const patchingRef = useRef(false);

  useEffect(() => {
    if (typeof document === "undefined") return;

    const patchAll = () => {
      if (patchingRef.current) return;
      patchingRef.current = true;
      try {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
          acceptNode(node) {
            const parent = node.parentElement;
            if (!parent || shouldSkipElement(parent)) return NodeFilter.FILTER_REJECT;
            const raw = node.nodeValue ?? "";
            if (!raw.trim()) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
          },
        });

        let cur = walker.nextNode();
        while (cur) {
          const textNode = cur as Text;
          const currentVal = textNode.nodeValue ?? "";
          let orig = originalTextMap.get(textNode);
          const prevApplied = lastAppliedMap.get(textNode);

          if (orig === undefined || (prevApplied !== undefined && currentVal !== prevApplied)) {
            orig = currentVal;
            originalTextMap.set(textNode, orig);
          }

          const desired = rules.length > 0 ? applyTextRulesToString(orig, rules) : orig;
          if (desired !== currentVal) {
            textNode.nodeValue = desired;
            lastAppliedMap.set(textNode, desired);
          } else {
            lastAppliedMap.set(textNode, currentVal);
          }
          cur = walker.nextNode();
        }
      } finally {
        patchingRef.current = false;
      }
    };

    patchAll();
    const tRoute = window.setTimeout(patchAll, 90);
    let debounceTimer: number | null = null;

    const observer = new MutationObserver(() => {
      if (patchingRef.current || rules.length === 0) return;
      if (debounceTimer !== null) return;
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        patchAll();
      }, 120);
    });

    if (rules.length > 0) {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    }

    return () => {
      window.clearTimeout(tRoute);
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      observer.disconnect();
    };
  }, [rules, routeKey]);

  return null;
}

export function GlobalLiveTapEditor() {
  const { adminPin, approvePin } = useDeveloperPin();
  const { enabled, setEnabled } = useLiveTapEditMode();
  const { rules, setRules } = useGlobalTextRules();

  const [selectedFind, setSelectedFind] = useState<string | null>(null);
  const [draftReplace, setDraftReplace] = useState("");
  const [draftFind, setDraftFind] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    if (!adminPin && enabled) {
      setEnabled(false);
    }
  }, [adminPin, enabled, setEnabled]);

  useEffect(() => {
    if (!adminPin || !enabled || typeof document === "undefined") return;

    const onClickCapture = (e: MouseEvent) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (shouldSkipElement(target)) return;

      // Find nearest meaningful text node directly inside target
      let pickedText = "";
      for (const child of Array.from(target.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE && (child.nodeValue ?? "").trim()) {
          const tn = child as Text;
          pickedText = (originalTextMap.get(tn) ?? tn.nodeValue ?? "").trim();
          break;
        }
      }
      if (!pickedText && target instanceof HTMLElement) {
        const raw = target.innerText?.trim() ?? "";
        if (raw && raw.length <= 420) {
          pickedText = raw;
        }
      }
      if (!pickedText) return;

      e.preventDefault();
      e.stopPropagation();

      const existing = rules.find((r) => r.find === pickedText);
      setSelectedFind(pickedText);
      setDraftFind(pickedText);
      setDraftReplace(existing ? existing.replace : pickedText);
      setFeedback("");
    };

    window.addEventListener("click", onClickCapture, true);
    return () => window.removeEventListener("click", onClickCapture, true);
  }, [adminPin, enabled, rules]);

  if (!adminPin || !enabled) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanFind = draftFind.trim();
    if (!cleanFind) return;
    setBusy(true);
    setFeedback("");
    try {
      const prev = [...rules];
      const existingIdx = rules.findIndex((r) => r.find === cleanFind);
      const nextRules: GlobalTextRule[] =
        existingIdx >= 0
          ? rules.map((r, i) => (i === existingIdx ? { ...r, replace: draftReplace } : r))
          : [
              ...rules,
              {
                id: `rule-${Date.now()}`,
                find: cleanFind,
                replace: draftReplace,
              },
            ];

      const res = await commitOrStageChange(
        {
          kind: "site_config",
          configKey: GLOBAL_TEXT_OVERRIDES_KEY,
          payload: nextRules,
          sectionLabel: "A–Z यूनिवर्सल टेक्स्ट बदलाव",
          previous: prev,
          summary: `"${cleanFind.slice(0, 36)}" → "${draftReplace.slice(0, 36)}"`,
        },
        { adminPin, approvePin },
      );

      if (!res.staged) {
        setRules(nextRules);
        setSelectedFind(null);
      } else {
        setFeedback(res.message);
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "सहेजने में त्रुटि हुई।");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-global-editor-ui="true">
      {/* Compact active pill while Live Tap Edit Mode is enabled */}
      <div className="fixed right-3 bottom-[calc(5.6rem+env(safe-area-inset-bottom))] z-40 flex items-center gap-1.5 rounded-full border border-gold/60 bg-[#2b1a10]/95 px-3 py-1.5 text-[11px] font-semibold text-[#ffe3a3] shadow-xl backdrop-blur-md">
        <Pencil className="size-3.5 text-gold" />
        <span>लाइव एडिट चालू · टैप कर बदलें</span>
        <button
          type="button"
          aria-label="लाइव एडिट बंद करें"
          onClick={() => {
            setSelectedFind(null);
            setEnabled(false);
          }}
          className="ml-1 grid size-5 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"
        >
          <X className="size-3" />
        </button>
      </div>

      {selectedFind !== null ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <form
            onSubmit={(e) => void handleSave(e)}
            className="card-elevated w-full max-w-md space-y-3 border border-gold/40 bg-surface p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-lg font-semibold text-fg">
                टेक्स्ट संपादित करें (A–Z लाइव)
              </h3>
              <button
                type="button"
                aria-label="बंद करें"
                onClick={() => setSelectedFind(null)}
                className="grid size-8 place-items-center rounded-full bg-surface-2 text-muted hover:text-fg"
              >
                <X className="size-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs text-muted">मूल टेक्स्ट (जिसे बदलना है)</label>
              <textarea
                rows={2}
                value={draftFind}
                onChange={(e) => setDraftFind(e.target.value)}
                required
                className="w-full rounded-xl bg-surface-2 px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-muted">नया टेक्स्ट</label>
              <textarea
                rows={3}
                value={draftReplace}
                onChange={(e) => setDraftReplace(e.target.value)}
                placeholder="यहाँ नया शब्द या वाक्य लिखें…"
                className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg ring-1 ring-line outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            {feedback ? <p className="text-xs font-medium text-good">{feedback}</p> : null}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedFind(null)}
                className="rounded-xl bg-surface-2 px-3.5 py-2 text-xs font-medium text-muted hover:text-fg"
              >
                रद्द करें
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-fg disabled:opacity-60"
              >
                {busy ? "सहेज रहे हैं…" : "बदलाव सहेजें"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

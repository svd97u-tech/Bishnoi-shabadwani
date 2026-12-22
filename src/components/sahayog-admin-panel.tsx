import { Link } from "@tanstack/react-router";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  KeyRound,
  Lock,
  Pencil,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  DEFAULT_APP_BRANDING,
  type AppBrandingConfig,
} from "@/lib/app-overrides";
import type { PendingChange } from "@/lib/pending-changes";
import type { SettingsInfo, SupportTierConfig } from "@/lib/settings-info";

const PENDING_CATEGORY_LABELS: Record<string, string> = {
  mantra: "मंत्र",
  aarti: "आरती",
  bhajan: "भजन",
  sakhi: "साखियाँ",
  kritiyan: "व्याख्या एवं कृतियाँ",
  niyam: "29 नियम",
  dham: "दर्शनीय स्थल",
  jivani: "जीवनी / इतिहास",
};

const SITE_CONFIG_LABELS: Record<string, string> = {
  home_layout: "होम पेज लेआउट व टाइल्स",
  jaap_config: "जाप व ध्यान सेटिंग्स",
  about_sahayog_info: "सहयोग व डेवलपर परिचय",
  app_branding: "स्प्लैश व अस्वीकरण",
  niyam_items: "29 धर्म नियम",
  dham_items: "प्रमुख बिश्नोई धाम",
  jivani_items: "गुरु जम्भेश्वर जीवनी",
  history_items: "बिश्नोई समाज इतिहास",
  shabad_saar_overrides: "शब्दवाणी सार / अर्थ",
};

type FieldDiff = {
  field: string;
  before?: string;
  after?: string;
  mode: "replaced" | "added" | "removed";
};

function stringifyVal(v: unknown): string {
  if (v === undefined || v === null) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "boolean") return v ? "हाँ" : "नहीं";
  if (typeof v === "number") return String(v);
  try {
    return JSON.stringify(v, null, 2);
  } catch {
    return String(v);
  }
}

function renderWordDiffSegments(
  beforeText: string,
  afterText: string,
  side: "before" | "after",
): ReactNode {
  const a = beforeText.split(/(\s+)/);
  const b = afterText.split(/(\s+)/);

  if (a.length * b.length > 90000) {
    let prefix = 0;
    const minLen = Math.min(a.length, b.length);
    while (prefix < minLen && a[prefix] === b[prefix]) prefix += 1;
    let suffix = 0;
    while (
      suffix < minLen - prefix &&
      a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
    ) {
      suffix += 1;
    }
    const target = side === "before" ? a : b;
    const changedEnd = target.length - suffix;
    return target.map((tok, i) => {
      const changed = i >= prefix && i < changedEnd && tok.trim().length > 0;
      if (!changed) return <span key={i}>{tok}</span>;
      return side === "before" ? (
        <mark
          key={i}
          className="rounded bg-bad/25 px-1 font-medium text-bad line-through decoration-bad/80"
        >
          {tok}
        </mark>
      ) : (
        <mark
          key={i}
          className="rounded bg-good/25 px-1 font-bold text-good ring-1 ring-good/35"
        >
          {tok}
        </mark>
      );
    });
  }

  const m = a.length;
  const n = b.length;
  const dp: Uint16Array[] = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      dp[i]![j] =
        a[i] === b[j]
          ? (dp[i + 1]![j + 1] ?? 0) + 1
          : Math.max(dp[i + 1]![j] ?? 0, dp[i]![j + 1] ?? 0);
    }
  }

  const parts: { text: string; kind: "same" | "del" | "add" }[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      parts.push({ text: a[i]!, kind: "same" });
      i += 1;
      j += 1;
    } else if ((dp[i + 1]![j] ?? 0) >= (dp[i]![j + 1] ?? 0)) {
      parts.push({ text: a[i]!, kind: "del" });
      i += 1;
    } else {
      parts.push({ text: b[j]!, kind: "add" });
      j += 1;
    }
  }
  while (i < m) {
    parts.push({ text: a[i]!, kind: "del" });
    i += 1;
  }
  while (j < n) {
    parts.push({ text: b[j]!, kind: "add" });
    j += 1;
  }

  return parts.map((p, idx) => {
    if (p.kind === "same") return <span key={idx}>{p.text}</span>;
    if (side === "before" && p.kind === "del") {
      if (!p.text.trim()) return <span key={idx}>{p.text}</span>;
      return (
        <mark
          key={idx}
          className="rounded bg-bad/25 px-1 font-medium text-bad line-through decoration-bad/80"
        >
          {p.text}
        </mark>
      );
    }
    if (side === "after" && p.kind === "add") {
      if (!p.text.trim()) return <span key={idx}>{p.text}</span>;
      return (
        <mark
          key={idx}
          className="rounded bg-good/25 px-1 font-bold text-good ring-1 ring-good/35"
        >
          {p.text}
        </mark>
      );
    }
    return null;
  });
}

function summarizeRecordDiff(
  prevObj: Record<string, unknown> | undefined,
  fields: Array<{ key: string; label: string; nextVal: unknown }>,
): FieldDiff[] {
  const diffs: FieldDiff[] = [];
  for (const f of fields) {
    const after = stringifyVal(f.nextVal);
    const before = prevObj ? stringifyVal(prevObj[f.key]) : "";
    if (prevObj) {
      if (before !== after) {
        diffs.push({
          field: f.label,
          before: before || "(खाली)",
          after: after || "(खाली)",
          mode: before && after ? "replaced" : after ? "added" : "removed",
        });
      }
    } else if (after) {
      diffs.push({ field: f.label, after, mode: "added" });
    }
  }
  return diffs;
}

function summarizeSiteConfigDiff(configKey: string, prev: unknown, next: unknown): FieldDiff[] {
  if (Array.isArray(next) && Array.isArray(prev)) {
    const diffs: FieldDiff[] = [];
    const maxLen = Math.max(prev.length, next.length);
    for (let i = 0; i < maxLen; i += 1) {
      const bStr = i < prev.length ? stringifyVal(prev[i]) : "";
      const aStr = i < next.length ? stringifyVal(next[i]) : "";
      if (bStr !== aStr) {
        diffs.push({
          field: `क्रम #${i + 1}`,
          before: bStr || undefined,
          after: aStr || undefined,
          mode: bStr && aStr ? "replaced" : aStr ? "added" : "removed",
        });
      }
    }
    return diffs;
  }
  if (
    next &&
    typeof next === "object" &&
    !Array.isArray(next) &&
    prev &&
    typeof prev === "object" &&
    !Array.isArray(prev)
  ) {
    const pObj = prev as Record<string, unknown>;
    const nObj = next as Record<string, unknown>;
    const keys = Array.from(new Set([...Object.keys(pObj), ...Object.keys(nObj)]));
    const diffs: FieldDiff[] = [];
    for (const k of keys) {
      const bStr = stringifyVal(pObj[k]);
      const aStr = stringifyVal(nObj[k]);
      if (bStr !== aStr) {
        diffs.push({
          field: k,
          before: bStr || undefined,
          after: aStr || undefined,
          mode: bStr && aStr ? "replaced" : aStr ? "added" : "removed",
        });
      }
    }
    if (diffs.length > 0) return diffs;
  }
  const after = stringifyVal(next);
  const before = stringifyVal(prev);
  if (!after && !before) return [];
  return [
    {
      field: SITE_CONFIG_LABELS[configKey] ?? configKey,
      before: before || undefined,
      after: after || undefined,
      mode: before && after ? "replaced" : after ? "added" : "removed",
    },
  ];
}

function describePendingItem(item: PendingChange): {
  actionTag: string;
  actionTone: string;
  sectionName: string;
  changeNote: string;
  diffs: FieldDiff[];
} {
  const prevObj =
    item.previous && typeof item.previous === "object" && !Array.isArray(item.previous)
      ? (item.previous as Record<string, unknown>)
      : undefined;

  if (item.kind === "shabad") {
    const sectionName = item.sectionLabel || `शब्दवाणी · शब्द ${item.id}`;
    if (item.reset) {
      return {
        actionTag: "↩️ संपादन हटाकर मूल पाठ बहाल",
        actionTone: "bg-gold/18 text-gold",
        sectionName,
        changeNote: "पहले किया गया बदलाव हटाकर मूल शब्दवाणी पाठ वापस रखा जाएगा।",
        diffs: prevObj
          ? summarizeRecordDiff(prevObj, [
              { key: "opening", label: "प्रारंभिक पंक्ति", nextVal: item.opening },
              { key: "text", label: "शब्द पाठ", nextVal: item.text },
            ])
          : [{ field: "बहाल पाठ", after: item.text, mode: "replaced" }],
      };
    }
    return {
      actionTag: prevObj ? "🔄 पुराना पाठ बदलकर नया अपडेट" : "✏️ शब्दवाणी संपादन",
      actionTone: "bg-accent/15 text-accent",
      sectionName,
      changeNote: prevObj
        ? "शब्दवाणी के पाठ/पंक्ति में नीचे दिखाया गया बदलाव किया गया है:"
        : "प्रस्तावित संपादित शब्दवाणी पाठ:",
      diffs: summarizeRecordDiff(prevObj, [
        { key: "opening", label: "प्रारंभिक पंक्ति", nextVal: item.opening },
        { key: "text", label: "शब्द पाठ", nextVal: item.text },
      ]),
    };
  }

  if (item.kind === "piece") {
    const secTitle = PENDING_CATEGORY_LABELS[item.section] ?? item.section;
    const sectionName = item.sectionLabel || `${secTitle} · ID ${item.id}`;
    if (item.reset) {
      return {
        actionTag: "↩️ मूल पाठ बहाल",
        actionTone: "bg-gold/18 text-gold",
        sectionName,
        changeNote: "पहले किया संपादन हटाकर मूल पाठ वापस बहाल किया जाएगा।",
        diffs: [{ field: "बहाल शीर्षक", after: item.title, mode: "replaced" }],
      };
    }
    if (item.hidden) {
      return {
        actionTag: "🗑️ अनुभाग से हटाने/छिपाने का प्रस्ताव",
        actionTone: "bg-bad/15 text-bad",
        sectionName,
        changeNote: `"${item.title}" को इस सूची से हटाया/छिपाया जाएगा।`,
        diffs: [{ field: "हटाया जाने वाला पाठ", before: `${item.title}\n\n${item.text}`, mode: "removed" }],
      };
    }
    return {
      actionTag: prevObj ? "🔄 पुराने के स्थान पर नया संपादन" : "✏️ पाठ संपादन",
      actionTone: "bg-accent/15 text-accent",
      sectionName,
      changeNote: prevObj
        ? `"${item.sectionLabel || item.title}" के इन हिस्सों को बदला गया है:`
        : `"${item.title}" हेतु नया प्रस्तावित विवरण:`,
      diffs: summarizeRecordDiff(prevObj, [
        { key: "title", label: "शीर्षक", nextVal: item.title },
        { key: "category", label: "श्रेणी", nextVal: item.category },
        { key: "note", label: "टिप्पणी / संदर्भ", nextVal: item.note },
        { key: "text", label: "पूरा पाठ", nextVal: item.text },
      ]),
    };
  }

  if (item.kind === "shared_add") {
    const catName = PENDING_CATEGORY_LABELS[item.category] ?? item.category;
    return {
      actionTag: "➕ नया सुझाव / प्रविष्टि जोड़ी गई",
      actionTone: "bg-good/15 text-good",
      sectionName: item.sectionLabel || `${catName} अनुभाग`,
      changeNote: `${catName} सूची में नई सामग्री जोड़ी जा रही है:`,
      diffs: summarizeRecordDiff(undefined, [
        { key: "title", label: "शीर्षक", nextVal: item.title },
        { key: "subCategory", label: "उप-श्रेणी", nextVal: item.subCategory ?? "" },
        { key: "note", label: "टिप्पणी", nextVal: item.note ?? "" },
        { key: "text", label: "पाठ", nextVal: item.text },
      ]),
    };
  }

  if (item.kind === "shared_update") {
    const catName = PENDING_CATEGORY_LABELS[item.category] ?? item.category;
    return {
      actionTag: "🔄 पुराने की जगह नया अपडेट",
      actionTone: "bg-gold/18 text-gold",
      sectionName: item.sectionLabel || `${catName} · रिकॉर्ड #${item.id}`,
      changeNote: "मौजूदा प्रविष्टि में किए गए सटीक बदलाव:",
      diffs: summarizeRecordDiff(prevObj, [
        { key: "title", label: "शीर्षक", nextVal: item.title },
        { key: "subCategory", label: "उप-श्रेणी", nextVal: item.subCategory ?? "" },
        { key: "note", label: "टिप्पणी", nextVal: item.note ?? "" },
        { key: "text", label: "पाठ", nextVal: item.text },
      ]),
    };
  }

  if (item.kind === "shared_delete") {
    const catName = PENDING_CATEGORY_LABELS[item.category] ?? item.category;
    return {
      actionTag: "🗑️ सामग्री हटाने का प्रस्ताव",
      actionTone: "bg-bad/15 text-bad",
      sectionName: item.sectionLabel || `${catName} · रिकॉर्ड #${item.id}`,
      changeNote: `${catName} से यह रिकॉर्ड हटाया जाएगा:`,
      diffs: prevObj
        ? [
            {
              field: "हटाई जा रही प्रविष्टि",
              before: `${stringifyVal(prevObj.title)}\n\n${stringifyVal(prevObj.text)}`,
              mode: "removed",
            },
          ]
        : [{ field: "हटाई जा रही ID", before: `${catName} #${item.id}`, mode: "removed" }],
    };
  }

  const label =
    item.sectionLabel ||
    SITE_CONFIG_LABELS[item.configKey] ||
    (item.configKey.startsWith("order_")
      ? `${PENDING_CATEGORY_LABELS[item.configKey.slice(6)] ?? item.configKey.slice(6)} क्रम`
      : item.configKey);

  if (item.reset) {
    return {
      actionTag: "↩️ डिफ़ॉल्ट रूप बहाल",
      actionTone: "bg-gold/18 text-gold",
      sectionName: label,
      changeNote: "इस सेक्शन के कस्टम बदलाव हटाकर मूल सेटिंग बहाल की जाएगी।",
      diffs: [{ field: "बहाल अनुभाग", after: label, mode: "replaced" }],
    };
  }

  const diffs = summarizeSiteConfigDiff(item.configKey, item.previous, item.payload);
  return {
    actionTag: item.previous !== undefined ? "🔄 पुराना बदलकर नया अपडेट" : "⚙️ अनुभाग सेटिंग बदलाव",
    actionTone: "bg-accent/15 text-accent",
    sectionName: label,
    changeNote:
      diffs.length > 0
        ? `"${label}" में बदले गए सटीक हिस्से:`
        : `"${label}" हेतु नया कॉन्फ़िग प्रस्ताव:`,
    diffs,
  };
}

export type SahayogAdminPanelProps = {
  adminPin: string;
  savedApprovePin: string;
  liveApprovalEnabled: boolean;
  hasSaved: boolean;
  info: SettingsInfo;
  setInfo: (next: SettingsInfo) => void;
  supportTiers: SupportTierConfig[];
  brandingDraft: AppBrandingConfig;
  setBrandingDraft: (next: AppBrandingConfig) => void;
  pending: PendingChange[];
  pendingLoading: boolean;
  pendingLoadError: string;
  busy: boolean;
  saveMsg: string;
  saveError: string;
  approveMsg: string;
  approveError: string;
  onUnlock: (pin: string) => Promise<string | null>;
  onLockAdmin: () => void;
  onToggleLiveApproval: () => void;
  onClearApprovePin: () => void;
  onRefreshPending: () => Promise<void>;
  onRemovePending: (uid: string) => Promise<void>;
  onApproveSingle: (item: PendingChange) => Promise<void>;
  onApproveAll: (pinInput: string) => Promise<void>;
  onChangeApprovePin: (currentPin: string, nextPin: string) => Promise<boolean>;
  onSaveInfo: (e: React.FormEvent, summary: string) => Promise<boolean>;
  onResetInfo: () => Promise<boolean>;
  onSaveBranding: (e: React.FormEvent) => Promise<boolean>;
  onResetBranding: () => Promise<boolean>;
};

export function SahayogAdminPanel({
  adminPin,
  savedApprovePin,
  liveApprovalEnabled,
  hasSaved,
  info,
  setInfo,
  supportTiers,
  brandingDraft,
  setBrandingDraft,
  pending,
  pendingLoading,
  pendingLoadError,
  busy,
  saveMsg,
  saveError,
  approveMsg,
  approveError,
  onUnlock,
  onLockAdmin,
  onToggleLiveApproval,
  onClearApprovePin,
  onRefreshPending,
  onRemovePending,
  onApproveSingle,
  onApproveAll,
  onChangeApprovePin,
  onSaveInfo,
  onResetInfo,
  onSaveBranding,
  onResetBranding,
}: SahayogAdminPanelProps) {
  const [authOpen, setAuthOpen] = useState(false);
  const [unifiedPin, setUnifiedPin] = useState("");
  const [unifiedPinError, setUnifiedPinError] = useState("");
  const [editPanel, setEditPanel] = useState<"none" | "sahayog" | "profile" | "branding">("none");
  const [expandedUids, setExpandedUids] = useState<Record<string, boolean>>({});
  const [approveInput, setApproveInput] = useState("");
  const [changingApprovePin, setChangingApprovePin] = useState(false);
  const [curApproveInput, setCurApproveInput] = useState("");
  const [nextApproveInput, setNextApproveInput] = useState("");

  const handleSubmitUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = unifiedPin.trim();
    if (!clean) return;
    setUnifiedPinError("");
    const err = await onUnlock(clean);
    if (err) {
      setUnifiedPinError(err);
      return;
    }
    setUnifiedPin("");
    setAuthOpen(false);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  return (
    <section
      aria-label="डेवलपर व अप्रूवल प्रबंधन"
      className="card-elevated overflow-hidden border border-line"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-surface-2/70 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <span
            className={`grid size-9 place-items-center rounded-xl ${
              adminPin || savedApprovePin
                ? "bg-good/18 text-good ring-1 ring-good/30"
                : "bg-surface text-muted ring-1 ring-line"
            }`}
          >
            {adminPin || savedApprovePin ? (
              <ShieldCheck className="size-4.5" />
            ) : (
              <Lock className="size-4" />
            )}
          </span>
          <div>
            <h2 className="font-serif text-base font-semibold leading-tight text-fg">
              डेवलपर व प्रबंधन पैनल
            </h2>
            <p className="text-[11px] text-muted">
              {adminPin && liveApprovalEnabled
                ? "संपादन व लाइव अप्रूवल दोनों सक्रिय"
                : adminPin
                  ? "संपादन मोड सक्रिय"
                  : liveApprovalEnabled
                    ? "लाइव अप्रूवल सक्रिय"
                    : savedApprovePin
                      ? "अप्रूवल कतार अनलॉक"
                      : "एक ही पिन से एडिट या अप्रूवल खोलें"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedApprovePin ? (
            <button
              type="button"
              role="switch"
              aria-checked={liveApprovalEnabled}
              onClick={onToggleLiveApproval}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-all active:scale-95 ${
                liveApprovalEnabled
                  ? "bg-good/18 text-good ring-1 ring-good/40"
                  : "bg-surface text-muted ring-1 ring-line hover:text-fg"
              }`}
            >
              <span
                aria-hidden="true"
                className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                  liveApprovalEnabled ? "bg-good" : "bg-line"
                }`}
              >
                <span
                  className={`size-3 rounded-full bg-white shadow-xs transition-transform ${
                    liveApprovalEnabled ? "translate-x-3.5" : "translate-x-0.5"
                  }`}
                />
              </span>
              <span>लाइव: {liveApprovalEnabled ? "चालू" : "बंद"}</span>
            </button>
          ) : null}

          {!adminPin || !savedApprovePin ? (
            <button
              type="button"
              onClick={() => {
                setAuthOpen((v) => !v);
                setUnifiedPinError("");
              }}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-accent px-3.5 py-1 text-xs font-semibold text-accent-fg shadow-xs"
            >
              <KeyRound className="size-3.5" />
              <span>{adminPin || savedApprovePin ? "पिन जोड़ें" : "अनलॉक करें"}</span>
            </button>
          ) : null}

          {adminPin ? (
            <button
              type="button"
              onClick={() => {
                onLockAdmin();
                setEditPanel("none");
                setAuthOpen(false);
                setChangingApprovePin(false);
              }}
              className="min-h-8 rounded-full bg-surface px-3 py-1 text-[11px] font-medium text-muted ring-1 ring-line hover:text-fg"
            >
              लॉक करें
            </button>
          ) : null}
        </div>
      </div>

      {authOpen && (!adminPin || !savedApprovePin) ? (
        <form
          onSubmit={(e) => void handleSubmitUnlock(e)}
          className="border-t border-line bg-surface p-4"
        >
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="password"
              value={unifiedPin}
              onChange={(e) => setUnifiedPin(e.target.value)}
              placeholder="डेवलपर या अप्रूवल पिन दर्ज करें…"
              required
              className="min-w-0 flex-1 rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm text-fg ring-1 ring-line outline-none focus:ring-2 focus:ring-accent"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-accent px-5 py-2.5 text-xs font-semibold text-accent-fg shadow-xs disabled:opacity-60"
            >
              {busy ? "जांच रहे हैं…" : "प्रवेश करें"}
            </button>
          </div>
          {unifiedPinError ? <p className="mt-2 text-xs text-bad">{unifiedPinError}</p> : null}
        </form>
      ) : null}

      {adminPin || savedApprovePin ? (
        <div className="space-y-4 border-t border-line p-4">
          {adminPin ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "sahayog" as const, icon: Pencil, label: "सहयोग व UPI" },
                  { id: "profile" as const, icon: Code2, label: "डेवलपर परिचय" },
                  { id: "branding" as const, icon: Sparkles, label: "स्प्लैश व अस्वीकरण" },
                ].map((tabItem) => {
                  const Icon = tabItem.icon;
                  const on = editPanel === tabItem.id;
                  return (
                    <button
                      key={tabItem.id}
                      type="button"
                      onClick={() => setEditPanel((v) => (v === tabItem.id ? "none" : tabItem.id))}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                        on
                          ? "bg-accent text-accent-fg shadow-xs"
                          : "bg-surface-2 text-fg ring-1 ring-line hover:bg-line"
                      }`}
                    >
                      <Icon className="size-3.5" />
                      <span>{tabItem.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-muted">
                  किसी अनुभाग को खोलकर सीधे वहाँ संपादन करें:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { to: "/" as const, label: "होम व टाइल्स" },
                    { to: "/shabad" as const, label: "शब्दवाणी व सार" },
                    { to: "/jaap" as const, label: "जाप व ध्यान" },
                    { to: "/mantra" as const, label: "मंत्र" },
                    { to: "/aarti" as const, label: "आरती" },
                    { to: "/bhajan" as const, label: "भजन व साखियाँ" },
                    { to: "/kritiyan" as const, label: "व्याख्या व कृतियाँ" },
                    { to: "/niyam" as const, label: "29 नियम" },
                    { to: "/dham" as const, label: "दर्शनीय स्थल" },
                    { to: "/jivani" as const, label: "जीवनी व इतिहास" },
                  ].map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      className="rounded-lg bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-fg ring-1 ring-line transition-colors hover:text-accent"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {saveMsg ? <p className="text-xs font-medium text-good">{saveMsg}</p> : null}
          {saveError ? <p className="text-xs font-medium text-bad">{saveError}</p> : null}

          {adminPin && editPanel === "sahayog" ? (
            <form
              onSubmit={(e) => {
                void onSaveInfo(e, "सहयोग व सेवा विवरण अपडेट").then((ok) => {
                  if (ok) setEditPanel("none");
                });
              }}
              className="space-y-3 rounded-2xl border border-line bg-surface-2/50 p-4"
            >
              <h3 className="font-serif text-base font-semibold text-fg">सहयोग व UPI विवरण</h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  value={info.sahayogHeading}
                  onChange={(e) => setInfo({ ...info, sahayogHeading: e.target.value })}
                  placeholder="मुख्य शीर्षक"
                  required
                  className="rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
                />
                <input
                  value={info.upiName}
                  onChange={(e) => setInfo({ ...info, upiName: e.target.value })}
                  placeholder="UPI नाम"
                  className="rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
                />
                <input
                  value={info.upiId}
                  onChange={(e) => setInfo({ ...info, upiId: e.target.value })}
                  placeholder="UPI ID (नाम@okicici)"
                  className="rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
                />
                <input
                  value={info.developerEmail}
                  onChange={(e) => setInfo({ ...info, developerEmail: e.target.value })}
                  placeholder="संपर्क ईमेल"
                  className="rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
                />
              </div>
              <textarea
                rows={2}
                value={info.sahayogMessage}
                onChange={(e) => setInfo({ ...info, sahayogMessage: e.target.value })}
                placeholder="बैनर संदेश"
                required
                className="w-full rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
              />
              <textarea
                rows={2}
                value={info.communityNote}
                onChange={(e) => setInfo({ ...info, communityNote: e.target.value })}
                placeholder="सुझाव टिप्पणी"
                className="w-full rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
              />

              <div className="space-y-2 rounded-xl border border-gold/30 bg-surface p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-fg">सहयोग राशि विकल्प</span>
                  <button
                    type="button"
                    onClick={() =>
                      setInfo({
                        ...info,
                        supportTiers: [
                          ...supportTiers,
                          {
                            id: `tier-${Date.now()}`,
                            amount: 251,
                            title: "विशेष सेवा सहयोग",
                            subtitle: "गुरु वाणी सेवा कार्य में सहयोग।",
                            popular: false,
                          },
                        ],
                      })
                    }
                    className="rounded-full bg-accent/18 px-2.5 py-0.5 text-[11px] font-semibold text-accent"
                  >
                    + विकल्प जोड़ें
                  </button>
                </div>
                {supportTiers.map((tier, idx) => (
                  <div key={tier.id} className="space-y-2 rounded-xl bg-surface-2/70 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-gold">#{idx + 1}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const next = supportTiers.map((t, j) => ({
                              ...t,
                              popular: j === idx ? !t.popular : false,
                            }));
                            setInfo({ ...info, supportTiers: next });
                          }}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            tier.popular
                              ? "bg-accent text-accent-fg"
                              : "bg-surface text-muted ring-1 ring-line"
                          }`}
                        >
                          {tier.popular ? "★ प्रचलित" : "प्रचलित"}
                        </button>
                        {supportTiers.length > 1 ? (
                          <button
                            type="button"
                            aria-label="विकल्प हटाएँ"
                            onClick={() => {
                              setInfo({
                                ...info,
                                supportTiers: supportTiers.filter((_, j) => j !== idx),
                              });
                            }}
                            className="rounded-full bg-bad/15 p-1 text-bad"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        type="number"
                        min={1}
                        required
                        value={tier.amount}
                        onChange={(e) => {
                          const rawNum = Number(e.target.value);
                          setInfo({
                            ...info,
                            supportTiers: supportTiers.map((t, j) =>
                              j === idx ? { ...t, amount: Number.isFinite(rawNum) ? rawNum : 0 } : t,
                            ),
                          });
                        }}
                        className="rounded-lg bg-surface px-2.5 py-1.5 text-xs text-fg ring-1 ring-line outline-none"
                      />
                      <input
                        value={tier.title}
                        required
                        onChange={(e) => {
                          setInfo({
                            ...info,
                            supportTiers: supportTiers.map((t, j) =>
                              j === idx ? { ...t, title: e.target.value } : t,
                            ),
                          });
                        }}
                        className="rounded-lg bg-surface px-2.5 py-1.5 text-xs text-fg ring-1 ring-line outline-none"
                      />
                      <input
                        value={tier.subtitle}
                        onChange={(e) => {
                          setInfo({
                            ...info,
                            supportTiers: supportTiers.map((t, j) =>
                              j === idx ? { ...t, subtitle: e.target.value } : t,
                            ),
                          });
                        }}
                        className="rounded-lg bg-surface px-2.5 py-1.5 text-xs text-fg ring-1 ring-line outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {hasSaved ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      void onResetInfo().then((ok) => {
                        if (ok) setEditPanel("none");
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-surface px-3 py-1.5 text-xs text-muted ring-1 ring-line hover:text-fg"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>मूल पर लौटें</span>
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-full bg-accent px-5 py-1.5 text-xs font-semibold text-accent-fg"
                >
                  {busy ? "सहेज रहे हैं…" : "सहेजें"}
                </button>
              </div>
            </form>
          ) : null}

          {adminPin && editPanel === "profile" ? (
            <form
              onSubmit={(e) => {
                void onSaveInfo(e, "डेवलपर परिचय व ऐप विवरण अपडेट").then((ok) => {
                  if (ok) setEditPanel("none");
                });
              }}
              className="space-y-3 rounded-2xl border border-line bg-surface-2/50 p-4"
            >
              <h3 className="font-serif text-base font-semibold text-fg">डेवलपर परिचय एडिट</h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  value={info.developerName}
                  onChange={(e) => setInfo({ ...info, developerName: e.target.value })}
                  placeholder="डेवलपर का नाम"
                  required
                  className="rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
                />
                <input
                  value={info.developerRole}
                  onChange={(e) => setInfo({ ...info, developerRole: e.target.value })}
                  placeholder="भूमिका"
                  required
                  className="rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
                />
                <input
                  value={info.developerPlace}
                  onChange={(e) => setInfo({ ...info, developerPlace: e.target.value })}
                  placeholder="स्थान"
                  className="rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
                />
                <input
                  value={info.developerWebsite}
                  onChange={(e) => setInfo({ ...info, developerWebsite: e.target.value })}
                  placeholder="वेबसाइट लिंक"
                  className="rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
                />
              </div>
              <textarea
                rows={3}
                value={info.developerBio}
                onChange={(e) => setInfo({ ...info, developerBio: e.target.value })}
                placeholder="डेवलपर संदेश / परिचय"
                required
                className="w-full rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-full bg-accent px-5 py-1.5 text-xs font-semibold text-accent-fg"
                >
                  {busy ? "सहेज रहे हैं…" : "सहेजें"}
                </button>
              </div>
            </form>
          ) : null}

          {adminPin && editPanel === "branding" ? (
            <form
              onSubmit={(e) => {
                void onSaveBranding(e).then((ok) => {
                  if (ok) setEditPanel("none");
                });
              }}
              className="space-y-3 rounded-2xl border border-line bg-surface-2/50 p-4"
            >
              <h3 className="font-serif text-base font-semibold text-fg">
                स्प्लैश स्क्रीन व अस्वीकरण
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  value={brandingDraft.splashTitle}
                  onChange={(e) =>
                    setBrandingDraft({ ...brandingDraft, splashTitle: e.target.value })
                  }
                  placeholder={DEFAULT_APP_BRANDING.splashTitle}
                  required
                  className="rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
                />
                <input
                  value={brandingDraft.splashMantra}
                  onChange={(e) =>
                    setBrandingDraft({ ...brandingDraft, splashMantra: e.target.value })
                  }
                  placeholder={DEFAULT_APP_BRANDING.splashMantra}
                  className="rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
                />
              </div>
              <input
                value={brandingDraft.disclaimerTitle}
                onChange={(e) =>
                  setBrandingDraft({ ...brandingDraft, disclaimerTitle: e.target.value })
                }
                placeholder={DEFAULT_APP_BRANDING.disclaimerTitle}
                required
                className="w-full rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
              />
              <textarea
                rows={3}
                value={brandingDraft.disclaimerBody}
                onChange={(e) =>
                  setBrandingDraft({ ...brandingDraft, disclaimerBody: e.target.value })
                }
                placeholder="अस्वीकरण विवरण"
                required
                className="w-full rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    void onResetBranding().then((ok) => {
                      if (ok) setEditPanel("none");
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-surface px-3 py-1.5 text-xs text-muted ring-1 ring-line hover:text-fg"
                >
                  <RotateCcw className="size-3.5" />
                  <span>मूल पर लौटें</span>
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-full bg-accent px-5 py-1.5 text-xs font-semibold text-accent-fg"
                >
                  {busy ? "सहेज रहे हैं…" : "सहेजें"}
                </button>
              </div>
            </form>
          ) : null}

          <div className="space-y-2.5 rounded-2xl border border-gold/30 bg-surface-2/60 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <KeyRound className="size-4 text-gold" />
                <h3 className="text-xs font-semibold text-fg sm:text-sm">
                  अप्रूवल कतार ({pending.length})
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={pendingLoading || busy}
                  onClick={() => void onRefreshPending()}
                  className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-[11px] text-muted ring-1 ring-line hover:text-fg"
                >
                  <RefreshCw className={`size-3 ${pendingLoading ? "animate-spin" : ""}`} />
                  <span>रिफ़्रेश</span>
                </button>
                {savedApprovePin ? (
                  <button
                    type="button"
                    onClick={onClearApprovePin}
                    className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] text-muted ring-1 ring-line hover:text-bad"
                  >
                    पिन हटाएँ
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setChangingApprovePin((v) => !v)}
                  className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] text-accent ring-1 ring-line"
                >
                  {changingApprovePin ? "बंद करें" : "पिन बदलें"}
                </button>
              </div>
            </div>

            {pendingLoadError ? <p className="text-xs text-bad">{pendingLoadError}</p> : null}

            {pending.length > 0 ? (
              <ul className="space-y-2">
                {pending.map((item) => {
                  const infoDetail = describePendingItem(item);
                  const isExpanded = Boolean(expandedUids[item.uid]);
                  return (
                    <li
                      key={item.uid}
                      className="rounded-xl bg-surface p-3 text-xs shadow-xs ring-1 ring-line"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${infoDetail.actionTone}`}
                            >
                              {infoDetail.actionTag}
                            </span>
                            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-fg ring-1 ring-line">
                              📍 {infoDetail.sectionName}
                            </span>
                          </div>
                          <p className="font-semibold leading-snug text-fg">{item.summary}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {savedApprovePin ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void onApproveSingle(item)}
                              className="inline-flex items-center gap-1 rounded-full bg-good/18 px-2.5 py-1 text-[10px] font-semibold text-good"
                            >
                              <Check className="size-3" />
                              <span>अप्रूव</span>
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedUids((prev) => ({
                                ...prev,
                                [item.uid]: !prev[item.uid],
                              }))
                            }
                            className="grid size-7 place-items-center rounded-full text-muted hover:bg-surface-2"
                          >
                            {isExpanded ? (
                              <ChevronUp className="size-3.5" />
                            ) : (
                              <ChevronDown className="size-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void onRemovePending(item.uid)}
                            className="grid size-7 place-items-center rounded-full text-muted hover:bg-bad/15 hover:text-bad"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>

                      {isExpanded ? (
                        <div className="mt-2.5 space-y-2 rounded-lg bg-surface-2 p-2.5 text-[11px] ring-1 ring-line">
                          <p className="font-medium text-muted">{infoDetail.changeNote}</p>
                          {infoDetail.diffs.length > 0 ? (
                            <div className="space-y-2">
                              {infoDetail.diffs.map((d, idx) => (
                                <div
                                  key={`${d.field}-${idx}`}
                                  className={`space-y-1.5 rounded-lg bg-surface p-2.5 ring-1 ${
                                    d.mode === "added"
                                      ? "border-l-4 border-l-good ring-good/35"
                                      : d.mode === "removed"
                                        ? "border-l-4 border-l-bad ring-bad/35"
                                        : "border-l-4 border-l-gold ring-gold/35"
                                  }`}
                                >
                                  <span className="font-semibold text-gold">{d.field}</span>
                                  {d.before ? (
                                    <div className="rounded-md bg-surface-2/70 px-2.5 py-1.5 ring-1 ring-bad/25">
                                      <span className="mb-0.5 block text-[9px] font-bold text-bad">
                                        ❌ पहले:
                                      </span>
                                      <pre className="max-h-32 overflow-y-auto whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-fg/90">
                                        {d.after
                                          ? renderWordDiffSegments(d.before, d.after, "before")
                                          : d.before}
                                      </pre>
                                    </div>
                                  ) : null}
                                  {d.after ? (
                                    <div className="rounded-md bg-surface-2/70 px-2.5 py-1.5 ring-1 ring-good/35">
                                      <span className="mb-0.5 block text-[9px] font-bold text-good">
                                        ✅ अब:
                                      </span>
                                      <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-fg">
                                        {d.before
                                          ? renderWordDiffSegments(d.before, d.after, "after")
                                          : d.after}
                                      </pre>
                                    </div>
                                  ) : null}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-muted">कोई अतिरिक्त फ़ील्ड बदलाव नहीं मिला।</p>
                          )}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-[11px] text-muted">
                {pendingLoading ? "कतार जांच रहे हैं…" : "अभी कोई प्रतीक्षारत बदलाव नहीं है।"}
              </p>
            )}

            {!savedApprovePin || pending.length > 0 ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void onApproveAll(approveInput).then(() => setApproveInput(""));
                }}
                className="flex flex-wrap gap-2"
              >
                {!savedApprovePin ? (
                  <input
                    type="password"
                    value={approveInput}
                    onChange={(e) => setApproveInput(e.target.value)}
                    placeholder="अप्रूवल पिन दर्ज करें"
                    required
                    className="min-w-44 flex-1 rounded-xl bg-surface px-3 py-1.5 text-xs text-fg ring-1 ring-line outline-none"
                  />
                ) : null}
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-fg disabled:opacity-60"
                >
                  <CheckCircle2 className="size-3.5" />
                  <span>
                    {busy
                      ? "प्रक्रिया जारी…"
                      : pending.length > 0
                        ? `सभी अप्रूव करें (${pending.length})`
                        : "लाइव अप्रूवल चालू करें"}
                  </span>
                </button>
              </form>
            ) : null}

            {changingApprovePin ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void onChangeApprovePin(curApproveInput, nextApproveInput).then((ok) => {
                    if (ok) {
                      setCurApproveInput("");
                      setNextApproveInput("");
                      setChangingApprovePin(false);
                    }
                  });
                }}
                className="grid grid-cols-1 gap-2 border-t border-line pt-2 sm:grid-cols-3"
              >
                <input
                  type="password"
                  value={curApproveInput}
                  onChange={(e) => setCurApproveInput(e.target.value)}
                  placeholder="वर्तमान पिन"
                  required
                  className="rounded-lg bg-surface px-2.5 py-1.5 text-xs text-fg ring-1 ring-line outline-none"
                />
                <input
                  type="password"
                  value={nextApproveInput}
                  onChange={(e) => setNextApproveInput(e.target.value)}
                  placeholder="नया पिन (4+ अक्षर)"
                  required
                  className="rounded-lg bg-surface px-2.5 py-1.5 text-xs text-fg ring-1 ring-line outline-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-gold/20 px-3 py-1.5 text-xs font-semibold text-gold"
                >
                  पिन बदलें
                </button>
              </form>
            ) : null}

            {approveMsg ? <p className="text-xs font-medium text-good">{approveMsg}</p> : null}
            {approveError ? <p className="text-xs font-medium text-bad">{approveError}</p> : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}

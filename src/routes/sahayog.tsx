import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Code2,
  Coffee,
  Copy,
  Flower2,
  Heart,
  KeyRound,
  Leaf,
  Lock,
  Mail,
  Pencil,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { invalidateCollectionCache } from "@/components/collection-views";
import { DeveloperMailComposer } from "@/components/developer-contact";
import { useDeveloperPin } from "@/lib/admin";
import {
  APP_BRANDING_KEY,
  DEFAULT_APP_BRANDING,
  useAppBranding,
  type AppBrandingConfig,
} from "@/lib/app-overrides";
import {
  approvePendingChangesRemote,
  changeApprovePinRemote,
  commitOrStageChange,
  usePendingChanges,
  verifyApprovePinRemote,
  verifyDeveloperPinRemote,
  type PendingChange,
} from "@/lib/pending-changes";
import {
  getSiteConfigCached,
  readLocalJson,
  SETTINGS_LS_KEY,
  subscribeRemoteSync,
} from "@/lib/remote-sync";
import {
  DEFAULT_SETTINGS_INFO,
  DEFAULT_SUPPORT_TIERS,
  formatInrAmount,
  normalizeSettingsInfo,
  SETTINGS_INFO_KEY,
  type SettingsInfo,
} from "@/lib/settings-info";
import { invalidateShabadOverridesCache } from "@/lib/shabad-cache";
import { shareAppContent } from "@/lib/share-app";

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

export const Route = createFileRoute("/sahayog")({
  head: () => ({ meta: [{ title: "सहयोग, सेवा व डेवलपर · बिश्नोई शब्दवाणी" }] }),
  component: SahayogPage,
});

function SahayogPage() {
  const router = useRouter();
  const {
    adminPin,
    setAdminPin,
    clearAdminPin,
    approvePin,
    savedApprovePin,
    liveApprovalEnabled,
    setLiveApproval,
    setApprovePin,
    clearApprovePin,
  } = useDeveloperPin();
  const {
    pending,
    loading: pendingLoading,
    error: pendingLoadError,
    refresh: refreshPending,
    remove: removePending,
  } = usePendingChanges({ adminPin, approvePin: approvePin || savedApprovePin });
  const { branding, setBranding } = useAppBranding();

  const [info, setInfo] = useState<SettingsInfo>(DEFAULT_SETTINGS_INFO);
  const [hasSaved, setHasSaved] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [shareMsg, setShareMsg] = useState("");
  const [showMailComposer, setShowMailComposer] = useState(false);
  const [expandedUids, setExpandedUids] = useState<Record<string, boolean>>({});

  const [editPanel, setEditPanel] = useState<"none" | "sahayog" | "profile" | "branding">("none");
  const [brandingDraft, setBrandingDraft] = useState<AppBrandingConfig>(branding);

  const [authBox, setAuthBox] = useState<"none" | "dev" | "approve">("none");
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");

  const [approveInput, setApproveInput] = useState("");
  const [approveMsg, setApproveMsg] = useState("");
  const [approveError, setApproveError] = useState("");
  const [changingApprovePin, setChangingApprovePin] = useState(false);
  const [curApproveInput, setCurApproveInput] = useState("");
  const [nextApproveInput, setNextApproveInput] = useState("");

  const [saveMsg, setSaveMsg] = useState("");
  const [saveError, setSaveError] = useState("");
  const [upiNotice, setUpiNotice] = useState("");
  const [upiPickerAmt, setUpiPickerAmt] = useState<number | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const applyCached = () => {
      const cached = readLocalJson<string>(SETTINGS_LS_KEY);
      if (cached) {
        setInfo(normalizeSettingsInfo(cached));
        setHasSaved(true);
      }
    };
    applyCached();
    let active = true;
    const load = () => {
      void getSiteConfigCached(SETTINGS_INFO_KEY)
        .then((raw) => {
          if (!active || !raw) return;
          setInfo(normalizeSettingsInfo(raw));
          setHasSaved(true);
        })
        .catch(() => undefined);
    };
    load();
    const unsub = subscribeRemoteSync(() => {
      applyCached();
      load();
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    setBrandingDraft(branding);
  }, [branding]);

  const refreshLiveCaches = () => {
    invalidateShabadOverridesCache();
    invalidateCollectionCache();
    void router.invalidate();
  };

  const handleCopyUpi = () => {
    if (!info.upiId.trim()) return;
    setUpiNotice("");
    void navigator.clipboard
      ?.writeText(info.upiId.trim())
      .then(() => {
        setCopiedUpi(true);
        window.setTimeout(() => setCopiedUpi(false), 1800);
      })
      .catch(() => undefined);
  };

  const handleSelectUpiAmount = (amount?: number) => {
    const cleanUpi = info.upiId.trim();
    setUpiNotice("");
    if (!cleanUpi) {
      setUpiNotice(
        "सीधे UPI से सहयोग प्राप्त करने के लिए नीचे 'डेवलपर लॉगिन' → 'सहयोग एडिट' से अपनी UPI ID जोड़ें।",
      );
      return;
    }
    if (!cleanUpi.includes("@")) {
      handleCopyUpi();
      setUpiNotice(
        "सीधे UPI ऐप खोलने हेतु डेवलपर पैनल से मान्य @upi आईडी (जैसे नाम@okicici) सहेजें — अभी आईडी कॉपी की गई है।",
      );
      return;
    }
    setUpiPickerAmt(amount ?? null);
  };

  const launchSpecificUpiApp = (
    appId: "phonepe" | "gpay" | "paytm" | "bhim" | "any",
  ) => {
    const cleanUpi = info.upiId.trim();
    if (!cleanUpi || !cleanUpi.includes("@")) return;
    const params = new URLSearchParams({
      pa: cleanUpi,
      pn: info.upiName.trim() || "बिश्नोई शब्दवाणी सेवा",
      tn: "बिश्नोई शब्दवाणी सेवा सहयोग",
      cu: "INR",
    });
    if (upiPickerAmt && upiPickerAmt > 0) {
      params.set("am", String(upiPickerAmt));
    }
    const query = params.toString();
    const standardUpiUrl = `upi://pay?${query}`;
    const pkgMap: Record<typeof appId, string> = {
      phonepe: "com.phonepe.app",
      gpay: "com.google.android.apps.nbu.paisa.user",
      paytm: "net.one97.paytm",
      bhim: "in.org.npci.upiapp",
      any: "",
    };
    const bridge = (
      window as unknown as {
        ShabadwaniNative?: {
          openUpiApp?: (upiUrl: string, targetPackage: string) => boolean;
          openExternalUri?: (url: string) => boolean;
        };
      }
    ).ShabadwaniNative;
    if (bridge?.openUpiApp?.(standardUpiUrl, pkgMap[appId])) {
      setUpiPickerAmt(undefined);
      return;
    }
    if (appId === "any" && bridge?.openExternalUri?.(standardUpiUrl)) {
      setUpiPickerAmt(undefined);
      return;
    }

    const deepLinkMap: Record<typeof appId, string> = {
      phonepe: `phonepe://pay?${query}`,
      gpay: `tez://upi/pay?${query}`,
      paytm: `paytmmp://pay?${query}`,
      bhim: `bhim://upi/pay?${query}`,
      any: standardUpiUrl,
    };
    setUpiPickerAmt(undefined);
    window.location.href = deepLinkMap[appId];
  };

  const handleShareApp = async () => {
    setShareMsg("");
    const result = await shareAppContent();
    if (result === "native" || result === "web") {
      setShareMsg("शेयर मेन्यू खोला गया ✓");
    } else if (result === "copied") {
      setShareMsg("ऐप का लिंक कॉपी हो गया ✓");
    }
  };

  const handleDeveloperUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError("");
    setSaveError("");
    setSaveMsg("");
    setBusy(true);
    try {
      const ok = await verifyDeveloperPinRemote(pinInput.trim());
      if (!ok) {
        setPinError("गलत डेवलपर पिन।");
        return;
      }
      setAdminPin(pinInput.trim());
      setPinInput("");
      setAuthBox("none");
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    } catch {
      setPinError("सत्यापन नहीं हो सका। इंटरनेट जांचें।");
    } finally {
      setBusy(false);
    }
  };

  const handleStandaloneApproveUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setApproveError("");
    setApproveMsg("");
    setBusy(true);
    try {
      const clean = approveInput.trim();
      const ok = await verifyApprovePinRemote(clean);
      if (!ok) {
        setApproveError("गलत अप्रूवल पासवर्ड।");
        return;
      }
      setApprovePin(clean);
      setApproveInput("");
      setAuthBox("none");
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      setApproveMsg("सीधा लाइव अप्रूवल चालू — अब यह हमेशा सक्रिय रहेगा ✓");
    } catch {
      setApproveError("सत्यापन नहीं हो सका। इंटरनेट जांचें।");
    } finally {
      setBusy(false);
    }
  };

  const handleApproveAll = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setApproveError("");
    setApproveMsg("");
    setBusy(true);
    try {
      let activeApprove = approvePin || savedApprovePin;
      if (!activeApprove) {
        const clean = approveInput.trim();
        const ok = await verifyApprovePinRemote(clean);
        if (!ok) {
          setApproveError("गलत अप्रूवल पासवर्ड।");
          return;
        }
        activeApprove = clean;
        setApprovePin(clean);
        setApproveInput("");
      }

      if (pending.length > 0) {
        const count = await approvePendingChangesRemote(activeApprove);
        refreshLiveCaches();
        setApproveMsg(`${count} केंद्रीकृत बदलाव अप्रूव होकर लाइव प्रकाशित हो गए ✓`);
      } else {
        setApproveMsg("अप्रूवल मोड चालू है — अब नए बदलाव सीधे लाइव प्रकाशित होंगे ✓");
      }
    } catch (err) {
      setApproveError(
        err instanceof Error ? err.message : "अप्रूवल या लाइव प्रकाशन पूरा नहीं हो सका।",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleApproveSingle = async (item: PendingChange) => {
    const activeApprove = approvePin || savedApprovePin;
    if (!activeApprove) return;
    setApproveError("");
    setApproveMsg("");
    setBusy(true);
    try {
      await approvePendingChangesRemote(activeApprove, item.uid);
      refreshLiveCaches();
      setApproveMsg(`"${item.summary}" लाइव प्रकाशित हो गया ✓`);
    } catch (err) {
      setApproveError(err instanceof Error ? err.message : "प्रकाशन में त्रुटि आई।");
    } finally {
      setBusy(false);
    }
  };

  const handleChangeApprovePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setApproveError("");
    setApproveMsg("");
    if (nextApproveInput.trim().length < 4) {
      setApproveError("नया अप्रूवल पासवर्ड कम से कम 4 अक्षरों या अंकों का रखें।");
      return;
    }
    setBusy(true);
    try {
      await changeApprovePinRemote(curApproveInput, nextApproveInput);
      setApprovePin(nextApproveInput.trim());
      setCurApproveInput("");
      setNextApproveInput("");
      setChangingApprovePin(false);
      setApproveMsg("नया अप्रूवल पासवर्ड सुरक्षित रूप से बदल दिया गया ✓");
    } catch (err) {
      setApproveError(err instanceof Error ? err.message : "अप्रूवल पासवर्ड बदला नहीं जा सका।");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveInfo = async (e: React.FormEvent, summary: string) => {
    e.preventDefault();
    if (!adminPin) return;
    setBusy(true);
    setSaveError("");
    setSaveMsg("");
    try {
      const res = await commitOrStageChange(
        {
          kind: "site_config",
          configKey: SETTINGS_INFO_KEY,
          payload: info,
          summary,
        },
        { adminPin, approvePin },
      );
      setEditPanel("none");
      if (!res.staged) {
        setHasSaved(true);
        refreshLiveCaches();
      }
      setSaveMsg(res.message);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "सहेजने में त्रुटि हुई।");
    } finally {
      setBusy(false);
    }
  };

  const handleResetInfo = async () => {
    if (!adminPin) return;
    setBusy(true);
    setSaveError("");
    setSaveMsg("");
    try {
      const res = await commitOrStageChange(
        {
          kind: "site_config",
          configKey: SETTINGS_INFO_KEY,
          reset: true,
          summary: "सहयोग व डेवलपर विवरण मूल रूप बहाल",
        },
        { adminPin, approvePin },
      );
      setEditPanel("none");
      if (!res.staged) {
        setInfo(DEFAULT_SETTINGS_INFO);
        setHasSaved(false);
        refreshLiveCaches();
      }
      setSaveMsg(res.message);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "मूल विवरण बहाल नहीं हो सका।");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPin) return;
    setBusy(true);
    setSaveError("");
    setSaveMsg("");
    try {
      const clean: AppBrandingConfig = {
        splashTitle: brandingDraft.splashTitle.trim() || DEFAULT_APP_BRANDING.splashTitle,
        splashMantra: brandingDraft.splashMantra.trim(),
        disclaimerTitle:
          brandingDraft.disclaimerTitle.trim() || DEFAULT_APP_BRANDING.disclaimerTitle,
        disclaimerBody: brandingDraft.disclaimerBody.trim() || DEFAULT_APP_BRANDING.disclaimerBody,
      };
      const res = await commitOrStageChange(
        {
          kind: "site_config",
          configKey: APP_BRANDING_KEY,
          payload: clean,
          summary: "स्प्लैश शीर्षक व अस्वीकरण अपडेट",
        },
        { adminPin, approvePin },
      );
      setEditPanel("none");
      if (!res.staged) {
        setBranding(clean);
        refreshLiveCaches();
      }
      setSaveMsg(res.message);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "बदलाव सहेजे नहीं जा सके।");
    } finally {
      setBusy(false);
    }
  };

  const handleResetBranding = async () => {
    if (!adminPin) return;
    setBusy(true);
    setSaveError("");
    setSaveMsg("");
    try {
      const res = await commitOrStageChange(
        {
          kind: "site_config",
          configKey: APP_BRANDING_KEY,
          reset: true,
          summary: "स्प्लैश व अस्वीकरण मूल रूप बहाल",
        },
        { adminPin, approvePin },
      );
      setEditPanel("none");
      if (!res.staged) {
        setBranding(DEFAULT_APP_BRANDING);
        setBrandingDraft(DEFAULT_APP_BRANDING);
        refreshLiveCaches();
      }
      setSaveMsg(res.message);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "मूल विवरण बहाल नहीं हो सका।");
    } finally {
      setBusy(false);
    }
  };

  const tiersSource =
    info.supportTiers && info.supportTiers.length > 0
      ? info.supportTiers
      : DEFAULT_SUPPORT_TIERS;
  const tierIcons = [Coffee, Leaf, Flower2] as const;
  const supportTiers = tiersSource.map((tier, idx) => ({
    ...tier,
    amountLabel: formatInrAmount(tier.amount),
    icon: tierIcons[idx % tierIcons.length] ?? Leaf,
    iconTone: idx === 2 ? "text-gold" : "text-accent",
  }));

  return (
    <main className="fade-up mx-auto w-full max-w-xl pb-28">
      {/* Slim Devotional Sahayog Hero */}
      <header className="relative mx-3 mt-2 overflow-hidden rounded-[1.65rem] border border-gold/35 bg-gradient-to-br from-[#8c3714] via-[#65240b] to-[#391406] text-[#fff6ea] shadow-[0_16px_34px_-16px_rgba(76,25,8,0.52)] sm:mx-4 sm:mt-3">
        <img
          src="/images/nivan-pranam-bg.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 size-full object-cover object-top opacity-20 mix-blend-luminosity"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#6e270d]/72 via-[#4e1b08]/85 to-[#2e1005]/95"
        />

        <div className="relative px-4 pt-3.5 pb-4.5 sm:px-5 sm:pt-4 sm:pb-5">
          <div className="flex items-center justify-between gap-2">
            <Link
              to="/settings"
              aria-label="सेटिंग्स पर वापस जाएँ"
              className="grid size-8 place-items-center rounded-full border border-gold/35 bg-black/30 text-[#ffd984] backdrop-blur-md transition-transform hover:bg-black/45 active:scale-95"
            >
              <X className="size-4" />
            </Link>
            <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[11px] font-medium text-[#ffd984] ring-1 ring-white/15">
              ॥ सेवा · समर्पण ॥
            </span>
          </div>

          <h1 className="mt-3 font-serif text-2xl font-bold tracking-tight text-white sm:text-[1.75rem]">
            {info.sahayogHeading}
          </h1>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-[#f3e1ce]">
            {info.sahayogMessage}
          </p>
        </div>
      </header>

      <div className="space-y-4 px-3.5 pt-3.5 sm:px-4">
        {/* 4 Separate Compact Pillar Cards (cleanly spaced, non-overlapping) */}
        <section aria-label="सेवा सिद्धांत" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            { icon: Heart, title: "सदैव निःशुल्क", subtitle: "संपूर्ण वाणी निःशुल्क रहेगी।", tone: "text-accent bg-accent/12" },
            { icon: Leaf, title: "विज्ञापन-मुक्त", subtitle: "शांतिपूर्ण, ध्यान-केंद्रित अनुभव।", tone: "text-good bg-good/12" },
            { icon: Lock, title: "कोई बाध्यता नहीं", subtitle: "कोई सदस्यता या छिपा शुल्क नहीं।", tone: "text-gold bg-gold/15" },
            { icon: Users, title: "साधकों हेतु", subtitle: "लाभ नहीं, सेवा भाव से निर्मित।", tone: "text-accent bg-accent/12" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex flex-col items-center rounded-2xl border border-line/75 bg-surface/85 px-2.5 py-3 text-center shadow-xs"
              >
                <span className={`grid size-9 place-items-center rounded-full ${item.tone}`}>
                  <Icon className="size-4" />
                </span>
                <p className="mt-2 text-xs font-semibold text-fg">{item.title}</p>
                <p className="mt-0.5 text-[10px] leading-snug text-muted">{item.subtitle}</p>
              </div>
            );
          })}
        </section>

        {/* Clean Section Heading without repeating the intro copy */}
        <div className="pt-0.5 text-center">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-fg sm:text-sm">
            <Leaf className="size-3.5 -scale-x-100 text-accent" aria-hidden="true" />
            <span>चुनें कि आप कैसे सहयोग करना चाहते हैं</span>
            <Leaf className="size-3.5 text-accent" aria-hidden="true" />
          </p>
        </div>

        {/* Stacked Support Tier Cards */}
        <section aria-label="सहयोग विकल्प" className="space-y-3">
          {supportTiers.map((tier) => {
            const Icon = tier.icon;
            const selected = upiPickerAmt === tier.amount;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => handleSelectUpiAmount(tier.amount)}
                className={`card-elevated group relative flex w-full items-center justify-between gap-3 rounded-2xl p-4 text-left transition-all active:scale-[0.985] ${
                  tier.popular || selected
                    ? "border border-accent/65 bg-surface shadow-[0_0_0_1px_rgba(236,118,54,0.28),0_12px_28px_-14px_rgba(236,118,54,0.34)]"
                    : "border border-line/85 bg-surface/92 hover:border-gold/50 hover:bg-surface"
                }`}
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span
                    className={`grid size-11 shrink-0 place-items-center rounded-full bg-accent/12 ring-1 ring-gold/30 ${tier.iconTone}`}
                  >
                    <Icon className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-serif text-base font-semibold leading-snug text-fg sm:text-lg">
                      {tier.title}
                    </h3>
                    <p className="mt-0.5 text-xs leading-snug text-muted">{tier.subtitle}</p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <div className="flex flex-col items-end gap-1">
                    {tier.popular ? (
                      <span className="rounded-full bg-gradient-to-r from-[#e57235] to-[#b83f16] px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-xs">
                        सर्वाधिक प्रचलित
                      </span>
                    ) : null}
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold tabular-nums ring-1 sm:text-sm ${
                        selected || tier.popular
                          ? "bg-accent/12 text-accent ring-accent/35"
                          : "bg-surface-2 text-fg ring-line/80"
                      }`}
                    >
                      {tier.amountLabel}
                    </span>
                  </div>
                  <ChevronRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                </div>
              </button>
            );
          })}

          {/* Custom / Copy UPI Strip */}
          {info.upiId.trim() ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-gold/25 bg-surface/85 px-3.5 py-2.5 shadow-xs">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                  UPI ID ({info.upiName})
                </p>
                <p className="truncate font-mono text-xs font-bold text-fg sm:text-sm">
                  {info.upiId}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="inline-flex min-h-8 items-center gap-1 rounded-full bg-surface-2 px-3 py-1 text-[11px] font-semibold text-fg ring-1 ring-line transition-colors hover:bg-line active:scale-95"
                >
                  {copiedUpi ? (
                    <Check className="size-3.5 text-good" />
                  ) : (
                    <Copy className="size-3.5 text-accent" />
                  )}
                  <span>{copiedUpi ? "कॉपी हुआ" : "कॉपी"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectUpiAmount()}
                  className="inline-flex min-h-8 items-center gap-1 rounded-full bg-accent px-3 py-1 text-[11px] font-semibold text-accent-fg shadow-xs transition-transform active:scale-95"
                >
                  <Wallet className="size-3.5" />
                  <span>स्वेच्छा</span>
                </button>
              </div>
            </div>
          ) : null}

          {/* UPI App Picker Drawer when a tier or custom amount is tapped */}
          {upiPickerAmt !== undefined ? (
            <div className="space-y-2.5 rounded-2xl border border-accent/55 bg-surface p-3.5 shadow-md">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-fg">
                  {upiPickerAmt
                    ? `₹${upiPickerAmt} सहयोग के लिए UPI ऐप चुनें:`
                    : "सहयोग के लिए अपना UPI ऐप चुनें:"}
                </p>
                <button
                  type="button"
                  onClick={() => setUpiPickerAmt(undefined)}
                  className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] text-muted hover:text-fg"
                >
                  बंद करें
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => launchSpecificUpiApp("phonepe")}
                  className="rounded-xl bg-surface-2 px-3 py-2 text-xs font-semibold text-fg ring-1 ring-line transition-colors hover:text-accent active:scale-95"
                >
                  PhonePe
                </button>
                <button
                  type="button"
                  onClick={() => launchSpecificUpiApp("gpay")}
                  className="rounded-xl bg-surface-2 px-3 py-2 text-xs font-semibold text-fg ring-1 ring-line transition-colors hover:text-accent active:scale-95"
                >
                  Google Pay
                </button>
                <button
                  type="button"
                  onClick={() => launchSpecificUpiApp("paytm")}
                  className="rounded-xl bg-surface-2 px-3 py-2 text-xs font-semibold text-fg ring-1 ring-line transition-colors hover:text-accent active:scale-95"
                >
                  Paytm
                </button>
                <button
                  type="button"
                  onClick={() => launchSpecificUpiApp("bhim")}
                  className="rounded-xl bg-surface-2 px-3 py-2 text-xs font-semibold text-fg ring-1 ring-line transition-colors hover:text-accent active:scale-95"
                >
                  BHIM UPI
                </button>
                {typeof window !== "undefined" &&
                typeof (
                  window as unknown as {
                    ShabadwaniNative?: { openUpiApp?: unknown };
                  }
                ).ShabadwaniNative?.openUpiApp === "function" ? (
                  <button
                    type="button"
                    onClick={() => launchSpecificUpiApp("any")}
                    className="col-span-2 rounded-xl bg-accent/14 px-3 py-2 text-xs font-semibold text-accent ring-1 ring-accent/35 transition-colors hover:bg-accent/22 active:scale-95 sm:col-span-1"
                  >
                    अन्य UPI ऐप
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {upiNotice ? (
            <p className="rounded-xl bg-gold/12 px-3 py-2 text-xs font-medium text-gold ring-1 ring-gold/25">
              {upiNotice}
            </p>
          ) : null}
        </section>

        {/* Gentle Blessing Footer + Ornament Divider */}
        <footer className="pt-2 text-center">
          <div className="inline-flex items-center justify-center gap-2 text-xs leading-relaxed text-muted">
            <Heart className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
            <p>
              इस आध्यात्मिक यात्रा का हिस्सा बनने के लिए धन्यवाद।
              <br />
              आप सदैव शांत और आनंदित रहें।
            </p>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-line/70" />
            <span className="text-xs text-muted" aria-hidden="true">
              ✦
            </span>
            <span className="h-px flex-1 bg-line/70" />
          </div>
        </footer>

        {/* Unified Suggestions, Share & Privacy Policy Card */}
        <section className="card-elevated divide-y divide-line/60 overflow-hidden rounded-2xl">
          <div className="p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="min-w-0">
                <h3 className="font-serif text-sm font-semibold text-fg sm:text-base">
                  सुझाव व प्रचार सहयोग
                </h3>
                <p className="text-[11px] text-muted">शब्द-सुधार भेजें या ऐप परिवार में साझा करें</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowMailComposer((v) => !v)}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    showMailComposer
                      ? "bg-accent/15 text-accent ring-1 ring-accent"
                      : "bg-surface-2 text-fg ring-1 ring-line hover:bg-line"
                  }`}
                >
                  <Mail className="size-3.5 text-accent" />
                  <span>{showMailComposer ? "बंद करें" : "सुझाव भेजें"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShareApp()}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-fg shadow-xs transition-transform active:scale-95"
                >
                  <Share2 className="size-3.5" />
                  <span>शेयर करें</span>
                </button>
              </div>
            </div>

            {showMailComposer ? (
              <div className="mt-3 border-t border-line/60 pt-3">
                <DeveloperMailComposer
                  developerEmail={info.developerEmail}
                  appVersion={info.appVersion}
                  defaultTopic="शब्द / मंत्र सुधार"
                  compact
                />
              </div>
            ) : null}

            {shareMsg ? (
              <p className="mt-2 text-center text-xs font-medium text-good">{shareMsg}</p>
            ) : null}
          </div>

          <Link
            to="/privacy"
            className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface-2/40"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-good/12 text-good">
                <ShieldCheck className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-fg sm:text-sm">
                  गोपनीयता नीति (Privacy Policy)
                </p>
                <p className="truncate text-[11px] text-muted">
                  शून्य डेटा संग्रह · कोई थर्ड-पार्टी शेयरिंग नहीं
                </p>
              </div>
            </div>
            <ChevronRight className="size-4 shrink-0 text-muted" />
          </Link>
        </section>

        {/* Centralized Developer Mode & Approve Changes Section */}
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-surface/80 px-4 py-3 shadow-[0_0_0_1px_var(--color-line)]">
            <span className="flex items-center gap-2 text-xs text-muted">
              {adminPin || liveApprovalEnabled ? (
                <>
                  <ShieldCheck className="size-4 text-good" />
                  <span className="font-medium text-fg">
                    {adminPin && liveApprovalEnabled
                      ? "डेवलपर व लाइव अप्रूवल दोनों चालू"
                      : adminPin
                        ? "डेवलपर मोड सक्रिय (एडिट खुला है)"
                        : "सीधा लाइव अप्रूवल हमेशा चालू है"}
                  </span>
                </>
              ) : (
                <>
                  <Lock className="size-3.5 text-muted" />
                  <span>डेवलपर मोड व सीधा लाइव अप्रूवल</span>
                </>
              )}
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              {adminPin ? (
                <>
                  <button
                    type="button"
                    onClick={() => setEditPanel((v) => (v === "sahayog" ? "none" : "sahayog"))}
                    className={`inline-flex min-h-8 items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${
                      editPanel === "sahayog"
                        ? "bg-accent text-accent-fg"
                        : "bg-surface-2 text-fg ring-1 ring-line"
                    }`}
                  >
                    <Pencil className="size-3" />
                    <span>सहयोग एडिट</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditPanel((v) => (v === "profile" ? "none" : "profile"))}
                    className={`inline-flex min-h-8 items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${
                      editPanel === "profile"
                        ? "bg-accent text-accent-fg"
                        : "bg-surface-2 text-fg ring-1 ring-line"
                    }`}
                  >
                    <Code2 className="size-3" />
                    <span>परिचय एडिट</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditPanel((v) => (v === "branding" ? "none" : "branding"))}
                    className={`inline-flex min-h-8 items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${
                      editPanel === "branding"
                        ? "bg-accent text-accent-fg"
                        : "bg-surface-2 text-fg ring-1 ring-line"
                    }`}
                  >
                    <Sparkles className="size-3 text-gold" />
                    <span>स्प्लैश व अस्वीकरण</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAuthBox((v) => (v === "dev" ? "none" : "dev"));
                    setPinError("");
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-surface-2 px-3.5 py-1.5 text-xs font-medium text-accent ring-1 ring-line hover:bg-line"
                >
                  <Unlock className="size-3.5" />
                  <span>डेवलपर लॉगिन</span>
                </button>
              )}

              {savedApprovePin ? (
                <button
                  type="button"
                  role="switch"
                  aria-checked={liveApprovalEnabled}
                  onClick={() => {
                    const next = !liveApprovalEnabled;
                    setLiveApproval(next);
                    setApproveMsg(
                      next
                        ? "लाइव अप्रूवल चालू — अब यह हमेशा सक्रिय रहेगा ✓"
                        : "लाइव अप्रूवल बंद (बदलाव अब समीक्षा कतार में रुकेंगे)",
                    );
                  }}
                  className={`inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                    liveApprovalEnabled
                      ? "bg-good/16 text-good ring-1 ring-good/40"
                      : "bg-surface-2 text-muted ring-1 ring-line hover:text-fg"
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
                  <span>लाइव अप्रूवल: {liveApprovalEnabled ? "चालू" : "बंद"}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAuthBox((v) => (v === "approve" ? "none" : "approve"));
                    setApproveError("");
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-fg shadow-xs"
                >
                  <KeyRound className="size-3.5" />
                  <span>लाइव अप्रूवल चालू करें</span>
                </button>
              )}

              {adminPin ? (
                <button
                  type="button"
                  onClick={() => {
                    clearAdminPin();
                    setEditPanel("none");
                    setAuthBox("none");
                    setChangingApprovePin(false);
                    setSaveMsg("");
                    setSaveError("");
                  }}
                  className="min-h-8 rounded-full bg-surface-2 px-3 py-1 text-xs text-muted hover:text-fg"
                >
                  एडिट लॉक करें
                </button>
              ) : null}
            </div>
          </div>

          {authBox === "dev" && !adminPin ? (
            <form
              onSubmit={(e) => void handleDeveloperUnlock(e)}
              className="card-elevated mt-3 space-y-2.5 p-4"
            >
              <p className="text-xs font-medium text-fg">
                डेवलपर पिन दर्ज करें (किसी भी फ़ोन से बदलाव केंद्रीकृत कतार में भेजने के लिए)
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="डेवलपर पिन"
                  required
                  className="min-w-0 flex-1 rounded-xl bg-surface-2 px-3.5 py-2.5 text-base text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-accent px-4 py-2 text-xs font-medium text-accent-fg"
                >
                  {busy ? "जांच…" : "खोलें"}
                </button>
              </div>
              {pinError ? <p className="text-xs text-bad">{pinError}</p> : null}
            </form>
          ) : null}

          {authBox === "approve" && !savedApprovePin ? (
            <form
              onSubmit={(e) => void handleStandaloneApproveUnlock(e)}
              className="card-elevated mt-3 space-y-2.5 p-4"
            >
              <p className="text-xs font-medium text-fg">
                अप्रूवल पासवर्ड दर्ज करें (सभी फ़ोन से भेजे गए बदलाव देखने व लाइव अप्रूव करने के लिए)
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={approveInput}
                  onChange={(e) => setApproveInput(e.target.value)}
                  placeholder="अप्रूवल पासवर्ड"
                  required
                  className="min-w-0 flex-1 rounded-xl bg-surface-2 px-3.5 py-2.5 text-base text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-accent px-4 py-2 text-xs font-medium text-accent-fg"
                >
                  {busy ? "जांच…" : "कतार देखें"}
                </button>
              </div>
              {approveError ? <p className="text-xs text-bad">{approveError}</p> : null}
            </form>
          ) : null}

          {(adminPin || savedApprovePin) ? (
            <div className="card-elevated mt-3 space-y-3 p-4">
              {adminPin ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs leading-relaxed text-muted">
                      नीचे दिए किसी भी अनुभाग में बदलाव करें — {liveApprovalEnabled ? "सीधे लाइव प्रकाशित होंगे" : "केंद्रीकृत सर्वर कतार में जुड़ेंगे"}:
                    </p>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        liveApprovalEnabled ? "bg-good/15 text-good" : "bg-gold/15 text-gold"
                      }`}
                    >
                      {liveApprovalEnabled ? "सीधा लाइव अप्रूवल चालू ✓" : "प्रतीक्षारत कतार मोड"}
                    </span>
                  </div>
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
                      { to: "/jivani" as const, label: "जीवनी / इतिहास" },
                    ].map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        className="rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-fg shadow-[0_0_0_1px_var(--color-line)] hover:text-accent"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}

              {saveMsg ? <p className="text-xs text-good">{saveMsg}</p> : null}
              {saveError ? <p className="text-xs text-bad">{saveError}</p> : null}

              {/* Centralized Approve Changes Queue (Synced from Neon across all devices) */}
              <div className="space-y-2.5 rounded-xl border border-gold/30 bg-surface-2/65 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <KeyRound className="size-4 text-gold" />
                    <h3 className="text-xs font-semibold text-fg sm:text-sm">
                      केंद्रीकृत अप्रूव चेंजेज ({pending.length} प्रतीक्षारत)
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={pendingLoading || busy}
                      onClick={() => void refreshPending()}
                      className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-muted ring-1 ring-line hover:text-fg disabled:opacity-50"
                    >
                      <RefreshCw className={`size-3 ${pendingLoading ? "animate-spin" : ""}`} />
                      <span>रिफ़्रेश</span>
                    </button>
                    {savedApprovePin ? (
                      <button
                        type="button"
                        onClick={() => {
                          clearApprovePin();
                          setApproveMsg("अप्रूवल पासवर्ड इस डिवाइस से हटा दिया गया");
                        }}
                        className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-muted ring-1 ring-line hover:text-bad"
                      >
                        पासवर्ड हटाएँ
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setChangingApprovePin((v) => !v);
                        setApproveError("");
                      }}
                      className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-accent ring-1 ring-line hover:bg-line"
                    >
                      {changingApprovePin ? "बंद करें" : "पासवर्ड बदलें"}
                    </button>
                  </div>
                </div>

                {pendingLoadError ? <p className="text-xs text-bad">{pendingLoadError}</p> : null}

                {pending.length > 0 ? (
                  <ul className="space-y-2.5">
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
                                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-fg ring-1 ring-line/70">
                                  📍 {infoDetail.sectionName}
                                </span>
                              </div>
                              <p className="font-semibold leading-snug text-fg">{item.summary}</p>
                              <p className="text-[10px] text-muted">
                                भेजा गया:{" "}
                                {new Date(item.createdAt).toLocaleString("hi-IN", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              {savedApprovePin ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleApproveSingle(item)}
                                  title="लाइव प्रकाशित करें"
                                  className="inline-flex items-center gap-1 rounded-full bg-good/15 px-2.5 py-1 text-[10px] font-semibold text-good hover:bg-good/25"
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
                                title={isExpanded ? "विवरण संक्षिप्त करें" : "पूरा विवरण देखें"}
                                className="grid size-7 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"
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
                                onClick={() => void removePending(item.uid)}
                                title="कतार से हटाएँ"
                                className="grid size-7 place-items-center rounded-full text-muted hover:bg-bad/12 hover:text-bad"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </div>
                          </div>

                          {isExpanded ? (
                            <div className="mt-2.5 space-y-2 rounded-lg bg-surface-2/75 p-2.5 text-[11px] ring-1 ring-line/60">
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
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-semibold text-gold">{d.field}</span>
                                        <span
                                          className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                                            d.mode === "added"
                                              ? "bg-good/18 text-good"
                                              : d.mode === "removed"
                                                ? "bg-bad/18 text-bad"
                                                : "bg-gold/18 text-gold"
                                          }`}
                                        >
                                          {d.mode === "replaced"
                                            ? "शब्द सुधार / बदलाव"
                                            : d.mode === "added"
                                              ? "+ नया जोड़ा गया"
                                              : "− हटाया गया"}
                                        </span>
                                      </div>
                                      {d.before ? (
                                        <div className="rounded-md bg-surface-2/60 px-2.5 py-1.5 ring-1 ring-bad/25">
                                          <span className="mb-0.5 block text-[9px] font-bold text-bad">
                                            ❌ पहले (सिर्फ़ बदला/हटाया शब्द चिह्नित):
                                          </span>
                                          <pre className="max-h-32 overflow-y-auto whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-fg/85">
                                            {d.after
                                              ? renderWordDiffSegments(d.before, d.after, "before")
                                              : d.before}
                                          </pre>
                                        </div>
                                      ) : null}
                                      {d.after ? (
                                        <div className="rounded-md bg-surface-2/60 px-2.5 py-1.5 ring-1 ring-good/35">
                                          <span className="mb-0.5 block text-[9px] font-bold text-good">
                                            ✅ अब ({d.before ? "सिर्फ़ सुधारा व नया शब्द हाइलाइट" : "+ नई प्रविष्टि"}):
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
                    {pendingLoading
                      ? "केंद्रीकृत सर्वर से कतार जांच रहे हैं…"
                      : "अभी केंद्रीकृत कतार में कोई प्रतीक्षारत बदलाव नहीं है।"}
                  </p>
                )}

                {(!savedApprovePin || pending.length > 0) ? (
                  <form onSubmit={(e) => void handleApproveAll(e)} className="flex flex-wrap gap-2">
                    {!savedApprovePin ? (
                      <input
                        type="password"
                        value={approveInput}
                        onChange={(e) => setApproveInput(e.target.value)}
                        placeholder="अप्रूवल पासवर्ड दर्ज करें"
                        required
                        className="min-w-44 flex-1 rounded-xl bg-surface px-3 py-1.5 text-xs text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                      />
                    ) : null}
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-fg shadow-xs disabled:opacity-60"
                    >
                      <CheckCircle2 className="size-3.5" />
                      <span>
                        {busy
                          ? "प्रक्रिया जारी…"
                          : pending.length > 0
                            ? `सभी अप्रूव व लाइव करें (${pending.length})`
                            : "लाइव अप्रूवल चालू करें"}
                      </span>
                    </button>
                  </form>
                ) : null}

                {changingApprovePin ? (
                  <form
                    onSubmit={(e) => void handleChangeApprovePin(e)}
                    className="grid grid-cols-1 gap-2 border-t border-line/60 pt-2 sm:grid-cols-3"
                  >
                    <input
                      type="password"
                      value={curApproveInput}
                      onChange={(e) => setCurApproveInput(e.target.value)}
                      placeholder="वर्तमान अप्रूवल पासवर्ड"
                      required
                      className="rounded-lg bg-surface px-2.5 py-1.5 text-xs text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                    />
                    <input
                      type="password"
                      value={nextApproveInput}
                      onChange={(e) => setNextApproveInput(e.target.value)}
                      placeholder="नया पासवर्ड (4+ अक्षर)"
                      required
                      className="rounded-lg bg-surface px-2.5 py-1.5 text-xs text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-lg bg-gold/20 px-3 py-1.5 text-xs font-semibold text-gold hover:bg-gold/30"
                    >
                      नया पासवर्ड सहेजें
                    </button>
                  </form>
                ) : null}

                {approveMsg ? <p className="text-xs text-good">{approveMsg}</p> : null}
                {approveError ? <p className="text-xs text-bad">{approveError}</p> : null}
              </div>
            </div>
          ) : null}

          {/* Sahayog Edit Form */}
          {adminPin && editPanel === "sahayog" ? (
            <form
              onSubmit={(e) => void handleSaveInfo(e, "सहयोग व सेवा विवरण अपडेट")}
              className="card-elevated mt-3 space-y-3 p-4 sm:p-5"
            >
              <h3 className="font-serif text-lg text-fg">सहयोग पेज एडिट करें</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-muted">मुख्य शीर्षक</label>
                  <input
                    value={info.sahayogHeading}
                    onChange={(e) => setInfo({ ...info, sahayogHeading: e.target.value })}
                    required
                    className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-muted">UPI नाम / खाता नाम</label>
                  <input
                    value={info.upiName}
                    onChange={(e) => setInfo({ ...info, upiName: e.target.value })}
                    className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-muted">
                    UPI ID (जैसे: नाम@okicici — सीधे पे बटन हेतु)
                  </label>
                  <input
                    value={info.upiId}
                    onChange={(e) => setInfo({ ...info, upiId: e.target.value })}
                    placeholder="example@upi"
                    className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-muted">संपर्क ईमेल</label>
                  <input
                    value={info.developerEmail}
                    onChange={(e) => setInfo({ ...info, developerEmail: e.target.value })}
                    placeholder="name@example.com"
                    className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">बैनर संदेश</label>
                <textarea
                  rows={2}
                  value={info.sahayogMessage}
                  onChange={(e) => setInfo({ ...info, sahayogMessage: e.target.value })}
                  required
                  className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">आर्थिक सहयोग टिप्पणी</label>
                <textarea
                  rows={2}
                  value={info.supportNote}
                  onChange={(e) => setInfo({ ...info, supportNote: e.target.value })}
                  className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>

              {/* Editable Support Tier Amounts */}
              <div className="space-y-2 rounded-2xl border border-gold/25 bg-surface-2/45 p-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-fg">
                    सहयोग राशि विकल्प (कार्ड व राशि संपादित करें)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setInfo({
                        ...info,
                        supportTiers: [
                          ...supportTiers.map(({ id, amount, title, subtitle, popular }) => ({
                            id,
                            amount,
                            title,
                            subtitle,
                            popular,
                          })),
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
                    className="rounded-full bg-accent/15 px-2.5 py-1 text-[11px] font-semibold text-accent hover:bg-accent/25"
                  >
                    + विकल्प जोड़ें
                  </button>
                </div>

                <div className="space-y-2.5">
                  {supportTiers.map((tier, idx) => (
                    <div
                      key={tier.id}
                      className="space-y-2 rounded-xl bg-surface p-2.5 ring-1 ring-line/80"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-gold">
                          विकल्प #{idx + 1}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const next = supportTiers.map((t, j) => ({
                                id: t.id,
                                amount: t.amount,
                                title: t.title,
                                subtitle: t.subtitle,
                                popular: j === idx ? !t.popular : false,
                              }));
                              setInfo({ ...info, supportTiers: next });
                            }}
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ring-1 ${
                              tier.popular
                                ? "bg-accent text-accent-fg ring-accent"
                                : "bg-surface-2 text-muted ring-line hover:text-fg"
                            }`}
                          >
                            {tier.popular ? "★ सर्वाधिक प्रचलित" : "प्रचलित चिह्न लगाएँ"}
                          </button>
                          {supportTiers.length > 1 ? (
                            <button
                              type="button"
                              aria-label="विकल्प हटाएँ"
                              onClick={() => {
                                const next = supportTiers
                                  .filter((_, j) => j !== idx)
                                  .map((t) => ({
                                    id: t.id,
                                    amount: t.amount,
                                    title: t.title,
                                    subtitle: t.subtitle,
                                    popular: t.popular,
                                  }));
                                setInfo({ ...info, supportTiers: next });
                              }}
                              className="rounded-full bg-bad/12 p-1 text-bad hover:bg-bad/20"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <div>
                          <label className="mb-0.5 block text-[10px] text-muted">राशि (₹)</label>
                          <input
                            type="number"
                            min={1}
                            required
                            value={tier.amount}
                            onChange={(e) => {
                              const rawNum = Number(e.target.value);
                              const amt = Number.isFinite(rawNum) && rawNum > 0 ? Math.round(rawNum) : 1;
                              const next = supportTiers.map((t, j) => ({
                                id: t.id,
                                amount: j === idx ? amt : t.amount,
                                title: t.title,
                                subtitle: t.subtitle,
                                popular: t.popular,
                              }));
                              setInfo({ ...info, supportTiers: next });
                            }}
                            className="w-full rounded-lg bg-surface-2 px-2.5 py-1.5 text-sm font-bold text-fg ring-1 ring-line outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="mb-0.5 block text-[10px] text-muted">शीर्षक</label>
                          <input
                            value={tier.title}
                            required
                            onChange={(e) => {
                              const next = supportTiers.map((t, j) => ({
                                id: t.id,
                                amount: t.amount,
                                title: j === idx ? e.target.value : t.title,
                                subtitle: t.subtitle,
                                popular: t.popular,
                              }));
                              setInfo({ ...info, supportTiers: next });
                            }}
                            className="w-full rounded-lg bg-surface-2 px-2.5 py-1.5 text-sm text-fg ring-1 ring-line outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-0.5 block text-[10px] text-muted">संक्षिप्त विवरण</label>
                        <input
                          value={tier.subtitle}
                          onChange={(e) => {
                            const next = supportTiers.map((t, j) => ({
                              id: t.id,
                              amount: t.amount,
                              title: t.title,
                              subtitle: j === idx ? e.target.value : t.subtitle,
                              popular: t.popular,
                            }));
                            setInfo({ ...info, supportTiers: next });
                          }}
                          className="w-full rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs text-fg ring-1 ring-line outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">सत्संग / पाठ-सुधार टिप्पणी</label>
                <textarea
                  rows={2}
                  value={info.communityNote}
                  onChange={(e) => setInfo({ ...info, communityNote: e.target.value })}
                  className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {hasSaved ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleResetInfo()}
                    className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3.5 py-2 text-xs font-medium text-muted hover:text-fg"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>मूल पर लौटें</span>
                  </button>
                ) : (
                  <span className="text-xs text-muted">सभी उपयोगकर्ताओं को अपडेट दिखेगा।</span>
                )}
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

          {/* Developer Profile Form */}
          {adminPin && editPanel === "profile" ? (
            <form
              onSubmit={(e) => void handleSaveInfo(e, "डेवलपर परिचय व ऐप विवरण अपडेट")}
              className="card-elevated mt-3 space-y-3 p-4 sm:p-5"
            >
              <h3 className="font-serif text-lg text-fg">डेवलपर परिचय एडिट करें</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-muted">डेवलपर का नाम</label>
                  <input
                    value={info.developerName}
                    onChange={(e) => setInfo({ ...info, developerName: e.target.value })}
                    required
                    className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-muted">भूमिका / परिचय</label>
                  <input
                    value={info.developerRole}
                    onChange={(e) => setInfo({ ...info, developerRole: e.target.value })}
                    required
                    className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-muted">स्थान</label>
                  <input
                    value={info.developerPlace}
                    onChange={(e) => setInfo({ ...info, developerPlace: e.target.value })}
                    className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-muted">संस्करण (Version)</label>
                  <input
                    value={info.appVersion}
                    onChange={(e) => setInfo({ ...info, appVersion: e.target.value })}
                    className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">डेवलपर संदेश / उद्देश्य</label>
                <textarea
                  rows={3}
                  value={info.developerBio}
                  onChange={(e) => setInfo({ ...info, developerBio: e.target.value })}
                  required
                  className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {hasSaved ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleResetInfo()}
                    className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3.5 py-2 text-xs font-medium text-muted hover:text-fg"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>मूल विवरण पर लौटें</span>
                  </button>
                ) : (
                  <span className="text-xs text-muted">ऐप परिचय व उद्देश्य बदलें।</span>
                )}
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

          {/* App Branding / Splash & Disclaimer Form */}
          {adminPin && editPanel === "branding" ? (
            <form
              onSubmit={(e) => void handleSaveBranding(e)}
              className="card-elevated mt-3 space-y-3 p-4 sm:p-5"
            >
              <h3 className="font-serif text-lg text-fg">
                स्प्लैश स्क्रीन व अस्वीकरण (Branding) एडिट करें
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-muted">लोडिंग / स्प्लैश शीर्षक</label>
                  <input
                    value={brandingDraft.splashTitle}
                    onChange={(e) =>
                      setBrandingDraft({ ...brandingDraft, splashTitle: e.target.value })
                    }
                    required
                    className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-muted">स्प्लैश मंत्र</label>
                  <input
                    value={brandingDraft.splashMantra}
                    onChange={(e) =>
                      setBrandingDraft({ ...brandingDraft, splashMantra: e.target.value })
                    }
                    className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">अस्वीकरण शीर्षक</label>
                <input
                  value={brandingDraft.disclaimerTitle}
                  onChange={(e) =>
                    setBrandingDraft({ ...brandingDraft, disclaimerTitle: e.target.value })
                  }
                  required
                  className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">अस्वीकरण विवरण</label>
                <textarea
                  rows={3}
                  value={brandingDraft.disclaimerBody}
                  onChange={(e) =>
                    setBrandingDraft({ ...brandingDraft, disclaimerBody: e.target.value })
                  }
                  required
                  className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleResetBranding()}
                  className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3.5 py-2 text-xs font-medium text-muted hover:text-fg"
                >
                  <RotateCcw className="size-3.5" />
                  <span>मूल विवरण बहाल</span>
                </button>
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
        </section>
      </div>
    </main>
  );
}

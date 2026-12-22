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

  const [authOpen, setAuthOpen] = useState(false);
  const [unifiedPin, setUnifiedPin] = useState("");
  const [unifiedPinError, setUnifiedPinError] = useState("");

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

  const handleUnifiedUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = unifiedPin.trim();
    if (!clean) return;
    setUnifiedPinError("");
    setSaveError("");
    setApproveError("");
    setApproveMsg("");
    setSaveMsg("");
    setBusy(true);
    try {
      const [isDev, isApprove] = await Promise.all([
        verifyDeveloperPinRemote(clean).catch(() => false),
        verifyApprovePinRemote(clean).catch(() => false),
      ]);
      if (!isDev && !isApprove) {
        setUnifiedPinError("गलत पासवर्ड / पिन। कृपया पुनः जांचें।");
        return;
      }
      if (isDev) setAdminPin(clean);
      if (isApprove) {
        setApprovePin(clean);
        setApproveMsg("लाइव अप्रूवल चालू — अब यह हमेशा सक्रिय रहेगा ✓");
      }
      setUnifiedPin("");
      setAuthOpen(false);
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    } catch {
      setUnifiedPinError("सत्यापन नहीं हो सका। इंटरनेट जांचें।");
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
    <main className="fade-up w-full pb-28">
      {/* Compact Modern Header */}
      <header className="glass-header sticky top-0 z-20 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:px-4 md:rounded-b-2xl">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              to="/settings"
              aria-label="सेटिंग्स पर वापस जाएँ"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] transition-all hover:bg-surface-2 active:scale-95"
            >
              <X className="size-4.5" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate font-serif text-lg font-semibold leading-tight text-fg sm:text-xl">
                {info.sahayogHeading}
              </h1>
              <p className="truncate text-[11px] text-muted sm:text-xs">
                सेवा-सहयोग, सुझाव व प्रबंधन केंद्र
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleShareApp()}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-accent px-3.5 text-xs font-semibold text-accent-fg shadow-xs transition-transform active:scale-95"
          >
            <Share2 className="size-3.5" />
            <span>{shareMsg ? "शेयर हुआ" : "शेयर"}</span>
          </button>
        </div>
      </header>

      <div className="space-y-4 px-3 pt-3 sm:px-4 md:px-0">
        {/* Clean Devotional Mission Banner */}
        <section className="relative overflow-hidden rounded-[1.5rem] border border-gold/30 bg-gradient-to-br from-[#7c3012] via-[#541e09] to-[#2e1005] p-4 text-[#fff6ea] shadow-[0_14px_30px_-14px_rgba(76,25,8,0.52)] sm:p-5">
          <img
            src="/images/nivan-pranam-bg.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 size-full object-cover object-top opacity-18 mix-blend-luminosity"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#4b1a07]/90 via-[#3f1606]/78 to-[#270d04]/92"
          />
          <div className="relative space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-0.5 text-[11px] font-medium text-[#ffd984] ring-1 ring-white/15">
                <Sparkles className="size-3" />
                ॥ सेवा · समर्पण ॥
              </span>
              <span className="text-[11px] text-[#f3e1ce]/85">100% निःशुल्क व विज्ञापन-मुक्त</span>
            </div>
            <p className="max-w-2xl text-xs leading-relaxed text-[#f7e7d7] sm:text-sm">
              {info.sahayogMessage}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {[
                { icon: Heart, label: "सदैव निःशुल्क" },
                { icon: Leaf, label: "विज्ञापन-मुक्त" },
                { icon: Lock, label: "कोई बाध्यता नहीं" },
                { icon: Users, label: "सेवा भाव से" },
              ].map((pill) => {
                const Icon = pill.icon;
                return (
                  <span
                    key={pill.label}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-medium text-[#fff2e2] ring-1 ring-white/15"
                  >
                    <Icon className="size-3 text-[#ffd984]" />
                    {pill.label}
                  </span>
                );
              })}
            </div>
          </div>
        </section>

        {/* Balanced 2-Column Main Grid on Tablet/Desktop */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Left: Voluntary Financial / Server Support */}
          <section aria-label="सहयोग विकल्प" className="card-elevated space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid size-8 place-items-center rounded-xl bg-accent/15 text-accent">
                  <Wallet className="size-4" />
                </span>
                <div>
                  <h2 className="font-serif text-base font-semibold leading-tight text-fg sm:text-lg">
                    स्वैच्छिक सेवा सहयोग
                  </h2>
                  <p className="text-[11px] text-muted">सर्वर व विकास संचालन में योगदान</p>
                </div>
              </div>
              {info.upiId.trim() ? (
                <button
                  type="button"
                  onClick={() => handleSelectUpiAmount()}
                  className="rounded-full bg-accent/14 px-3 py-1 text-[11px] font-semibold text-accent ring-1 ring-accent/25 hover:bg-accent/22"
                >
                  स्वेच्छा राशि
                </button>
              ) : null}
            </div>

            <div className="space-y-2">
              {supportTiers.map((tier) => {
                const Icon = tier.icon;
                const selected = upiPickerAmt === tier.amount;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => handleSelectUpiAmount(tier.amount)}
                    className={`group flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all active:scale-[0.985] ${
                      tier.popular || selected
                        ? "border-accent/60 bg-accent/6 shadow-[0_6px_18px_-12px_rgba(232,122,61,0.45)]"
                        : "border-line/75 bg-surface-2/45 hover:border-gold/50 hover:bg-surface-2/80"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`grid size-10 shrink-0 place-items-center rounded-xl bg-surface ring-1 ring-line/80 ${tier.iconTone}`}
                      >
                        <Icon className="size-4.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="font-serif text-sm font-semibold text-fg sm:text-base">
                            {tier.title}
                          </h3>
                          {tier.popular ? (
                            <span className="rounded-full bg-accent px-2 py-0.5 text-[9px] font-bold text-accent-fg">
                              प्रचलित
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-muted">{tier.subtitle}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="rounded-full bg-surface px-3 py-1 text-xs font-bold tabular-nums text-accent ring-1 ring-accent/30 sm:text-sm">
                        {tier.amountLabel}
                      </span>
                      <ChevronRight className="size-4 text-muted transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Clean UPI ID Strip */}
            {info.upiId.trim() ? (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-2/70 px-3 py-2.5 ring-1 ring-line/65">
                <div className="min-w-0">
                  <p className="text-[10px] font-medium text-muted">UPI ID · {info.upiName}</p>
                  <p className="truncate font-mono text-xs font-bold text-fg">{info.upiId}</p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface px-3 py-1.5 text-[11px] font-semibold text-fg ring-1 ring-line hover:bg-line active:scale-95"
                >
                  {copiedUpi ? (
                    <Check className="size-3.5 text-good" />
                  ) : (
                    <Copy className="size-3.5 text-accent" />
                  )}
                  <span>{copiedUpi ? "कॉपी हुआ" : "कॉपी"}</span>
                </button>
              </div>
            ) : null}

            {/* Inline UPI App Picker */}
            {upiPickerAmt !== undefined ? (
              <div className="space-y-2 rounded-2xl border border-accent/50 bg-surface-2/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-fg">
                    {upiPickerAmt ? `₹${upiPickerAmt} के लिए UPI ऐप चुनें:` : "UPI ऐप चुनें:"}
                  </p>
                  <button
                    type="button"
                    onClick={() => setUpiPickerAmt(undefined)}
                    className="rounded-full bg-surface px-2.5 py-0.5 text-[10px] text-muted hover:text-fg"
                  >
                    बंद करें
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => launchSpecificUpiApp("phonepe")}
                    className="rounded-xl bg-surface px-3 py-2 text-xs font-semibold text-fg ring-1 ring-line hover:text-accent active:scale-95"
                  >
                    PhonePe
                  </button>
                  <button
                    type="button"
                    onClick={() => launchSpecificUpiApp("gpay")}
                    className="rounded-xl bg-surface px-3 py-2 text-xs font-semibold text-fg ring-1 ring-line hover:text-accent active:scale-95"
                  >
                    Google Pay
                  </button>
                  <button
                    type="button"
                    onClick={() => launchSpecificUpiApp("paytm")}
                    className="rounded-xl bg-surface px-3 py-2 text-xs font-semibold text-fg ring-1 ring-line hover:text-accent active:scale-95"
                  >
                    Paytm
                  </button>
                  <button
                    type="button"
                    onClick={() => launchSpecificUpiApp("bhim")}
                    className="rounded-xl bg-surface px-3 py-2 text-xs font-semibold text-fg ring-1 ring-line hover:text-accent active:scale-95"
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
                      className="col-span-2 rounded-xl bg-accent/14 px-3 py-2 text-xs font-semibold text-accent ring-1 ring-accent/35 sm:col-span-1"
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

          {/* Right: Community Suggestions & Privacy */}
          <div className="flex flex-col gap-4">
            <section className="card-elevated flex-1 space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid size-8 place-items-center rounded-xl bg-gold/16 text-gold">
                    <Mail className="size-4" />
                  </span>
                  <div>
                    <h2 className="font-serif text-base font-semibold leading-tight text-fg sm:text-lg">
                      सुझाव व शब्द सुधार
                    </h2>
                    <p className="text-[11px] text-muted">डेवलपर को सीधे संदेश भेजें</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMailComposer((v) => !v)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                    showMailComposer
                      ? "bg-accent text-accent-fg"
                      : "bg-surface-2 text-fg ring-1 ring-line hover:bg-line"
                  }`}
                >
                  {showMailComposer ? "बंद करें" : "लिखें"}
                </button>
              </div>

              <p className="text-xs leading-relaxed text-muted">{info.communityNote}</p>

              {showMailComposer ? (
                <div className="border-t border-line/60 pt-3">
                  <DeveloperMailComposer
                    developerEmail={info.developerEmail}
                    appVersion={info.appVersion}
                    defaultTopic="शब्द / मंत्र सुधार"
                    compact
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowMailComposer(true)}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-surface-2 px-4 py-2 text-xs font-semibold text-fg ring-1 ring-line transition-colors hover:bg-line active:scale-[0.98]"
                >
                  <Mail className="size-3.5 text-accent" />
                  <span>सुधार या सुझाव फ़ॉर्म खोलें</span>
                </button>
              )}

              {shareMsg ? <p className="text-center text-xs font-medium text-good">{shareMsg}</p> : null}
            </section>

            <Link
              to="/privacy"
              className="card-elevated card-interactive flex items-center justify-between gap-3 p-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-good/14 text-good">
                  <ShieldCheck className="size-4.5" />
                </span>
                <div className="min-w-0">
                  <p className="font-serif text-sm font-semibold text-fg sm:text-base">
                    गोपनीयता नीति व अस्वीकरण
                  </p>
                  <p className="truncate text-[11px] text-muted">
                    शून्य डेटा संग्रह · कोई विज्ञापन या ट्रैकिंग नहीं
                  </p>
                </div>
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted" />
            </Link>
          </div>
        </div>

        {/* Completely Rewritten Developer & Approval Control Console */}
        <section aria-label="डेवलपर व अप्रूवल प्रबंधन" className="card-elevated overflow-hidden border border-line/80">
          <div className="flex flex-wrap items-center justify-between gap-2.5 bg-surface-2/55 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span
                className={`grid size-9 place-items-center rounded-xl ${
                  adminPin || savedApprovePin ? "bg-good/16 text-good" : "bg-surface text-muted ring-1 ring-line"
                }`}
              >
                {adminPin || savedApprovePin ? <ShieldCheck className="size-4.5" /> : <Lock className="size-4" />}
              </span>
              <div>
                <h2 className="font-serif text-base font-semibold leading-tight text-fg">
                  प्रबंधन व एडमिन पैनल
                </h2>
                <p className="text-[11px] text-muted">
                  {adminPin && liveApprovalEnabled
                    ? "एडिट व लाइव अप्रूवल दोनों चालू"
                    : adminPin
                      ? "संपादन मोड सक्रिय"
                      : liveApprovalEnabled
                        ? "लाइव अप्रूवल सक्रिय"
                        : savedApprovePin
                          ? "अप्रूवल कतार अनलॉक"
                          : "एकल पिन से एडिट या अप्रूवल खोलें"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
                  className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-all active:scale-95 ${
                    liveApprovalEnabled
                      ? "bg-good/16 text-good ring-1 ring-good/40"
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
                    clearAdminPin();
                    setEditPanel("none");
                    setAuthOpen(false);
                    setChangingApprovePin(false);
                    setSaveMsg("");
                    setSaveError("");
                  }}
                  className="min-h-8 rounded-full bg-surface px-3 py-1 text-[11px] font-medium text-muted ring-1 ring-line hover:text-fg"
                >
                  लॉक करें
                </button>
              ) : null}
            </div>
          </div>

          {/* Single Unified Password Drawer */}
          {authOpen && (!adminPin || !savedApprovePin) ? (
            <form
              onSubmit={(e) => void handleUnifiedUnlock(e)}
              className="border-t border-line/60 bg-surface p-4"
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

          {/* Unlocked Workspace */}
          {adminPin || savedApprovePin ? (
            <div className="space-y-4 border-t border-line/60 p-4">
              {adminPin ? (
                <div className="space-y-3">
                  {/* Direct App Form Tabs */}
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

                  {/* Quick Jump to Every Section Editor */}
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
                          className="rounded-lg bg-surface-2/80 px-2.5 py-1 text-[11px] font-medium text-fg ring-1 ring-line/70 transition-colors hover:border-accent/50 hover:text-accent"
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

              {/* Inline Forms when a Tab is Selected */}
              {adminPin && editPanel === "sahayog" ? (
                <form
                  onSubmit={(e) => void handleSaveInfo(e, "सहयोग व सेवा विवरण अपडेट")}
                  className="space-y-3 rounded-2xl border border-line/75 bg-surface-2/40 p-4"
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

                  <div className="space-y-2 rounded-xl border border-gold/25 bg-surface p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-fg">सहयोग राशि विकल्प</span>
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
                        className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-accent"
                      >
                        + विकल्प जोड़ें
                      </button>
                    </div>
                    {supportTiers.map((tier, idx) => (
                      <div key={tier.id} className="space-y-2 rounded-xl bg-surface-2/60 p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-gold">#{idx + 1}</span>
                          <div className="flex items-center gap-1.5">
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
                                  const next = supportTiers
                                    .filter((_, j) => j !== idx)
                                    .map(({ id, amount, title, subtitle, popular }) => ({
                                      id,
                                      amount,
                                      title,
                                      subtitle,
                                      popular,
                                    }));
                                  setInfo({ ...info, supportTiers: next });
                                }}
                                className="rounded-full bg-bad/12 p-1 text-bad"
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
                              const next = supportTiers.map((t, j) => ({
                                id: t.id,
                                amount: j === idx ? (Number.isFinite(rawNum) ? rawNum : 0) : t.amount,
                                title: t.title,
                                subtitle: t.subtitle,
                                popular: t.popular,
                              }));
                              setInfo({ ...info, supportTiers: next });
                            }}
                            className="rounded-lg bg-surface px-2.5 py-1.5 text-xs text-fg ring-1 ring-line outline-none"
                          />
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
                            className="rounded-lg bg-surface px-2.5 py-1.5 text-xs text-fg ring-1 ring-line outline-none"
                          />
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
                        onClick={() => void handleResetInfo()}
                        className="inline-flex items-center gap-1 rounded-full bg-surface px-3 py-1.5 text-xs text-muted ring-1 ring-line hover:text-fg"
                      >
                        <RotateCcw className="size-3.5" />
                        <span>मूल पर लौटें</span>
                      </button>
                    ) : <span />}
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
                  onSubmit={(e) => void handleSaveInfo(e, "डेवलपर परिचय व ऐप विवरण अपडेट")}
                  className="space-y-3 rounded-2xl border border-line/75 bg-surface-2/40 p-4"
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
                  onSubmit={(e) => void handleSaveBranding(e)}
                  className="space-y-3 rounded-2xl border border-line/75 bg-surface-2/40 p-4"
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
                      placeholder="स्प्लैश शीर्षक"
                      required
                      className="rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
                    />
                    <input
                      value={brandingDraft.splashMantra}
                      onChange={(e) =>
                        setBrandingDraft({ ...brandingDraft, splashMantra: e.target.value })
                      }
                      placeholder="स्प्लैश मंत्र"
                      className="rounded-xl bg-surface px-3 py-2 text-xs text-fg ring-1 ring-line outline-none"
                    />
                  </div>
                  <input
                    value={brandingDraft.disclaimerTitle}
                    onChange={(e) =>
                      setBrandingDraft({ ...brandingDraft, disclaimerTitle: e.target.value })
                    }
                    placeholder="अस्वीकरण शीर्षक"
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
                      onClick={() => void handleResetBranding()}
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

              {/* Centralized Approval Queue */}
              <div className="space-y-2.5 rounded-2xl border border-gold/30 bg-surface-2/50 p-3.5">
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
                      onClick={() => void refreshPending()}
                      className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-[11px] text-muted ring-1 ring-line hover:text-fg"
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
                        className="rounded-full bg-surface px-2.5 py-0.5 text-[11px] text-muted ring-1 ring-line hover:text-bad"
                      >
                        पिन हटाएँ
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setChangingApprovePin((v) => !v);
                        setApproveError("");
                      }}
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
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${infoDetail.actionTone}`}>
                                  {infoDetail.actionTag}
                                </span>
                                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-fg ring-1 ring-line/70">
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
                                  onClick={() => void handleApproveSingle(item)}
                                  className="inline-flex items-center gap-1 rounded-full bg-good/15 px-2.5 py-1 text-[10px] font-semibold text-good"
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
                                {isExpanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void removePending(item.uid)}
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
                                      <span className="font-semibold text-gold">{d.field}</span>
                                      {d.before ? (
                                        <div className="rounded-md bg-surface-2/60 px-2.5 py-1.5 ring-1 ring-bad/25">
                                          <span className="mb-0.5 block text-[9px] font-bold text-bad">❌ पहले:</span>
                                          <pre className="max-h-32 overflow-y-auto whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-fg/85">
                                            {d.after ? renderWordDiffSegments(d.before, d.after, "before") : d.before}
                                          </pre>
                                        </div>
                                      ) : null}
                                      {d.after ? (
                                        <div className="rounded-md bg-surface-2/60 px-2.5 py-1.5 ring-1 ring-good/35">
                                          <span className="mb-0.5 block text-[9px] font-bold text-good">✅ अब:</span>
                                          <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-fg">
                                            {d.before ? renderWordDiffSegments(d.before, d.after, "after") : d.after}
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
                  <form onSubmit={(e) => void handleApproveAll(e)} className="flex flex-wrap gap-2">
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
                    onSubmit={(e) => void handleChangeApprovePin(e)}
                    className="grid grid-cols-1 gap-2 border-t border-line/60 pt-2 sm:grid-cols-3"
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

        {/* Single Centered Red-Heart Footer */}
        <footer className="pt-2 text-center">
          <Heart
            className="mx-auto size-5 fill-rose-500 text-rose-500 drop-shadow-[0_2px_8px_rgba(244,63,94,0.35)]"
            aria-hidden="true"
          />
          <p className="mt-2 text-xs leading-relaxed text-muted">
            इस आध्यात्मिक यात्रा का हिस्सा बनने के लिए धन्यवाद।
            <br />
            आप सदैव शांत और आनंदित रहें।
          </p>
          <div className="mt-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-line/70" />
            <span className="text-xs text-gold/80" aria-hidden="true">✦</span>
            <span className="h-px flex-1 bg-line/70" />
          </div>
        </footer>
      </div>
    </main>
  );
}

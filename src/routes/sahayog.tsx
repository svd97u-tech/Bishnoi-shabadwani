import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import {
  Check,
  ChevronRight,
  Code2,
  Coffee,
  Copy,
  Flower2,
  Globe,
  HandHeart,
  Heart,
  Leaf,
  Lock,
  Mail,
  MapPin,
  Share2,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { invalidateCollectionCache } from "@/components/collection-views";
import {
  DeveloperMailComposer,
  isValidEmailAddress,
} from "@/components/developer-contact";
import { SahayogAdminPanel } from "@/components/sahayog-admin-panel";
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
  APP_BUILD_VERSION,
  DEFAULT_SETTINGS_INFO,
  DEFAULT_SUPPORT_TIERS,
  formatInrAmount,
  normalizeSettingsInfo,
  SETTINGS_INFO_KEY,
  type SettingsInfo,
} from "@/lib/settings-info";
import { invalidateShabadOverridesCache } from "@/lib/shabad-cache";
import { shareAppContent } from "@/lib/share-app";

const CUSTOM_QUICK_AMOUNTS = [51, 251, 501, 1001, 2100] as const;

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
  const [brandingDraft, setBrandingDraft] = useState<AppBrandingConfig>(branding);

  // Sahayog & Custom Contribution state
  const [customMode, setCustomMode] = useState(false);
  const [customAmountInput, setCustomAmountInput] = useState("251");
  const [selectedTierAmt, setSelectedTierAmt] = useState<number>(501);
  const [sevaNote, setSevaNote] = useState("");
  const [upiPickerOpen, setUpiPickerOpen] = useState(false);
  const [upiNotice, setUpiNotice] = useState("");

  // Admin / Approval state
  const [saveMsg, setSaveMsg] = useState("");
  const [saveError, setSaveError] = useState("");
  const [approveMsg, setApproveMsg] = useState("");
  const [approveError, setApproveError] = useState("");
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

  const parsedCustomAmt = Math.floor(Number(customAmountInput.replace(/[^\d]/g, "")));
  const activeAmount = customMode
    ? Number.isFinite(parsedCustomAmt) && parsedCustomAmt > 0
      ? parsedCustomAmt
      : 0
    : selectedTierAmt;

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

  const handleProceedToUpi = (overrideAmount?: number) => {
    const cleanUpi = info.upiId.trim();
    const targetAmt = overrideAmount ?? activeAmount;
    setUpiNotice("");
    if (customMode && (!targetAmt || targetAmt < 1)) {
      setUpiNotice("कृपया कम से कम ₹1 या उससे अधिक की सही सहयोग राशि दर्ज करें।");
      return;
    }
    if (!cleanUpi) {
      setUpiNotice(
        "सीधे UPI भुगतान के लिए नीचे 'डेवलपर व प्रबंधन पैनल' → 'सहयोग व UPI' में अपनी UPI ID जोड़ें।",
      );
      return;
    }
    if (!cleanUpi.includes("@")) {
      handleCopyUpi();
      setUpiNotice(
        "सीधे UPI ऐप खोलने हेतु मान्य @upi आईडी (जैसे नाम@okicici) सहेजें — अभी आईडी कॉपी की गई है।",
      );
      return;
    }
    if (overrideAmount) {
      setCustomMode(false);
      setSelectedTierAmt(overrideAmount);
    }
    setUpiPickerOpen(true);
  };

  const launchSpecificUpiApp = (
    appId: "phonepe" | "gpay" | "paytm" | "bhim" | "any",
  ) => {
    const cleanUpi = info.upiId.trim();
    if (!cleanUpi || !cleanUpi.includes("@")) return;
    const noteText = sevaNote.trim()
      ? `बिश्नोई शब्दवाणी सेवा · ${sevaNote.trim().slice(0, 40)}`
      : "बिश्नोई शब्दवाणी सेवा सहयोग";
    const params = new URLSearchParams({
      pa: cleanUpi,
      pn: info.upiName.trim() || "बिश्नोई शब्दवाणी सेवा",
      tn: noteText,
      cu: "INR",
    });
    if (activeAmount > 0) {
      params.set("am", String(activeAmount));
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
      setUpiPickerOpen(false);
      return;
    }
    if (appId === "any" && bridge?.openExternalUri?.(standardUpiUrl)) {
      setUpiPickerOpen(false);
      return;
    }
    const deepLinkMap: Record<typeof appId, string> = {
      phonepe: `phonepe://pay?${query}`,
      gpay: `tez://upi/pay?${query}`,
      paytm: `paytmmp://pay?${query}`,
      bhim: `bhim://upi/pay?${query}`,
      any: standardUpiUrl,
    };
    setUpiPickerOpen(false);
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

  const handleUnlock = async (pin: string): Promise<string | null> => {
    setSaveError("");
    setApproveError("");
    setApproveMsg("");
    setSaveMsg("");
    setBusy(true);
    try {
      const [isDev, isApprove] = await Promise.all([
        verifyDeveloperPinRemote(pin).catch(() => false),
        verifyApprovePinRemote(pin).catch(() => false),
      ]);
      if (!isDev && !isApprove) {
        return "गलत पासवर्ड / पिन। कृपया पुनः जांचें।";
      }
      if (isDev) setAdminPin(pin);
      if (isApprove) {
        setApprovePin(pin);
        setApproveMsg("लाइव अप्रूवल चालू — अब यह हमेशा सक्रिय रहेगा ✓");
      }
      return null;
    } catch {
      return "सत्यापन नहीं हो सका। इंटरनेट जांचें।";
    } finally {
      setBusy(false);
    }
  };

  const handleApproveAll = async (pinInput: string) => {
    setApproveError("");
    setApproveMsg("");
    setBusy(true);
    try {
      let activeApprove = approvePin || savedApprovePin;
      if (!activeApprove) {
        const clean = pinInput.trim();
        const ok = await verifyApprovePinRemote(clean);
        if (!ok) {
          setApproveError("गलत अप्रूवल पासवर्ड।");
          return;
        }
        activeApprove = clean;
        setApprovePin(clean);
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

  const handleChangeApprovePin = async (currentPin: string, nextPin: string): Promise<boolean> => {
    setApproveError("");
    setApproveMsg("");
    if (nextPin.trim().length < 4) {
      setApproveError("नया अप्रूवल पासवर्ड कम से कम 4 अक्षरों या अंकों का रखें।");
      return false;
    }
    setBusy(true);
    try {
      await changeApprovePinRemote(currentPin, nextPin);
      setApprovePin(nextPin.trim());
      setApproveMsg("नया अप्रूवल पासवर्ड सुरक्षित रूप से बदल दिया गया ✓");
      return true;
    } catch (err) {
      setApproveError(err instanceof Error ? err.message : "अप्रूवल पासवर्ड बदला नहीं जा सका।");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleSaveInfo = async (e: React.FormEvent, summary: string): Promise<boolean> => {
    e.preventDefault();
    if (!adminPin) return false;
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
      if (!res.staged) {
        setHasSaved(true);
        refreshLiveCaches();
      }
      setSaveMsg(res.message);
      return true;
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "सहेजने में त्रुटि हुई।");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleResetInfo = async (): Promise<boolean> => {
    if (!adminPin) return false;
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
      if (!res.staged) {
        setInfo(DEFAULT_SETTINGS_INFO);
        setHasSaved(false);
        refreshLiveCaches();
      }
      setSaveMsg(res.message);
      return true;
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "मूल विवरण बहाल नहीं हो सका।");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBranding = async (e: React.FormEvent): Promise<boolean> => {
    e.preventDefault();
    if (!adminPin) return false;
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
      if (!res.staged) {
        setBranding(clean);
        refreshLiveCaches();
      }
      setSaveMsg(res.message);
      return true;
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "बदलाव सहेजे नहीं जा सके।");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleResetBranding = async (): Promise<boolean> => {
    if (!adminPin) return false;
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
      if (!res.staged) {
        setBranding(DEFAULT_APP_BRANDING);
        setBrandingDraft(DEFAULT_APP_BRANDING);
        refreshLiveCaches();
      }
      setSaveMsg(res.message);
      return true;
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "मूल विवरण बहाल नहीं हो सका।");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const hasNativeUpi =
    typeof window !== "undefined" &&
    typeof (
      window as unknown as {
        ShabadwaniNative?: { openUpiApp?: unknown };
      }
    ).ShabadwaniNative?.openUpiApp === "function";

  return (
    <main className="fade-up w-full pb-28">
      {/* Compact Sticky Header */}
      <header className="glass-header sticky top-0 z-20 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:px-4 md:rounded-b-2xl">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              to="/settings"
              aria-label="सेटिंग्स पर वापस जाएँ"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-fg ring-1 ring-line transition-all hover:bg-surface-2 active:scale-95"
            >
              <X className="size-4.5" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate font-serif text-lg font-semibold leading-tight text-fg sm:text-xl">
                सहयोग व डेवलपर
              </h1>
              <p className="truncate text-[11px] text-muted sm:text-xs">
                स्वैच्छिक सेवा, कस्टम सहयोग, संपर्क व प्रबंधन
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleShareApp()}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-accent px-3.5 text-xs font-semibold text-accent-fg shadow-xs transition-transform active:scale-95"
          >
            {shareMsg ? <Check className="size-3.5" /> : <Share2 className="size-3.5" />}
            <span>{shareMsg ? "शेयर हुआ" : "शेयर"}</span>
          </button>
        </div>
      </header>

      <div className="space-y-4 px-3 pt-3 sm:px-4 md:px-0">
        {/* Luminous Devotional Mission Hero */}
        <section
          className="relative overflow-hidden rounded-[1.5rem] border border-gold/35 p-4 text-[#fff8ef] shadow-[0_14px_30px_-14px_rgba(120,48,14,0.42)] sm:p-5"
          style={{
            backgroundImage:
              "radial-gradient(90% 90% at 95% 5%, rgba(251, 196, 98, 0.34), transparent 55%), linear-gradient(135deg, #c2511c 0%, #8e3413 55%, #5c210b 100%)",
          }}
        >
          <img
            src="/images/nivan-pranam-bg.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 size-full object-cover object-top opacity-14 mix-blend-soft-light"
          />
          <div className="relative space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/16 px-2.5 py-0.5 text-[11px] font-medium text-[#ffe3a3] ring-1 ring-white/20">
                <Sparkles className="size-3" />
                ॥ निवण प्रणाम · सेवा समर्पण ॥
              </span>
              <span className="text-[11px] font-medium text-[#fff0dc]/90">
                v{APP_BUILD_VERSION}
              </span>
            </div>
            <h2 className="font-serif text-lg font-semibold leading-snug text-white sm:text-xl">
              {info.sahayogHeading}
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-[#fff2e3]/95 sm:text-sm">
              {info.sahayogMessage}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {[
                { icon: Heart, label: "सदैव निःशुल्क" },
                { icon: Leaf, label: "विज्ञापन-मुक्त" },
                { icon: Lock, label: "स्वैच्छिक सहयोग" },
                { icon: Users, label: "समाज सेवा" },
              ].map((pill) => {
                const Icon = pill.icon;
                return (
                  <span
                    key={pill.label}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/14 px-2.5 py-1 text-[11px] font-medium text-white ring-1 ring-white/18"
                  >
                    <Icon className="size-3 text-[#ffe099]" />
                    {pill.label}
                  </span>
                );
              })}
            </div>
          </div>
        </section>

        {/* Main 2-Column Responsive Layout */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.18fr_0.82fr]">
          {/* LEFT: Voluntary Sahayog + Custom Amount */}
          <section
            aria-label="स्वैच्छिक एवं कस्टम सहयोग"
            className="card-elevated space-y-4 border border-line p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-xl bg-accent/18 text-accent ring-1 ring-accent/25">
                  <HandHeart className="size-4.5" />
                </span>
                <div>
                  <h2 className="font-serif text-base font-semibold leading-tight text-fg sm:text-lg">
                    स्वैच्छिक सेवा सहयोग
                  </h2>
                  <p className="text-[11px] text-muted">
                    तय राशि चुनें या अपनी इच्छा से कस्टम सहयोग दें
                  </p>
                </div>
              </div>

              <div className="inline-flex rounded-full bg-surface-2 p-0.5 ring-1 ring-line">
                <button
                  type="button"
                  onClick={() => {
                    setCustomMode(false);
                    setUpiNotice("");
                  }}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                    !customMode
                      ? "bg-accent text-accent-fg shadow-xs"
                      : "text-muted hover:text-fg"
                  }`}
                >
                  तय राशि
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomMode(true);
                    setUpiNotice("");
                  }}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                    customMode
                      ? "bg-accent text-accent-fg shadow-xs"
                      : "text-muted hover:text-fg"
                  }`}
                >
                  कस्टम राशि
                </button>
              </div>
            </div>

            {!customMode ? (
              <div className="space-y-2">
                {supportTiers.map((tier) => {
                  const Icon = tier.icon;
                  const isSelected = selectedTierAmt === tier.amount;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => {
                        setSelectedTierAmt(tier.amount);
                        setUpiNotice("");
                      }}
                      className={`group flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all active:scale-[0.985] ${
                        isSelected
                          ? "border-accent bg-accent/12 shadow-[0_8px_20px_-14px_rgba(232,122,61,0.5)]"
                          : "border-line bg-surface-2/60 hover:border-gold/55 hover:bg-surface-2"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`grid size-10 shrink-0 place-items-center rounded-xl bg-surface ring-1 ring-line ${tier.iconTone}`}
                        >
                          <Icon className="size-4.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="font-serif text-sm font-semibold text-fg sm:text-base">
                              {tier.title}
                            </h3>
                            {tier.popular ? (
                              <span className="rounded-full bg-gold/22 px-2 py-0.5 text-[9px] font-bold text-gold ring-1 ring-gold/30">
                                प्रचलित
                              </span>
                            ) : null}
                          </div>
                          {tier.subtitle ? (
                            <p className="mt-0.5 text-[11px] leading-snug text-muted">
                              {tier.subtitle}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold tabular-nums ring-1 sm:text-sm ${
                            isSelected
                              ? "bg-accent text-accent-fg ring-accent"
                              : "bg-surface text-accent ring-accent/35"
                          }`}
                        >
                          {tier.amountLabel}
                        </span>
                      </div>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    setCustomMode(true);
                    setUpiNotice("");
                  }}
                  className="flex w-full items-center justify-between rounded-2xl border border-dashed border-gold/50 bg-surface-2/40 px-3.5 py-2.5 text-left transition-colors hover:bg-surface-2"
                >
                  <div className="flex items-center gap-2.5">
                    <Wallet className="size-4 text-gold" />
                    <div>
                      <p className="text-xs font-semibold text-fg">अपनी इच्छा से अन्य राशि दें</p>
                      <p className="text-[10px] text-muted">कोई भी कस्टम ₹ राशि दर्ज करें</p>
                    </div>
                  </div>
                  <ChevronRight className="size-4 text-gold" />
                </button>
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl border border-gold/35 bg-surface-2/60 p-3.5 sm:p-4">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-fg">
                    अपनी सहयोग राशि लिखें (₹)
                  </span>
                  <div className="flex items-center gap-2 rounded-2xl bg-surface px-3.5 py-2.5 ring-1 ring-line focus-within:ring-2 focus-within:ring-accent">
                    <span className="font-serif text-xl font-bold text-accent">₹</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={customAmountInput}
                      onChange={(e) => {
                        setCustomAmountInput(e.target.value.replace(/[^\d]/g, "").slice(0, 7));
                        setUpiNotice("");
                      }}
                      placeholder="जैसे 251"
                      className="w-full bg-transparent text-xl font-bold tabular-nums text-fg outline-none placeholder:text-muted/60"
                    />
                  </div>
                </label>

                <div className="flex flex-wrap gap-1.5">
                  {CUSTOM_QUICK_AMOUNTS.map((amt) => {
                    const active = parsedCustomAmt === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => {
                          setCustomAmountInput(String(amt));
                          setUpiNotice("");
                        }}
                        className={`rounded-full px-3 py-1 text-xs font-semibold tabular-nums transition-all active:scale-95 ${
                          active
                            ? "bg-accent text-accent-fg shadow-xs"
                            : "bg-surface text-fg ring-1 ring-line hover:text-accent"
                        }`}
                      >
                        ₹{amt}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Optional Seva Note / Name */}
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-muted">
                आपका नाम या सेवा संदेश (ऐच्छिक)
              </span>
              <input
                type="text"
                maxLength={40}
                value={sevaNote}
                onChange={(e) => setSevaNote(e.target.value)}
                placeholder="जैसे: श्री गुरु जम्भेश्वर सेवा / नाम…"
                className="w-full rounded-xl bg-surface-2 px-3.5 py-2 text-xs text-fg ring-1 ring-line outline-none placeholder:text-muted/70 focus:ring-2 focus:ring-accent sm:text-sm"
              />
            </label>

            {/* Primary Sahayog CTA */}
            <button
              type="button"
              onClick={() => handleProceedToUpi()}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#e57235] to-[#bf4619] px-4 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-10px_rgba(229,114,53,0.6)] ring-1 ring-gold/35 transition-transform active:scale-[0.985]"
            >
              <Wallet className="size-4.5" />
              <span>
                {activeAmount > 0
                  ? `${formatInrAmount(activeAmount)} का सेवा सहयोग करें`
                  : "UPI से सेवा सहयोग करें"}
              </span>
            </button>

            {/* Inline UPI App Picker */}
            {upiPickerOpen ? (
              <div className="space-y-2.5 rounded-2xl border border-accent/55 bg-surface-2 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-fg">
                    {activeAmount > 0
                      ? `${formatInrAmount(activeAmount)} हेतु UPI ऐप चुनें:`
                      : "UPI ऐप चुनें:"}
                  </p>
                  <button
                    type="button"
                    onClick={() => setUpiPickerOpen(false)}
                    className="rounded-full bg-surface px-2.5 py-0.5 text-[10px] font-medium text-muted ring-1 ring-line hover:text-fg"
                  >
                    बंद करें
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { id: "phonepe" as const, label: "PhonePe" },
                    { id: "gpay" as const, label: "Google Pay" },
                    { id: "paytm" as const, label: "Paytm" },
                    { id: "bhim" as const, label: "BHIM UPI" },
                  ].map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => launchSpecificUpiApp(app.id)}
                      className="rounded-xl bg-surface px-3 py-2.5 text-xs font-semibold text-fg ring-1 ring-line transition-colors hover:border-accent hover:text-accent active:scale-95"
                    >
                      {app.label}
                    </button>
                  ))}
                  {hasNativeUpi ? (
                    <button
                      type="button"
                      onClick={() => launchSpecificUpiApp("any")}
                      className="col-span-2 rounded-xl bg-accent/18 px-3 py-2 text-xs font-semibold text-accent ring-1 ring-accent/40 sm:col-span-4"
                    >
                      अन्य UPI ऐप से खोलें
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* Clean UPI ID Copy Row */}
            {info.upiId.trim() ? (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-2/75 px-3 py-2.5 ring-1 ring-line">
                <div className="min-w-0">
                  <p className="text-[10px] font-medium text-muted">
                    UPI ID · {info.upiName}
                  </p>
                  <p className="truncate font-mono text-xs font-bold text-fg">
                    {info.upiId}
                  </p>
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
            ) : (
              <p className="text-center text-[11px] leading-relaxed text-muted">
                {info.supportNote}
              </p>
            )}

            {upiNotice ? (
              <p className="rounded-xl bg-gold/14 px-3 py-2 text-xs font-medium text-gold ring-1 ring-gold/30">
                {upiNotice}
              </p>
            ) : null}
          </section>

          {/* RIGHT: Developer Profile + Suggestions + Privacy */}
          <div className="flex flex-col gap-4">
            {/* Developer Identity Card */}
            <section className="card-elevated space-y-3 border border-gold/28 p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-accent/25 to-gold/20 text-accent ring-1 ring-gold/35">
                  <Code2 className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold tracking-wide text-gold uppercase">
                    डेवलपर परिचय
                  </span>
                  <h2 className="truncate font-serif text-lg font-semibold leading-tight text-fg">
                    {info.developerName}
                  </h2>
                  <p className="text-[11px] text-muted">{info.developerRole}</p>
                </div>
              </div>

              {info.developerPlace ? (
                <div className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-fg ring-1 ring-line">
                  <MapPin className="size-3 text-accent" />
                  <span>{info.developerPlace}</span>
                </div>
              ) : null}

              <p className="text-xs leading-relaxed text-fg/90">{info.developerBio}</p>

              {isValidEmailAddress(info.developerEmail) || info.developerWebsite.trim() ? (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {isValidEmailAddress(info.developerEmail) ? (
                    <a
                      href={`mailto:${info.developerEmail.trim()}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-[11px] font-medium text-fg ring-1 ring-line hover:bg-line"
                    >
                      <Mail className="size-3 text-accent" />
                      <span>{info.developerEmail.trim()}</span>
                    </a>
                  ) : null}
                  {info.developerWebsite.trim() ? (
                    <a
                      href={info.developerWebsite.trim()}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-[11px] font-medium text-fg ring-1 ring-line hover:bg-line"
                    >
                      <Globe className="size-3 text-accent" />
                      <span>वेबसाइट</span>
                    </a>
                  ) : null}
                </div>
              ) : null}
            </section>

            {/* Suggestions & Corrections Card */}
            <section className="card-elevated flex-1 space-y-3 border border-line p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid size-8 place-items-center rounded-xl bg-gold/18 text-gold">
                    <Mail className="size-4" />
                  </span>
                  <div>
                    <h2 className="font-serif text-base font-semibold leading-tight text-fg">
                      सुझाव व शब्द सुधार
                    </h2>
                    <p className="text-[11px] text-muted">सीधे ईमेल या प्रचार सहयोग</p>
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
                <div className="border-t border-line pt-3">
                  <DeveloperMailComposer
                    developerEmail={info.developerEmail}
                    appVersion={APP_BUILD_VERSION}
                    defaultTopic="शब्द / मंत्र सुधार"
                    compact
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setShowMailComposer(true)}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-surface-2 px-3 py-2 text-xs font-semibold text-fg ring-1 ring-line transition-colors hover:bg-line active:scale-[0.98]"
                  >
                    <Mail className="size-3.5 text-accent" />
                    <span>सुझाव लिखें</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareApp()}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-surface-2 px-3 py-2 text-xs font-semibold text-fg ring-1 ring-line transition-colors hover:bg-line active:scale-[0.98]"
                  >
                    <Share2 className="size-3.5 text-gold" />
                    <span>ऐप शेयर करें</span>
                  </button>
                </div>
              )}

              {shareMsg ? (
                <p className="text-center text-xs font-medium text-good">{shareMsg}</p>
              ) : null}
            </section>

            <Link
              to="/privacy"
              className="card-elevated card-interactive flex items-center justify-between gap-3 border border-line p-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-good/16 text-good">
                  <ShieldCheck className="size-4.5" />
                </span>
                <div className="min-w-0">
                  <p className="font-serif text-sm font-semibold text-fg sm:text-base">
                    गोपनीयता व सामग्री सूचना
                  </p>
                  <p className="truncate text-[11px] text-muted">
                    निःशुल्क · कोई डेटा संग्रह या विज्ञापन नहीं
                  </p>
                </div>
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted" />
            </Link>
          </div>
        </div>

        {/* Modular Developer & Approval Control Console */}
        <SahayogAdminPanel
          adminPin={adminPin}
          savedApprovePin={savedApprovePin}
          liveApprovalEnabled={liveApprovalEnabled}
          hasSaved={hasSaved}
          info={info}
          setInfo={setInfo}
          supportTiers={supportTiers}
          brandingDraft={brandingDraft}
          setBrandingDraft={setBrandingDraft}
          pending={pending}
          pendingLoading={pendingLoading}
          pendingLoadError={pendingLoadError}
          busy={busy}
          saveMsg={saveMsg}
          saveError={saveError}
          approveMsg={approveMsg}
          approveError={approveError}
          onUnlock={handleUnlock}
          onLockAdmin={() => {
            clearAdminPin();
            setSaveMsg("");
            setSaveError("");
          }}
          onToggleLiveApproval={() => {
            const next = !liveApprovalEnabled;
            setLiveApproval(next);
            setApproveMsg(
              next
                ? "लाइव अप्रूवल चालू — अब यह हमेशा सक्रिय रहेगा ✓"
                : "लाइव अप्रूवल बंद (बदलाव अब समीक्षा कतार में रुकेंगे)",
            );
          }}
          onClearApprovePin={() => {
            clearApprovePin();
            setApproveMsg("अप्रूवल पासवर्ड इस डिवाइस से हटा दिया गया");
          }}
          onRefreshPending={async () => {
            await refreshPending();
          }}
          onRemovePending={async (uid) => {
            await removePending(uid);
          }}
          onApproveSingle={handleApproveSingle}
          onApproveAll={handleApproveAll}
          onChangeApprovePin={handleChangeApprovePin}
          onSaveInfo={handleSaveInfo}
          onResetInfo={handleResetInfo}
          onSaveBranding={handleSaveBranding}
          onResetBranding={handleResetBranding}
        />

        {/* Centered Red-Heart Footer */}
        <footer className="pt-2 text-center">
          <Heart
            className="mx-auto size-5 fill-rose-500 text-rose-500 drop-shadow-[0_2px_8px_rgba(244,63,94,0.35)]"
            aria-hidden="true"
          />
          <p className="mt-2 text-xs leading-relaxed text-muted">
            इस आध्यात्मिक सेवा का हिस्सा बनने के लिए धन्यवाद।
            <br />
            आप सदैव शांत और आनंदित रहें।
          </p>
          <div className="mt-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-line" />
            <span className="text-xs text-gold" aria-hidden="true">
              ✦
            </span>
            <span className="h-px flex-1 bg-line" />
          </div>
        </footer>
      </div>
    </main>
  );
}

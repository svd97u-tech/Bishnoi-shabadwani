import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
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
  const [brandingDraft, setBrandingDraft] = useState<AppBrandingConfig>(branding);

  // Clean inline drawers (serene initial view)
  const [customOpen, setCustomOpen] = useState(false);
  const [customInput, setCustomInput] = useState("");
  const [sevaNote, setSevaNote] = useState("");
  const [pickedAmt, setPickedAmt] = useState<number | null>(null);
  const [upiNotice, setUpiNotice] = useState("");
  const [activeInfoDrawer, setActiveInfoDrawer] = useState<"none" | "mail" | "dev">("none");
  const [adminDrawerOpen, setAdminDrawerOpen] = useState(false);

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

  useEffect(() => {
    if (adminPin || savedApprovePin) {
      setAdminDrawerOpen(true);
    }
  }, [adminPin, savedApprovePin]);

  const tiersSource =
    info.supportTiers && info.supportTiers.length > 0
      ? info.supportTiers
      : DEFAULT_SUPPORT_TIERS;
  const tierIcons = [Coffee, Leaf, Flower2] as const;
  const supportTiers = tiersSource.map((tier, idx) => ({
    ...tier,
    amountLabel: formatInrAmount(tier.amount),
    icon: tierIcons[idx % tierIcons.length] ?? Leaf,
  }));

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

  const handleSelectAmount = (amount: number) => {
    const cleanUpi = info.upiId.trim();
    setUpiNotice("");
    if (!Number.isFinite(amount) || amount < 1) {
      setUpiNotice("कृपया कम से कम ₹1 की सही सहयोग राशि लिखें।");
      return;
    }
    if (!cleanUpi) {
      setPickedAmt(null);
      setUpiNotice(
        "सीधे UPI भुगतान के लिए नीचे 'डेवलपर व अप्रूवल' से अपनी UPI ID जोड़ें।",
      );
      return;
    }
    if (!cleanUpi.includes("@")) {
      handleCopyUpi();
      setUpiNotice(
        "सीधे UPI ऐप खोलने हेतु मान्य @upi आईडी जोड़ें — अभी आईडी कॉपी की गई है।",
      );
      return;
    }
    setPickedAmt(amount);
  };

  const launchSpecificUpiApp = (
    appId: "phonepe" | "gpay" | "paytm" | "bhim" | "any",
  ) => {
    const cleanUpi = info.upiId.trim();
    if (!cleanUpi || !cleanUpi.includes("@") || !pickedAmt) return;
    const noteText = sevaNote.trim()
      ? `बिश्नोई शब्दवाणी · ${sevaNote.trim().slice(0, 36)}`
      : "बिश्नोई शब्दवाणी सेवा सहयोग";
    const params = new URLSearchParams({
      pa: cleanUpi,
      pn: info.upiName.trim() || "बिश्नोई शब्दवाणी सेवा",
      tn: noteText,
      cu: "INR",
      am: String(pickedAmt),
    });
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
      setPickedAmt(null);
      return;
    }
    if (appId === "any" && bridge?.openExternalUri?.(standardUpiUrl)) {
      setPickedAmt(null);
      return;
    }
    const deepLinkMap: Record<typeof appId, string> = {
      phonepe: `phonepe://pay?${query}`,
      gpay: `tez://upi/pay?${query}`,
      paytm: `paytmmp://pay?${query}`,
      bhim: `bhim://upi/pay?${query}`,
      any: standardUpiUrl,
    };
    setPickedAmt(null);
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
      if (!isDev && !isApprove) return "गलत पासवर्ड / पिन। कृपया पुनः जांचें।";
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
      setApproveError(err instanceof Error ? err.message : "अप्रूवल पूरा नहीं हो सका।");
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
      setApproveMsg("नया अप्रूवल पासवर्ड बदल दिया गया ✓");
      return true;
    } catch (err) {
      setApproveError(err instanceof Error ? err.message : "पासवर्ड बदला नहीं जा सका।");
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

  const parsedCustom = Math.floor(Number(customInput.replace(/[^\d]/g, "")));

  return (
    <main className="fade-up mx-auto w-full max-w-lg pb-28">
      {/* Serene Minimal Header */}
      <div className="px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-2">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/settings"
            aria-label="सेटिंग्स पर वापस जाएँ"
            className="grid size-10 place-items-center rounded-full bg-surface text-fg ring-1 ring-line transition-all hover:bg-surface-2 active:scale-95"
          >
            <X className="size-4.5" />
          </Link>

          <button
            type="button"
            onClick={() => void handleShareApp()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-surface px-3.5 text-xs font-medium text-fg ring-1 ring-line transition-colors hover:bg-surface-2 active:scale-95"
          >
            {shareMsg ? <Check className="size-3.5 text-good" /> : <Share2 className="size-3.5 text-accent" />}
            <span>{shareMsg ? "शेयर हुआ" : "शेयर करें"}</span>
          </button>
        </div>

        <h1 className="mt-5 font-serif text-3xl font-semibold tracking-tight text-fg sm:text-[2rem]">
          बिश्नोई शब्दवाणी को सहयोग दें
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          यह आध्यात्मिक सेवा सदैव निःशुल्क, विज्ञापन-मुक्त और सभी के लिए सहज रूप से उपलब्ध रहे — इसमें आपका स्वैच्छिक योगदान मूल्यवान है।
        </p>
      </div>

      <div className="space-y-6 px-4 pt-5">
        {/* 4 Calm Circular Trust Values Row */}
        <section className="grid grid-cols-4 gap-2 text-center">
          {[
            { icon: Heart, label: "सदैव निःशुल्क", sub: "सबके लिए खुला" },
            { icon: Leaf, label: "विज्ञापन-मुक्त", sub: "शांत अनुभव" },
            { icon: Lock, label: "कोई बाध्यता नहीं", sub: "पूर्णतः स्वैच्छिक" },
            { icon: Users, label: "सेवा भाव से", sub: "गैर-व्यावसायिक" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="flex flex-col items-center">
                <span className="grid size-12 place-items-center rounded-full bg-surface text-accent ring-1 ring-line">
                  <Icon className="size-5" strokeWidth={1.75} />
                </span>
                <p className="mt-2 text-[11px] font-semibold leading-tight text-fg">
                  {item.label}
                </p>
                <p className="mt-0.5 text-[10px] leading-tight text-muted">{item.sub}</p>
              </div>
            );
          })}
        </section>

        {/* Quiet Warm Mission Card */}
        <section className="flex items-start gap-3.5 rounded-2xl border border-line bg-surface p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-gold ring-1 ring-line/80">
            <HandHeart className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-serif text-base font-semibold text-fg">
              आपका सहयोग इस सेवा को जीवित रखता है
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">{info.sahayogMessage}</p>
          </div>
        </section>

        {/* Sleek Stacked Support Tiers + Custom Amount Row */}
        <section className="space-y-3">
          <p className="flex items-center justify-center gap-2 text-center font-serif text-sm font-medium text-fg">
            <Leaf className="size-3.5 text-good" aria-hidden="true" />
            <span>आप कैसे सहयोग करना चाहेंगे?</span>
            <Leaf className="size-3.5 -scale-x-100 text-good" aria-hidden="true" />
          </p>

          <div className="space-y-2.5">
            {supportTiers.map((tier) => {
              const Icon = tier.icon;
              const active = pickedAmt === tier.amount && !customOpen;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => {
                    setCustomOpen(false);
                    handleSelectAmount(tier.amount);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left transition-all active:scale-[0.985] ${
                    tier.popular || active
                      ? "border-gold/70 bg-surface shadow-[0_0_0_1px_rgba(246,196,109,0.2)]"
                      : "border-line bg-surface/80 hover:bg-surface"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-2 text-accent">
                      <Icon className="size-4.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-serif text-base font-semibold leading-snug text-fg">
                          {tier.title}
                        </h3>
                        {tier.popular ? (
                          <span className="rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-semibold text-gold">
                            प्रचलित
                          </span>
                        ) : null}
                      </div>
                      {tier.subtitle ? (
                        <p className="mt-0.5 text-xs leading-snug text-muted">{tier.subtitle}</p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="rounded-full bg-surface-2 px-3 py-1.5 text-xs font-bold tabular-nums text-fg ring-1 ring-line">
                      {tier.amountLabel}
                    </span>
                    <ChevronRight className="size-4 text-muted" />
                  </div>
                </button>
              );
            })}

            {/* Matching Custom Sahayog Row */}
            <div
              className={`overflow-hidden rounded-2xl border transition-colors ${
                customOpen ? "border-accent/65 bg-surface" : "border-line bg-surface/80"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setCustomOpen((v) => !v);
                  setPickedAmt(null);
                  setUpiNotice("");
                }}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-2 text-gold">
                    <Wallet className="size-4.5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-serif text-base font-semibold leading-snug text-fg">
                      कस्टम सहयोग राशि
                    </h3>
                    <p className="mt-0.5 text-xs text-muted">अपनी इच्छा से कोई भी ₹ राशि लिखें</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="rounded-full bg-surface-2 px-3 py-1.5 text-xs font-semibold text-accent ring-1 ring-line">
                    ₹ लिखें
                  </span>
                  {customOpen ? (
                    <ChevronUp className="size-4 text-muted" />
                  ) : (
                    <ChevronRight className="size-4 text-muted" />
                  )}
                </div>
              </button>

              {customOpen ? (
                <div className="space-y-3 border-t border-line px-4 py-3.5">
                  <div className="flex items-center gap-2 rounded-xl bg-surface-2 px-3.5 py-2 ring-1 ring-line focus-within:ring-2 focus-within:ring-accent">
                    <span className="font-serif text-lg font-bold text-accent">₹</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={customInput}
                      onChange={(e) => {
                        setCustomInput(e.target.value.replace(/[^\d]/g, "").slice(0, 7));
                        setUpiNotice("");
                      }}
                      placeholder="राशि दर्ज करें (जैसे 251)"
                      className="w-full bg-transparent text-base font-semibold tabular-nums text-fg outline-none placeholder:text-muted/70"
                    />
                  </div>
                  <input
                    type="text"
                    maxLength={36}
                    value={sevaNote}
                    onChange={(e) => setSevaNote(e.target.value)}
                    placeholder="आपका नाम / सेवा संदेश (ऐच्छिक)"
                    className="w-full rounded-xl bg-surface-2 px-3.5 py-2 text-xs text-fg ring-1 ring-line outline-none placeholder:text-muted/70 focus:ring-2 focus:ring-accent"
                  />
                  <button
                    type="button"
                    onClick={() => handleSelectAmount(parsedCustom)}
                    className="w-full rounded-xl bg-accent py-2.5 text-xs font-bold text-accent-fg shadow-xs active:scale-[0.985]"
                  >
                    {parsedCustom > 0
                      ? `${formatInrAmount(parsedCustom)} से सहयोग करें`
                      : "आगे बढ़ें"}
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          {/* Inline Minimal UPI App Selector */}
          {pickedAmt ? (
            <div className="space-y-2.5 rounded-2xl border border-gold/45 bg-surface p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-fg">
                  {formatInrAmount(pickedAmt)} हेतु UPI ऐप चुनें
                </p>
                <button
                  type="button"
                  onClick={() => setPickedAmt(null)}
                  className="text-[11px] text-muted hover:text-fg"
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
                    className="rounded-xl bg-surface-2 px-3 py-2 text-xs font-semibold text-fg ring-1 ring-line hover:text-accent active:scale-95"
                  >
                    {app.label}
                  </button>
                ))}
                {hasNativeUpi ? (
                  <button
                    type="button"
                    onClick={() => launchSpecificUpiApp("any")}
                    className="col-span-2 rounded-xl bg-accent/18 px-3 py-2 text-xs font-semibold text-accent ring-1 ring-accent/35 sm:col-span-4"
                  >
                    अन्य UPI ऐप से खोलें
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {upiNotice ? (
            <p className="rounded-xl bg-surface px-3.5 py-2.5 text-center text-xs text-gold ring-1 ring-gold/30">
              {upiNotice}
            </p>
          ) : null}

          {/* Subtle UPI ID Strip (only when configured) */}
          {info.upiId.trim() ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3.5 py-2.5 ring-1 ring-line">
              <div className="min-w-0">
                <p className="text-[10px] text-muted">UPI ID · {info.upiName}</p>
                <p className="truncate font-mono text-xs font-semibold text-fg">{info.upiId}</p>
              </div>
              <button
                type="button"
                onClick={handleCopyUpi}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-2 px-3 py-1 text-[11px] font-medium text-fg ring-1 ring-line"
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
        </section>

        {/* Quiet Quick Links Row */}
        <section className="space-y-3 border-t border-line/70 pt-5">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setActiveInfoDrawer((d) => (d === "mail" ? "none" : "mail"))}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center text-[11px] font-medium transition-colors ${
                activeInfoDrawer === "mail"
                  ? "border-accent bg-surface text-accent"
                  : "border-line bg-surface/75 text-fg hover:bg-surface"
              }`}
            >
              <Mail className="size-4 text-accent" />
              <span>सुझाव भेजें</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveInfoDrawer((d) => (d === "dev" ? "none" : "dev"))}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center text-[11px] font-medium transition-colors ${
                activeInfoDrawer === "dev"
                  ? "border-accent bg-surface text-accent"
                  : "border-line bg-surface/75 text-fg hover:bg-surface"
              }`}
            >
              <Code2 className="size-4 text-gold" />
              <span>डेवलपर परिचय</span>
            </button>

            <Link
              to="/privacy"
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface/75 p-3 text-center text-[11px] font-medium text-fg transition-colors hover:bg-surface"
            >
              <ShieldCheck className="size-4 text-good" />
              <span>गोपनीयता</span>
            </Link>
          </div>

          {activeInfoDrawer === "mail" ? (
            <DeveloperMailComposer
              developerEmail={info.developerEmail}
              appVersion={APP_BUILD_VERSION}
              defaultTopic="शब्द / मंत्र सुधार"
              compact
            />
          ) : null}

          {activeInfoDrawer === "dev" ? (
            <div className="space-y-2.5 rounded-2xl border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-serif text-base font-semibold text-fg">
                    {info.developerName}
                  </h3>
                  <p className="text-[11px] text-muted">{info.developerRole}</p>
                </div>
                {info.developerPlace ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-0.5 text-[10px] text-muted">
                    <MapPin className="size-3 text-accent" />
                    {info.developerPlace}
                  </span>
                ) : null}
              </div>
              <p className="text-xs leading-relaxed text-muted">{info.developerBio}</p>
              {isValidEmailAddress(info.developerEmail) || info.developerWebsite.trim() ? (
                <div className="flex flex-wrap gap-1.5">
                  {isValidEmailAddress(info.developerEmail) ? (
                    <a
                      href={`mailto:${info.developerEmail.trim()}`}
                      className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] text-fg ring-1 ring-line"
                    >
                      <Mail className="size-3 text-accent" />
                      {info.developerEmail.trim()}
                    </a>
                  ) : null}
                  {info.developerWebsite.trim() ? (
                    <a
                      href={info.developerWebsite.trim()}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] text-fg ring-1 ring-line"
                    >
                      <Globe className="size-3 text-accent" />
                      वेबसाइट
                    </a>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Discreet Collapsible Developer & Approval Panel */}
        <section className="space-y-2.5">
          <button
            type="button"
            onClick={() => setAdminDrawerOpen((v) => !v)}
            className="flex w-full items-center justify-between rounded-2xl border border-line/80 bg-surface/65 px-4 py-3 text-left text-xs font-medium text-muted transition-colors hover:bg-surface hover:text-fg"
          >
            <span className="inline-flex items-center gap-2">
              <Lock className="size-3.5 text-gold" />
              <span>डेवलपर व अप्रूवल पैनल</span>
            </span>
            {adminDrawerOpen ? (
              <ChevronUp className="size-4" />
            ) : (
              <ChevronDown className="size-4" />
            )}
          </button>

          {adminDrawerOpen ? (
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
          ) : null}
        </section>

        {/* Centered Red Heart Blessing Footer */}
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
          <p className="mt-3 text-[10px] text-muted/80">
            बिश्नोई शब्दवाणी · v{APP_BUILD_VERSION}
          </p>
        </footer>
      </div>
    </main>
  );
}

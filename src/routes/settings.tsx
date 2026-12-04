import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bookmark,
  ChevronRight,
  Code2,
  Download,
  ExternalLink,
  Flame,
  Globe,
  HandHeart,
  Info,
  Lock,
  Mail,
  MapPin,
  Moon,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Unlock,
} from "lucide-react";
import { useEffect, useState } from "react";
import { FontStudio } from "@/components/font-studio";
import { PageHeader } from "@/components/reader";
import { useDeveloperPin } from "@/lib/admin";
import { deleteSiteConfig, saveSiteConfig } from "@/lib/developer";
import { getSiteConfigCached } from "@/lib/remote-sync";
import { cities, type CityId } from "@/lib/panchang";
import {
  DEFAULT_SETTINGS_INFO,
  normalizeSettingsInfo,
  SETTINGS_INFO_KEY,
  type SettingsInfo,
} from "@/lib/settings-info";
import { verifyAdminPin } from "@/lib/shared-texts";
import { DEFAULT_DARK_BRIGHTNESS, DEFAULT_LIGHT_BRIGHTNESS, useHydrated, useVault } from "@/lib/store";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "सेटिंग्स व डेवलपर · बिश्नोई शब्दवाणी" }] }),
  loader: async () => {
    const rawInfo = await getSiteConfigCached(SETTINGS_INFO_KEY).catch(() => null);
    return { rawInfo };
  },
  component: SettingsPage,
});

function SettingsPage() {
  const { rawInfo } = Route.useLoaderData();
  const theme = useVault((s) => s.theme);
  const setTheme = useVault((s) => s.setTheme);
  const brightness = useVault((s) => s.brightness);
  const setBrightness = useVault((s) => s.setBrightness);
  const cityId = useVault((s) => s.city);
  const setCity = useVault((s) => s.setCity);
  const favorites = useVault((s) => s.favorites);
  const havanAt = useVault((s) => s.havanAt);
  const rounds = useVault((s) => s.rounds);
  const hydrated = useHydrated();

  const { adminPin, setAdminPin, clearAdminPin } = useDeveloperPin();
  const [info, setInfo] = useState<SettingsInfo>(() =>
    rawInfo ? normalizeSettingsInfo(rawInfo) : DEFAULT_SETTINGS_INFO,
  );
  const [hasSaved, setHasSaved] = useState(() => Boolean(rawInfo));
  const [apkRelease, setApkRelease] = useState<{
    tag: string;
    url: string;
    sizeMb: string | null;
  }>({
    tag: "v1.7.0",
    url: "https://github.com/svd97u-tech/jambh-vani/releases/latest",
    sizeMb: null,
  });

  useEffect(() => {
    let active = true;
    fetch("https://api.github.com/repos/svd97u-tech/jambh-vani/releases/latest", {
      headers: { Accept: "application/vnd.github+json" },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (data: {
          tag_name?: string;
          html_url?: string;
          assets?: Array<{ name?: string; browser_download_url?: string; size?: number }>;
        } | null) => {
          if (!active || !data) return;
          const apk = data.assets?.find((a) => a.name?.endsWith(".apk") && a.browser_download_url);
          if (apk?.browser_download_url) {
            setApkRelease({
              tag: data.tag_name ?? "latest",
              url: apk.browser_download_url,
              sizeMb: apk.size ? `${(apk.size / (1024 * 1024)).toFixed(1)} MB` : null,
            });
          } else if (data.html_url) {
            setApkRelease((prev) => ({
              ...prev,
              tag: data.tag_name ?? prev.tag,
              url: data.html_url ?? prev.url,
            }));
          }
        },
      )
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  const [editing, setEditing] = useState(false);
  const [pinPrompt, setPinPrompt] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    if (rawInfo) {
      setInfo(normalizeSettingsInfo(rawInfo));
      setHasSaved(true);
    }
  }, [rawInfo]);

  const isLight = hydrated && theme === "light";
  const defaultThemeBrightness = isLight ? DEFAULT_LIGHT_BRIGHTNESS : DEFAULT_DARK_BRIGHTNESS;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError("");
    setSaveError("");
    setSaveMsg("");
    setBusy(true);
    try {
      const res = await verifyAdminPin({ data: { pin: pinInput } });
      if (!res.ok) {
        setPinError("गलत डेवलपर पिन।");
        return;
      }
      setAdminPin(pinInput.trim());
      setPinInput("");
      setPinPrompt(false);
    } catch {
      setPinError("सत्यापन नहीं हो सका।");
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPin) return;
    setBusy(true);
    setSaveError("");
    setSaveMsg("");
    try {
      await saveSiteConfig({ data: { key: SETTINGS_INFO_KEY, payload: info, pin: adminPin } });
      setHasSaved(true);
      setEditing(false);
      setSaveMsg("बदलाव सफलतापूर्वक सहेजे गए।");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "बदलाव सहेजे नहीं जा सके। कृपया पुनः प्रयास करें।");
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    if (!adminPin) return;
    setBusy(true);
    setSaveError("");
    setSaveMsg("");
    try {
      await deleteSiteConfig({ data: { key: SETTINGS_INFO_KEY, pin: adminPin } });
      setInfo(DEFAULT_SETTINGS_INFO);
      setHasSaved(false);
      setEditing(false);
      setSaveMsg("मूल विवरण बहाल कर दिया गया।");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "मूल विवरण बहाल नहीं हो सका।");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="fade-up pb-10">
      <PageHeader
        backTo="/"
        title="सेटिंग्स"
        subtitle="ऐप प्राथमिकताएँ, डेवलपर परिचय व सहयोग"
      />

      <div className="space-y-4 px-3 pt-4 sm:px-4 md:px-0">
        {/* Sahayog Highlight Card */}
        <Link
          to="/sahayog"
          className="card-interactive relative block overflow-hidden rounded-[1.5rem] p-5 text-white shadow-[0_18px_36px_-16px_rgba(196,81,26,0.5)]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 90% 15%, rgba(242, 193, 78, 0.35), transparent 46%), linear-gradient(135deg, #c9521b 0%, #832712 100%)",
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 -bottom-10 size-32 rounded-full border-[18px] border-white/10"
          />
          <div className="relative flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 text-[#f2c14e] backdrop-blur-md">
                <HandHeart className="size-6" />
              </span>
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-[#fbeee3]">
                  <Sparkles className="size-3 text-[#f2c14e]" />
                  सेवा व योगदान
                </span>
                <h2 className="mt-1 font-serif text-2xl leading-tight text-white">सहयोग पेज खोलें</h2>
                <p className="mt-0.5 text-xs text-white/85">
                  ऐप विकास, पाठ सुधार व सेवा-सहयोग की जानकारी
                </p>
              </div>
            </div>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/15 text-white">
              <ChevronRight className="size-5" />
            </span>
          </div>
        </Link>

        {/* Preferences + Font Studio + Reading Summary */}
        <section className="card-elevated space-y-4 p-4 sm:p-5">
          <h2 className="font-serif text-xl text-fg">ऐप की सेटिंग्स</h2>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {/* Theme Selector: Explicit Dark vs Light */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-2/70 p-3.5">
              <div>
                <p className="text-sm font-medium text-fg">रंग-रूप (थीम)</p>
                <p className="text-xs text-muted">
                  {isLight ? "सवेरा (लाइट) थीम सक्रिय" : "रात्रि (डार्क) थीम सक्रिय"}
                </p>
              </div>
              <div className="inline-flex rounded-full bg-surface p-1 shadow-[0_0_0_1px_var(--color-line)]">
                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  aria-pressed={!isLight}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                    !isLight
                      ? "bg-accent text-accent-fg shadow-xs"
                      : "text-muted hover:text-fg"
                  }`}
                >
                  <Moon className="size-3.5" />
                  <span>डार्क</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  aria-pressed={isLight}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                    isLight
                      ? "bg-accent text-accent-fg shadow-xs"
                      : "text-muted hover:text-fg"
                  }`}
                >
                  <Sun className="size-3.5" />
                  <span>लाइट</span>
                </button>
              </div>
            </div>

            {/* Expanded City Selector */}
            <div className="rounded-2xl bg-surface-2/70 p-3.5">
              <label htmlFor="panchang-city" className="block text-sm font-medium text-fg">
                पंचांग व चौघड़िया का शहर
              </label>
              <select
                id="panchang-city"
                value={hydrated ? cityId : "jaipur"}
                onChange={(e) => setCity(e.target.value as CityId)}
                className="mt-2 w-full rounded-xl bg-surface px-3.5 py-2.5 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
              >
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.state}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Brightness / Darkness Fine Control */}
          <div className="rounded-2xl bg-surface-2/70 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-fg">रंग की ब्राइटनेस व डार्कनेस</p>
                <p className="text-xs text-muted">
                  अपनी आँखों के आराम के अनुसार रंग गहरा या हल्का करें
                </p>
              </div>
              <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold tabular-nums text-accent shadow-[0_0_0_1px_var(--color-line)]">
                {hydrated ? brightness : defaultThemeBrightness}%
              </span>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <span className="text-[11px] font-medium text-muted">गहरा</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={hydrated ? brightness : defaultThemeBrightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                aria-label="रंग की ब्राइटनेस और डार्कनेस"
                className="h-2 flex-1 cursor-pointer accent-[var(--color-accent)]"
              />
              <span className="text-[11px] font-medium text-muted">हल्का / उजला</span>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {[
                { label: "गहरा (20%)", value: 20 },
                { label: "संतुलित (45%)", value: 45 },
                { label: "हल्का (65%)", value: 65 },
                { label: "उजला (90%)", value: 90 },
              ].map((preset) => {
                const active = (hydrated ? brightness : defaultThemeBrightness) === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setBrightness(preset.value)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "bg-accent text-accent-fg shadow-xs"
                        : "bg-surface text-muted shadow-[0_0_0_1px_var(--color-line)] hover:text-fg"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unified Minimal Text Size + Collapsible Hindi Font Studio */}
          <FontStudio embedded />
        </section>

        <section className="card-elevated flex flex-col justify-between p-5">
            <div>
              <h2 className="font-serif text-xl text-fg">आपकी आध्यात्मिक प्रगति</h2>
              <div className="mt-3.5 grid grid-cols-3 gap-2.5">
                <Link
                  to="/saved"
                  className="rounded-2xl bg-surface-2/70 p-3 text-center transition-colors hover:bg-surface-2"
                >
                  <Bookmark className="mx-auto size-4 text-accent" />
                  <p className="mt-1.5 font-serif text-2xl tabular-nums text-fg">
                    {hydrated ? favorites.length : 0}
                  </p>
                  <p className="text-[11px] text-muted">सहेजे शब्द</p>
                </Link>
                <Link
                  to="/path"
                  className="rounded-2xl bg-surface-2/70 p-3 text-center transition-colors hover:bg-surface-2"
                >
                  <Flame className="mx-auto size-4 text-accent" />
                  <p className="mt-1.5 font-serif text-2xl tabular-nums text-fg">
                    {hydrated ? havanAt : 1}
                  </p>
                  <p className="text-[11px] text-muted">हवन शब्द</p>
                </Link>
                <Link
                  to="/jaap"
                  className="rounded-2xl bg-surface-2/70 p-3 text-center transition-colors hover:bg-surface-2"
                >
                  <Sparkles className="mx-auto size-4 text-gold" />
                  <p className="mt-1.5 font-serif text-2xl tabular-nums text-fg">
                    {hydrated ? rounds : 0}
                  </p>
                  <p className="text-[11px] text-muted">जाप माला</p>
                </Link>
              </div>
            </div>
        </section>

        {/* About Developer Section */}
        <section className="card-elevated overflow-hidden p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-accent/25 to-gold/20 text-accent ring-1 ring-accent/25">
                <Code2 className="size-6" />
              </span>
              <div>
                <span className="inline-block rounded-full bg-accent/12 px-2.5 py-0.5 text-[11px] font-medium text-accent">
                  डेवलपर परिचय · {info.appVersion}
                </span>
                <h2 className="mt-1 font-serif text-2xl text-fg">{info.developerName}</h2>
                <p className="text-xs text-muted">{info.developerRole}</p>
              </div>
            </div>
            {info.developerPlace ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1 text-xs text-muted">
                <MapPin className="size-3.5 text-accent" />
                <span>{info.developerPlace}</span>
              </span>
            ) : null}
          </div>

          <p className="mt-4 rounded-2xl bg-surface-2/65 p-4 text-sm leading-relaxed text-fg/90">
            {info.developerBio}
          </p>

          {(info.developerEmail || info.developerWebsite) ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {info.developerEmail ? (
                <a
                  href={`mailto:${info.developerEmail}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3.5 py-1.5 text-xs font-medium text-fg hover:bg-line"
                >
                  <Mail className="size-3.5 text-accent" />
                  <span>{info.developerEmail}</span>
                </a>
              ) : null}
              {info.developerWebsite ? (
                <a
                  href={info.developerWebsite}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3.5 py-1.5 text-xs font-medium text-accent hover:bg-line"
                >
                  <Globe className="size-3.5" />
                  <span>वेबसाइट / लिंक</span>
                </a>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Developer Login & Controls */}
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface/60 px-4 py-3 shadow-[0_0_0_1px_var(--color-line)]">
            <span className="flex items-center gap-2 text-xs text-muted">
              {adminPin ? (
                <>
                  <ShieldCheck className="size-4 text-good" />
                  <span>डेवलपर मोड सक्रिय (सभी पेजों पर एडिट खुला है)</span>
                </>
              ) : (
                <>
                  <Lock className="size-3.5 text-muted" />
                  <span>डेवलपर लॉगिन (ऐप सामग्री व सेटिंग्स एडिट)</span>
                </>
              )}
            </span>

            {adminPin ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-fg"
                >
                  <Pencil className="size-3.5" />
                  <span>{editing ? "बंद करें" : "प्रोफ़ाइल एडिट करें"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearAdminPin();
                    setEditing(false);
                    setSaveMsg("");
                    setSaveError("");
                  }}
                  className="min-h-9 rounded-full bg-surface-2 px-3 py-1.5 text-xs text-muted hover:text-fg"
                >
                  लॉक करें
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPinPrompt((v) => !v);
                  setPinError("");
                }}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-surface-2 px-3.5 py-1.5 text-xs font-medium text-accent hover:bg-line"
              >
                <Unlock className="size-3.5" />
                <span>लॉगिन करें</span>
              </button>
            )}
          </div>

          {adminPin ? (
            <div className="card-elevated mt-3 space-y-2.5 p-4">
              <p className="text-xs leading-relaxed text-muted">
                डेवलपर मोड चालू है। अब आप नीचे दिए किसी भी अनुभाग में जाकर सीधे बदलाव सहेज सकते हैं:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { to: "/" as const, label: "होम व टाइल्स" },
                  { to: "/shabad" as const, label: "शब्दवाणी" },
                  { to: "/mantra" as const, label: "मंत्र" },
                  { to: "/aarti" as const, label: "आरती" },
                  { to: "/bhajan" as const, label: "भजन व साखियाँ" },
                  { to: "/kritiyan" as const, label: "व्याख्या व कृतियाँ" },
                  { to: "/niyam" as const, label: "29 नियम" },
                  { to: "/dham" as const, label: "दर्शनीय स्थल" },
                  { to: "/jivani" as const, label: "जीवनी / इतिहास" },
                  { to: "/sahayog" as const, label: "सहयोग व UPI" },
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
              {saveMsg ? <p className="text-xs text-good">{saveMsg}</p> : null}
              {saveError ? <p className="text-xs text-bad">{saveError}</p> : null}
            </div>
          ) : null}

          {pinPrompt && !adminPin ? (
            <form onSubmit={(e) => void handleUnlock(e)} className="card-elevated mt-3 space-y-2.5 p-4">
              <p className="text-xs font-medium text-fg">डेवलपर पिन दर्ज करें</p>
              <div className="flex gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="डेवलपर पिन"
                  required
                  className="min-w-0 flex-1 rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-accent px-4 py-2 text-xs font-medium text-accent-fg"
                >
                  खोलें
                </button>
              </div>
              {pinError ? <p className="text-xs text-bad">{pinError}</p> : null}
            </form>
          ) : null}

          {editing && adminPin ? (
            <form onSubmit={(e) => void handleSave(e)} className="card-elevated mt-3 space-y-3 p-4 sm:p-5">
              <h3 className="font-serif text-lg text-fg">डेवलपर जानकारी एडिट करें</h3>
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
                <div>
                  <label className="mb-1 block text-xs text-muted">संपर्क ईमेल (वैकल्पिक)</label>
                  <input
                    value={info.developerEmail}
                    onChange={(e) => setInfo({ ...info, developerEmail: e.target.value })}
                    placeholder="name@example.com"
                    className="w-full rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-muted">वेबसाइट / सोशल लिंक (वैकल्पिक)</label>
                  <input
                    value={info.developerWebsite}
                    onChange={(e) => setInfo({ ...info, developerWebsite: e.target.value })}
                    placeholder="https://..."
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
                    onClick={() => void handleReset()}
                    className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3.5 py-2 text-xs font-medium text-muted hover:text-fg"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>मूल विवरण पर लौटें</span>
                  </button>
                ) : (
                  <span className="text-xs text-muted">सहयोग विवरण सहयोग पेज से भी बदल सकते हैं।</span>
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
        </section>
        <section className="card-elevated border border-accent/25 bg-gradient-to-br from-accent/10 via-surface to-surface p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent/18 text-accent">
              <Smartphone className="size-4.5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-lg text-fg">Android ऐप (APK डाउनलोड / अपडेट)</h2>
                <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-accent">
                  {apkRelease.tag}
                  {apkRelease.sizeMb ? ` · ${apkRelease.sizeMb}` : ""}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted sm:text-sm">
                बिना इंटरनेट के पूरा ऐप चलाने तथा नवीनतम संस्करण पाने के लिए आधिकारिक Android APK डाउनलोड या अपडेट करें।
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <a
                  href={apkRelease.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-2 rounded-full bg-accent px-4 py-2 text-xs font-medium text-accent-fg shadow-sm transition-transform active:scale-95"
                >
                  <Download className="size-4" />
                  <span>नया APK डाउनलोड करें</span>
                </a>
                <a
                  href="https://github.com/svd97u-tech/jambh-vani/releases"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-surface-2 px-3.5 py-2 text-xs font-medium text-fg shadow-[0_0_0_1px_var(--color-line)] hover:text-accent"
                >
                  <span>सभी वर्ज़न</span>
                  <ExternalLink className="size-3.5" />
                </a>
              </div>
            </div>
          </div>
        </section>
        <section className="card-elevated border border-gold/25 bg-gradient-to-br from-gold/10 via-surface to-surface p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gold/18 text-gold">
              <Info className="size-4.5" />
            </span>
            <div>
              <h2 className="font-serif text-lg text-fg">सूचना एवं अस्वीकरण (Disclaimer)</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                इस ऐप में शब्दवाणी, मंत्र, साखियाँ, भजन, आरती और साहित्य को शुद्ध रूप में प्रस्तुत
                करने का पूरा प्रयास किया गया है। फिर भी हो सकता है कि अभी कुछ सूचनाओं या शब्दों में
                अंतर अथवा टंकण त्रुटि हो — इनमें लगातार सुधार व अपडेट करने का कार्य जारी है।
                आपके मूल्यवान सुझाव व सुधार सादर आमंत्रित हैं।
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

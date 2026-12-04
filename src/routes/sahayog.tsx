import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BookOpen,
  Check,
  Copy,
  HandHeart,
  HeartHandshake,
  Mail,
  Pencil,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/reader";
import { useDeveloperPin } from "@/lib/admin";
import { deleteSiteConfig, getSiteConfig, saveSiteConfig } from "@/lib/developer";
import {
  isOfflineBundleOrigin,
  readLocalJson,
  SETTINGS_LS_KEY,
  SYNC_EVENT,
  syncFromRemoteServer,
  writeLocalJson,
} from "@/lib/remote-sync";
import {
  DEFAULT_SETTINGS_INFO,
  normalizeSettingsInfo,
  SETTINGS_INFO_KEY,
  type SettingsInfo,
} from "@/lib/settings-info";

export const Route = createFileRoute("/sahayog")({
  head: () => ({ meta: [{ title: "सहयोग व सेवा · बिश्नोई शब्दवाणी" }] }),
  component: SahayogPage,
});

function SahayogPage() {
  const { adminPin, clearAdminPin } = useDeveloperPin();
  const [info, setInfo] = useState<SettingsInfo>(DEFAULT_SETTINGS_INFO);
  const [hasSaved, setHasSaved] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);

  const [editing, setEditing] = useState(false);
  const [saveError, setSaveError] = useState("");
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
    if (isOfflineBundleOrigin()) {
      void syncFromRemoteServer();
      window.addEventListener(SYNC_EVENT, applyCached);
      return () => {
        window.removeEventListener(SYNC_EVENT, applyCached);
      };
    }

    let active = true;
    void getSiteConfig({ data: { key: SETTINGS_INFO_KEY } })
      .then((raw) => {
        if (!active || !raw) return;
        writeLocalJson(SETTINGS_LS_KEY, raw);
        setInfo(normalizeSettingsInfo(raw));
        setHasSaved(true);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const handleCopyUpi = () => {
    if (!info.upiId.trim()) return;
    void navigator.clipboard
      ?.writeText(info.upiId.trim())
      .then(() => {
        setCopiedUpi(true);
        window.setTimeout(() => setCopiedUpi(false), 1800);
      })
      .catch(() => undefined);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminPin) return;
    setBusy(true);
    setSaveError("");
    try {
      await saveSiteConfig({ data: { key: SETTINGS_INFO_KEY, payload: info, pin: adminPin } });
      setHasSaved(true);
      setEditing(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "सहेजने में त्रुटि हुई।");
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    if (!adminPin) return;
    setBusy(true);
    setSaveError("");
    try {
      await deleteSiteConfig({ data: { key: SETTINGS_INFO_KEY, pin: adminPin } });
      setInfo(DEFAULT_SETTINGS_INFO);
      setHasSaved(false);
      setEditing(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "मूल विवरण बहाल नहीं हो सका।");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="fade-up pb-10">
      <PageHeader
        backTo="/settings"
        title="सहयोग व सेवा"
        subtitle="बिश्नोई शब्दवाणी सेवा अभियान में योगदान"
      />

      <div className="space-y-4 px-3 pt-4 sm:px-4 md:px-0">
        {/* Hero Card */}
        <section
          className="relative overflow-hidden rounded-[1.75rem] p-5 text-white shadow-[0_18px_36px_-16px_rgba(196,81,26,0.52)] sm:p-6"
          style={{
            backgroundImage:
              "radial-gradient(circle at 90% 10%, rgba(242, 193, 78, 0.35), transparent 46%), linear-gradient(135deg, #c9521b 0%, #832712 100%)",
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -bottom-10 size-40 rounded-full border-[22px] border-white/10"
          />
          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 backdrop-blur-md">
              <HandHeart className="size-4 text-[#f2c14e]" />
              <span className="text-xs font-medium text-[#fbeee3]">निःशुल्क एवं विज्ञापन-मुक्त सेवा</span>
            </div>
            <h2 className="mt-3 font-serif text-3xl leading-tight text-white">
              {info.sahayogHeading}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#fbeee3]/90">
              {info.sahayogMessage}
            </p>
          </div>
        </section>

        {/* UPI / Contribution + Community Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <section className="card-elevated flex flex-col justify-between p-5">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="grid size-10 place-items-center rounded-xl bg-accent/15 text-accent">
                  <Sparkles className="size-5" />
                </span>
                <div>
                  <h3 className="font-serif text-xl text-fg">आर्थिक / सर्वर सेवा सहयोग</h3>
                  <p className="text-xs text-muted">{info.upiName}</p>
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-muted">{info.supportNote}</p>

              {info.upiId.trim() ? (
                <div className="mt-4 rounded-2xl bg-surface-2/80 p-3.5 shadow-[0_0_0_1px_var(--color-line)]">
                  <p className="text-[11px] font-medium text-muted">UPI ID</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-sm font-semibold text-fg">
                      {info.upiId}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyUpi}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg shadow-sm transition-transform active:scale-95"
                    >
                      {copiedUpi ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                      <span>{copiedUpi ? "कॉपी हुआ" : "कॉपी करें"}</span>
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            {info.developerEmail ? (
              <a
                href={`mailto:${info.developerEmail}`}
                className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-2xl bg-surface-2 px-4 py-2 text-xs font-medium text-fg shadow-[0_0_0_1px_var(--color-line)] hover:bg-line"
              >
                <Mail className="size-4 text-accent" />
                <span>ईमेल द्वारा संपर्क: {info.developerEmail}</span>
              </a>
            ) : null}
          </section>

          <section className="card-elevated flex flex-col justify-between p-5">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="grid size-10 place-items-center rounded-xl bg-accent/15 text-accent">
                  <HeartHandshake className="size-5" />
                </span>
                <div>
                  <h3 className="font-serif text-xl text-fg">शब्द-सुधार व प्रचार सहयोग</h3>
                  <p className="text-xs text-muted">समाज व सत्संग सेवा</p>
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-muted">{info.communityNote}</p>
            </div>

            <div className="mt-4">
              <Link
                to="/shabad"
                className="flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-surface-2 px-4 py-2 text-xs font-medium text-fg shadow-[0_0_0_1px_var(--color-line)] hover:bg-line"
              >
                <BookOpen className="size-4 text-accent" />
                <span>शब्दवाणी देखें</span>
              </Link>
            </div>
          </section>
        </div>

        {/* Developer Edit Bar */}
        {adminPin ? (
          <section>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface/60 px-4 py-3 shadow-[0_0_0_1px_var(--color-line)]">
              <span className="flex items-center gap-2 text-xs text-muted">
                <ShieldCheck className="size-4 text-good" />
                <span>डेवलपर मोड सक्रिय (सहयोग व UPI विवरण बदलें)</span>
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-fg"
                >
                  <Pencil className="size-3.5" />
                  <span>{editing ? "बंद करें" : "सहयोग विवरण एडिट करें"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearAdminPin();
                    setEditing(false);
                  }}
                  className="min-h-9 rounded-full bg-surface-2 px-3 py-1.5 text-xs text-muted hover:text-fg"
                >
                  लॉक करें
                </button>
              </div>
            </div>

            {saveError ? <p className="mt-2 text-xs text-bad">{saveError}</p> : null}

            {editing ? (
              <form onSubmit={(e) => void handleSave(e)} className="card-elevated mt-3 space-y-3 p-4 sm:p-5">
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
                  <label className="mb-1 block text-xs text-muted">UPI ID (वैकल्पिक)</label>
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
                    onClick={() => void handleReset()}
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
          </section>
        ) : null}
      </div>
    </main>
  );
}

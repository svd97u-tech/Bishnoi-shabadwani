import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { Check, ChevronLeft, ChevronRight, Flame, Pencil, RotateCcw, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { shabadById, type Shabad } from "@/data/content";
import {
  BookmarkButton,
  FontControls,
  ReaderTop,
  ShabadSaarCard,
  VerseBlock,
} from "@/components/reader";
import { useSmoothSwipe } from "@/components/swipe-deck";
import { useDeveloperPin } from "@/lib/admin";
import { SHABAD_SAAR_KEY, useShabadSaarText } from "@/lib/app-overrides";
import { commitOrStageChange } from "@/lib/pending-changes";
import {
  getCachedShabadOverrides,
  invalidateShabadOverridesCache,
  subscribeShabadOverrides,
} from "@/lib/shabad-cache";
import { useHydrated, useVault } from "@/lib/store";

export const Route = createFileRoute("/shabad/$id")({
  staleTime: 300_000,
  loader: () => getCachedShabadOverrides(),
  component: ShabadPage,
});

function ShabadPage() {
  const router = useRouter();
  const loaderRows = Route.useLoaderData();
  const { id } = Route.useParams();
  const n = Number(id);
  const baseShabad = shabadById(n);
  const havanAt = useVault((s) => s.havanAt);
  const setHavanAt = useVault((s) => s.setHavanAt);
  const hydrated = useHydrated();
  const navigate = Route.useNavigate();

  const { adminPin, approvePin, clearAdminPin } = useDeveloperPin();
  const [override, setOverride] = useState<Shabad | null>(
    () => loaderRows.find((r) => r.id === n) ?? null,
  );
  const { saar: currentSaar, overrides: saarOverrides, setOverrides: setSaarOverrides } =
    useShabadSaarText(n);
  const [saveError, setSaveError] = useState("");
  const [saveNotice, setSaveNotice] = useState("");
  const [editing, setEditing] = useState(false);
  const [editOpening, setEditOpening] = useState("");
  const [editText, setEditText] = useState("");
  const [editSaar, setEditSaar] = useState("");
  const [busy, setBusy] = useState(false);

  const swipe = useSmoothSwipe({
    itemKey: n,
    canPrev: Boolean(baseShabad && n > 1),
    canNext: Boolean(baseShabad && n < 120),
    onPrev: () => {
      void navigate({ to: "/shabad/$id", params: { id: String(n - 1) } });
    },
    onNext: () => {
      void navigate({ to: "/shabad/$id", params: { id: String(n + 1) } });
    },
    disabled: editing || !baseShabad,
    scrollTopOnChange: true,
    fullScreen: true,
  });

  useEffect(() => {
    if (!baseShabad || editing) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, button, a")) return;
      if (e.key === "ArrowRight" && n < 120) {
        void navigate({ to: "/shabad/$id", params: { id: String(n + 1) } });
      } else if (e.key === "ArrowLeft" && n > 1) {
        void navigate({ to: "/shabad/$id", params: { id: String(n - 1) } });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [baseShabad, editing, n, navigate]);

  useEffect(() => {
    setEditing(false);
    setSaveError("");
    setOverride(loaderRows.find((r) => r.id === n) ?? null);
    return subscribeShabadOverrides((rows) => {
      setOverride(rows.find((r) => r.id === n) ?? null);
    });
  }, [n, loaderRows]);

  if (!baseShabad) {
    return (
      <main className="px-4 py-16 text-center">
        <p className="font-serif text-2xl">यह शब्द नहीं मिला</p>
        <Link
          to="/shabad"
          className="mt-4 inline-flex items-center gap-1 rounded-full bg-surface px-5 py-2.5 text-sm font-medium text-accent shadow-[0_0_0_1px_var(--color-line)]"
        >
          सभी शब्द
        </Link>
      </main>
    );
  }

  const shabad = override ?? baseShabad;
  const title = `शब्द ${shabad.id}`;
  const isHavanHere = hydrated && havanAt === shabad.id;

  const openEditor = () => {
    setEditOpening(shabad.opening);
    setEditText(shabad.text);
    setEditSaar(currentSaar);
    setSaveNotice("");
    setEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editText.trim() || !adminPin) return;
    setBusy(true);
    setSaveError("");
    setSaveNotice("");
    try {
      const openingValue = editOpening.trim() || editText.trim().split(/[।॥\n]/)[0] || shabad.opening;
      const res1 = await commitOrStageChange(
        {
          kind: "shabad",
          id: shabad.id,
          opening: openingValue,
          text: editText,
          sectionLabel: `शब्दवाणी · शब्द ${shabad.id}`,
          previous: { opening: shabad.opening, text: shabad.text },
          summary: `शब्द ${shabad.id} का पाठ/पंक्ति संपादन`,
        },
        { adminPin, approvePin },
      );

      if (editSaar.trim() && editSaar.trim() !== currentSaar.trim()) {
        const nextSaarMap = { ...saarOverrides, [String(shabad.id)]: editSaar.trim() };
        await commitOrStageChange(
          {
            kind: "site_config",
            configKey: SHABAD_SAAR_KEY,
            payload: nextSaarMap,
            sectionLabel: `शब्दवाणी · शब्द ${shabad.id} का सार`,
            previous: { [String(shabad.id)]: currentSaar },
            summary: `शब्द ${shabad.id} के सार में बदलाव`,
          },
          { adminPin, approvePin },
        );
        if (!res1.staged) setSaarOverrides(nextSaarMap);
      }

      if (!res1.staged) {
        setOverride({ id: shabad.id, opening: openingValue, text: editText });
        invalidateShabadOverridesCache();
        void router.invalidate();
      }
      setSaveNotice(res1.message);
      setEditing(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "शब्द सहेजने में त्रुटि हुई।");
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    if (!adminPin) return;
    setBusy(true);
    setSaveError("");
    setSaveNotice("");
    try {
      const res = await commitOrStageChange(
        {
          kind: "shabad",
          id: shabad.id,
          opening: baseShabad.opening,
          text: baseShabad.text,
          reset: true,
          sectionLabel: `शब्दवाणी · शब्द ${shabad.id}`,
          previous: { opening: shabad.opening, text: shabad.text },
          summary: `शब्द ${shabad.id} में संपादन हटाकर मूल पाठ बहाल`,
        },
        { adminPin, approvePin },
      );
      if (!res.staged) {
        setOverride(null);
        invalidateShabadOverridesCache();
        void router.invalidate();
      }
      setSaveNotice(res.message);
      setEditing(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "मूल पाठ बहाल नहीं हो सका।");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-[calc(100dvh-7rem)] touch-pan-y pb-6">
      <ReaderTop
        backTo="/shabad"
        title={title}
        centerTitle
        actions={<BookmarkButton id={shabad.id} />}
      />

      <div className="mx-auto max-w-2xl touch-pan-y overflow-x-hidden" {...swipe.bind}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-4 sm:px-4">
          <FontControls />
          <button
            type="button"
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all active:scale-95 ${
              isHavanHere
                ? "bg-accent/15 text-accent shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-accent)_35%,transparent)]"
                : "bg-surface text-fg shadow-[0_0_0_1px_var(--color-line)] hover:bg-surface-2"
            }`}
            onClick={() => setHavanAt(shabad.id)}
          >
            {isHavanHere ? <Check className="size-4" /> : <Flame className="size-4 text-accent" />}
            <span>{isHavanHere ? "हवन यहीं सेट है" : "यहीं से हवन"}</span>
          </button>
        </div>

        <article className="px-3 pt-4 pb-5 sm:px-4" style={swipe.style}>
          <VerseBlock
            text={/^(ॐ|ओ३म्)/.test(shabad.text.trim()) ? shabad.text.replace(/^ॐ/, "ओ३म्") : `ओ३म् ${shabad.text.trimStart()}`}
            badge={`शब्द ${shabad.id}`}
          />
          <ShabadSaarCard id={shabad.id} />
          <p className="mt-3 text-center text-xs text-muted">
            ← बाएँ या दाएँ स्वाइप करके शब्द बदलें →
          </p>
        </article>

        <div className="grid grid-cols-2 gap-3 px-3 pb-5 sm:px-4">
        {shabad.id > 1 ? (
          <Link
            to="/shabad/$id"
            params={{ id: String(shabad.id - 1) }}
            className="card-elevated card-interactive flex min-h-12 items-center justify-center gap-1.5 py-3 pr-4 pl-3 font-medium"
          >
            <ChevronLeft className="size-4 text-muted" />
            <span>पिछला</span>
          </Link>
        ) : (
          <span />
        )}
        {shabad.id < 120 ? (
          <Link
            to="/shabad/$id"
            params={{ id: String(shabad.id + 1) }}
            className="flex min-h-12 items-center justify-center gap-1.5 rounded-[var(--radius-card)] bg-accent py-3 pr-3 pl-4 font-medium text-accent-fg shadow-sm transition-transform active:scale-95"
          >
            <span>अगला शब्द</span>
            <ChevronRight className="size-4" />
          </Link>
        ) : (
          <span className="flex min-h-12 items-center justify-center rounded-[var(--radius-card)] bg-surface px-4 py-3 text-sm text-muted shadow-[0_0_0_1px_var(--color-line)]">
            अंतिम शब्द
          </span>
        )}
      </div>

      {/* Developer Shabad Editor (only shown when unlocked in Settings) */}
      {adminPin ? (
        <div className="px-3 pb-4 sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface/60 px-4 py-3 shadow-[0_0_0_1px_var(--color-line)]">
            <span className="flex items-center gap-1.5 text-xs text-muted">
              <ShieldCheck className="size-4 text-good" />
              <span>डेवलपर मोड सक्रिय (शब्द सुधार)</span>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => (editing ? setEditing(false) : openEditor())}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-fg"
              >
                <Pencil className="size-3.5" />
                <span>{editing ? "बंद करें" : "शब्द एडिट करें"}</span>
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

          {saveNotice ? <p className="mt-2 text-xs text-good">{saveNotice}</p> : null}
          {saveError ? <p className="mt-2 text-xs text-bad">{saveError}</p> : null}

          {editing ? (
            <form onSubmit={(e) => void handleSave(e)} className="card-elevated mt-3 space-y-3 p-4">
              <div>
                <label className="mb-1 block text-xs text-muted">प्रारंभिक पंक्ति (सूची शीर्षक)</label>
                <input
                  value={editOpening}
                  onChange={(e) => setEditOpening(e.target.value)}
                  required
                  className="w-full rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">पूरा शब्द पाठ</label>
                <textarea
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  rows={8}
                  required
                  className="w-full rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm leading-relaxed text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">मुख्य संदेश / सार (शब्द {shabad.id})</label>
                <textarea
                  value={editSaar}
                  onChange={(e) => setEditSaar(e.target.value)}
                  rows={3}
                  className="w-full rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm leading-relaxed text-fg shadow-[0_0_0_1px_var(--color-line)] outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {override ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReset()}
                    className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3.5 py-2 text-xs font-medium text-muted hover:text-fg"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>मूल पाठ पर लौटें</span>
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
        </div>
      ) : null}
      </div>
    </main>
  );
}

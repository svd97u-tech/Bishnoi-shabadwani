import { createFileRoute } from "@tanstack/react-router";
import {
  BarChart3,
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Sparkles,
  Undo2,
  Volume2,
  Wind,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDeveloperPin } from "@/lib/admin";
import {
  DEFAULT_JAAP_CONFIG,
  JAAP_CONFIG_KEY,
  useJaapConfig,
  type JaapConfig,
} from "@/lib/app-overrides";
import {
  DHYAN_SOUND_OPTIONS,
  startDhyanAmbient,
  stopDhyanAmbient,
  updateDhyanAmbientVolume,
  type DhyanSoundId,
} from "@/lib/dhyan-audio";
import { commitOrStageChange } from "@/lib/pending-changes";
import { useHydrated, useVault } from "@/lib/store";

export const Route = createFileRoute("/jaap")({
  head: () => ({ meta: [{ title: "जाप व ध्यान · बिश्नोई शब्दवाणी" }] }),
  component: JaapPage,
});

const CIRCUMFERENCE = 2 * Math.PI * 42;
const MALA_BEADS = Array.from({ length: 108 }, (_, idx) => {
  // Start just past bottom Sumeru bead (90deg in SVG coordinates) clockwise cleanly around the circle
  const angleDeg = 93 + (idx / 108) * 354;
  const rad = (angleDeg * Math.PI) / 180;
  return {
    idx,
    x: Number((50 + 44.2 * Math.cos(rad)).toFixed(2)),
    y: Number((50 + 44.2 * Math.sin(rad)).toFixed(2)),
  };
});
const DIAL_TICKS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330] as const;

const DHYAN_PRESETS = [
  { minutes: 5, label: "5 मि" },
  { minutes: 10, label: "10 मि" },
  { minutes: 15, label: "15 मि" },
  { minutes: 30, label: "30 मि" },
  { minutes: 60, label: "60 मि" },
] as const;

const BREATH_CYCLE_MS = 12000;
const BREATH_INHALE_MS = 4500;
const BREATH_HOLD_MS = 6500;

type BreathPhaseKey = "inhale" | "hold" | "exhale";

const BREATH_PHASE_COPY: Record<BreathPhaseKey, string> = {
  inhale: "श्वास भीतर लें…",
  hold: "सहज रोकें…",
  exhale: "शांति से छोड़ें…",
};

function smoothCos(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 0.5 - 0.5 * Math.cos(c * Math.PI);
}

function computeBreathFrame(msRaw: number): {
  phase: BreathPhaseKey;
  level: number;
  exhaleBlend: number;
} {
  const ms = ((msRaw % BREATH_CYCLE_MS) + BREATH_CYCLE_MS) % BREATH_CYCLE_MS;
  if (ms < BREATH_INHALE_MS) {
    return {
      phase: "inhale",
      level: smoothCos(ms / BREATH_INHALE_MS),
      exhaleBlend: 0,
    };
  }
  if (ms < BREATH_HOLD_MS) {
    const exhaleBlend = ms >= 5300 ? smoothCos((ms - 5300) / 1200) : 0;
    return { phase: "hold", level: 1, exhaleBlend };
  }
  const t = (ms - BREATH_HOLD_MS) / (BREATH_CYCLE_MS - BREATH_HOLD_MS);
  const exhaleBlend = ms >= 10800 ? 1 - smoothCos((ms - 10800) / 1200) : 1;
  return { phase: "exhale", level: 1 - smoothCos(t), exhaleBlend };
}

let sharedAudioCtx: AudioContext | null = null;
function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (sharedAudioCtx && sharedAudioCtx.state !== "closed") {
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume().catch(() => undefined);
    }
    return sharedAudioCtx;
  }
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  sharedAudioCtx = new Ctx();
  return sharedAudioCtx;
}

function playTempleBell(repeat = 1): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const partials = [
      { freq: 432, gain: 0.22, decay: 2.4 },
      { freq: 864, gain: 0.09, decay: 1.8 },
      { freq: 1296, gain: 0.04, decay: 1.2 },
    ];
    for (let strike = 0; strike < repeat; strike += 1) {
      const t0 = ctx.currentTime + strike * 0.95;
      for (const p of partials) {
        const osc = ctx.createOscillator();
        const amp = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(p.freq, t0);
        amp.gain.setValueAtTime(0.0001, t0);
        amp.gain.exponentialRampToValueAtTime(p.gain, t0 + 0.025);
        amp.gain.exponentialRampToValueAtTime(0.0001, t0 + p.decay);
        osc.connect(amp);
        amp.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + p.decay + 0.05);
      }
    }
  } catch {
    // ignore audio restrictions
  }
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function JaapPage() {
  const [mode, setMode] = useState<"mala" | "dhyan">("mala");
  const { adminPin, approvePin } = useDeveloperPin();
  const { jaapConfig, setJaapConfig } = useJaapConfig();
  const [editingJaap, setEditingJaap] = useState(false);
  const [draftJaap, setDraftJaap] = useState<JaapConfig>(DEFAULT_JAAP_CONFIG);
  const [draftFocusLine, setDraftFocusLine] = useState("");
  const [jaapStatus, setJaapStatus] = useState("");
  const [jaapBusy, setJaapBusy] = useState(false);

  // Mala state
  const jaap = useVault((s) => s.jaap);
  const rounds = useVault((s) => s.rounds);
  const tap = useVault((s) => s.tap);
  const undoTap = useVault((s) => s.undoTap);
  const resetJaap = useVault((s) => s.resetJaap);
  const dhyanSessions = useVault((s) => s.dhyanSessions);
  const dhyanMinutes = useVault((s) => s.dhyanMinutes);
  const recordDhyan = useVault((s) => s.recordDhyan);
  const hydrated = useHydrated();

  const [soundDrawerOpen, setSoundDrawerOpen] = useState(false);
  const [malaStatsOpen, setMalaStatsOpen] = useState(false);
  const [dhyanStatsOpen, setDhyanStatsOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [tapPulse, setTapPulse] = useState(false);
  const [tapSeq, setTapSeq] = useState(0);
  const [mantraEchoes, setMantraEchoes] = useState<
    Array<{ id: number; leftPct: number; topPct: number; word: string }>
  >([]);
  const tapTimerRef = useRef<number | null>(null);

  // Dhyan timer state
  const [selectedMinutes, setSelectedMinutes] = useState<number>(10);
  const [remainingSec, setRemainingSec] = useState<number>(10 * 60);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [bellEnabled, setBellEnabled] = useState(true);
  const [breathGuide, setBreathGuide] = useState(true);
  const [breathPhase, setBreathPhase] = useState<BreathPhaseKey>("inhale");
  const [ambientSound, setAmbientSound] = useState<DhyanSoundId>("none");
  const [ambientVolume, setAmbientVolume] = useState(0.55);

  const endAtRef = useRef<number | null>(null);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  // Direct DOM refs for 60fps zero-lag breathing animation
  const saffronAuraRef = useRef<HTMLDivElement | null>(null);
  const lotusAuraRef = useRef<HTMLDivElement | null>(null);
  const dialWrapRef = useRef<HTMLDivElement | null>(null);
  const breathBarRef = useRef<HTMLDivElement | null>(null);
  const lastPhaseRef = useRef<BreathPhaseKey>("inhale");

  const count = hydrated ? jaap % 108 : 0;
  const mala = hydrated ? rounds : 0;
  const total = hydrated ? rounds * 108 + count : 0;
  const dashOffset = CIRCUMFERENCE * (1 - count / 108);

  const totalSec = selectedMinutes * 60;
  const elapsedSec = Math.max(0, totalSec - remainingSec);
  const dhyanPct = totalSec > 0 ? Math.min(1, elapsedSec / totalSec) : 0;
  const dhyanDashOffset = CIRCUMFERENCE * (1 - dhyanPct);
  const breathActive = mode === "dhyan" && breathGuide && running;

  useEffect(() => {
    if (!breathActive) {
      if (saffronAuraRef.current) {
        saffronAuraRef.current.style.opacity = running ? "0.46" : "0.26";
        saffronAuraRef.current.style.transform = "scale(0.95)";
      }
      if (lotusAuraRef.current) {
        lotusAuraRef.current.style.opacity = "0";
        lotusAuraRef.current.style.transform = "scale(0.92)";
      }
      if (dialWrapRef.current) {
        dialWrapRef.current.style.transform = "scale(1)";
      }
      if (breathBarRef.current) {
        breathBarRef.current.style.width = "10%";
      }
      lastPhaseRef.current = "inhale";
      setBreathPhase("inhale");
      return;
    }

    const startedAt = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const f = computeBreathFrame(now - startedAt);
      if (f.phase !== lastPhaseRef.current) {
        lastPhaseRef.current = f.phase;
        setBreathPhase(f.phase);
      }

      const auraScale = (0.88 + f.level * 0.22).toFixed(4);
      const baseOp = 0.22 + f.level * 0.42;

      if (saffronAuraRef.current) {
        saffronAuraRef.current.style.opacity = (baseOp * (1 - f.exhaleBlend * 0.78)).toFixed(3);
        saffronAuraRef.current.style.transform = `scale(${auraScale})`;
      }
      if (lotusAuraRef.current) {
        lotusAuraRef.current.style.opacity = (baseOp * f.exhaleBlend * 0.92).toFixed(3);
        lotusAuraRef.current.style.transform = `scale(${auraScale})`;
      }
      if (dialWrapRef.current) {
        dialWrapRef.current.style.transform = `scale(${(0.975 + f.level * 0.048).toFixed(4)})`;
      }
      if (breathBarRef.current) {
        breathBarRef.current.style.width = `${Math.max(8, Math.round(f.level * 100))}%`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [breathActive, mode, running]);

  useEffect(() => {
    if (mode !== "dhyan") {
      stopDhyanAmbient();
      return;
    }
    if (running && ambientSound !== "none") {
      startDhyanAmbient(ambientSound, ambientVolume);
    } else {
      stopDhyanAmbient();
    }
  }, [mode, running, ambientSound]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    updateDhyanAmbientVolume(ambientVolume);
  }, [ambientVolume]);

  useEffect(() => () => stopDhyanAmbient(), []);

  useEffect(() => {
    if (mode !== "mala") return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, button, a")) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        tap();
        setTapSeq((s) => s + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, tap]);

  useEffect(() => {
    if (!confirmReset) return;
    const t = window.setTimeout(() => setConfirmReset(false), 3000);
    return () => window.clearTimeout(t);
  }, [confirmReset]);

  useEffect(() => {
    if (!running) {
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => undefined);
        wakeLockRef.current = null;
      }
      return;
    }
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
    };
    if (nav.wakeLock) {
      void nav.wakeLock
        .request("screen")
        .then((sentinel) => {
          wakeLockRef.current = sentinel;
        })
        .catch(() => undefined);
    }
    return () => {
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => undefined);
        wakeLockRef.current = null;
      }
    };
  }, [running]);

  useEffect(() => {
    if (!running) {
      endAtRef.current = null;
      return;
    }
    endAtRef.current = Date.now() + remainingSec * 1000;
    const id = window.setInterval(() => {
      if (!endAtRef.current) return;
      const left = Math.ceil((endAtRef.current - Date.now()) / 1000);
      if (left <= 0) {
        window.clearInterval(id);
        endAtRef.current = null;
        setRemainingSec(0);
        setRunning(false);
        setCompleted(true);
        recordDhyan(selectedMinutes);
        if (bellEnabled) playTempleBell(2);
        navigator.vibrate?.([90, 60, 120, 60, 140]);
      } else {
        setRemainingSec(left);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [running, selectedMinutes, bellEnabled, recordDhyan]); // eslint-disable-line react-hooks/exhaustive-deps

  const choosePreset = (minutes: number) => {
    setRunning(false);
    setCompleted(false);
    setSelectedMinutes(minutes);
    setRemainingSec(minutes * 60);
  };

  const toggleRun = () => {
    if (running) {
      setRunning(false);
      return;
    }
    if (remainingSec <= 0) {
      setRemainingSec(selectedMinutes * 60);
    }
    setCompleted(false);
    if (bellEnabled && elapsedSec === 0) playTempleBell(1);
    setRunning(true);
  };

  const resetTimer = () => {
    setRunning(false);
    setCompleted(false);
    setRemainingSec(selectedMinutes * 60);
  };

  const handleMalaTap = () => {
    const nextIdx = Math.min(107, count);
    const bead = MALA_BEADS[nextIdx] ?? MALA_BEADS[0]!;
    const echoWord =
      (jaapConfig.malaHeading || DEFAULT_JAAP_CONFIG.malaHeading).trim().split(/\s+/)[0] || "विष्णु";
    const echoId = Date.now() + Math.random();
    const finishing = count + 1 >= 108;

    tap();
    setConfirmReset(false);
    setTapSeq((s) => s + 1);
    setTapPulse(true);
    setMantraEchoes((prev) => [
      ...prev.slice(-5),
      { id: echoId, leftPct: bead.x, topPct: bead.y, word: echoWord },
    ]);
    window.setTimeout(() => {
      setMantraEchoes((prev) => prev.filter((item) => item.id !== echoId));
    }, 850);

    if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
    tapTimerRef.current = window.setTimeout(() => setTapPulse(false), 180);
    navigator.vibrate?.(finishing ? [24, 40, 24] : 12);
  };

  const handleSelectAmbientSound = (id: DhyanSoundId) => {
    setAmbientSound(id);
    if (!running && mode === "dhyan") {
      if (id === "none") {
        stopDhyanAmbient();
      } else {
        startDhyanAmbient(id, ambientVolume);
        window.setTimeout(() => {
          if (!running) stopDhyanAmbient();
        }, 1600);
      }
    }
  };

  const stripDecor = (s: string) => s.replace(/^[॥|\s]+|[॥|\s]+$/g, "");
  const malaHeading = stripDecor(jaapConfig.malaHeading || DEFAULT_JAAP_CONFIG.malaHeading);
  const dhyanHeading = stripDecor(jaapConfig.dhyanHeading || DEFAULT_JAAP_CONFIG.dhyanHeading);

  return (
    <main className="fade-up mx-auto flex h-full w-full max-w-lg flex-col justify-between gap-2 overflow-hidden px-3 pt-2 pb-1.5 sm:max-w-xl sm:gap-2.5 sm:px-4 md:max-w-2xl md:px-5 lg:max-w-3xl lg:px-6">
      {/* Subtle Developer Quick Edit Form (No Bulky Page Header) */}
      {adminPin && (editingJaap || jaapStatus) ? (
        <div className="shrink-0">
          {jaapStatus ? (
            <p className="mb-1 text-center text-[11px] font-medium text-good">{jaapStatus}</p>
          ) : null}
          {editingJaap ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setJaapBusy(true);
                const focusMantrasNext = draftFocusLine
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean);
                const next: JaapConfig = {
                  malaBadge: draftJaap.malaBadge.trim() || DEFAULT_JAAP_CONFIG.malaBadge,
                  malaHeading: draftJaap.malaHeading.trim() || DEFAULT_JAAP_CONFIG.malaHeading,
                  malaHint: draftJaap.malaHint.trim() || DEFAULT_JAAP_CONFIG.malaHint,
                  dhyanBadge: draftJaap.dhyanBadge.trim() || DEFAULT_JAAP_CONFIG.dhyanBadge,
                  dhyanHeading: draftJaap.dhyanHeading.trim() || DEFAULT_JAAP_CONFIG.dhyanHeading,
                  focusMantras:
                    focusMantrasNext.length > 0
                      ? focusMantrasNext
                      : DEFAULT_JAAP_CONFIG.focusMantras,
                };
                void commitOrStageChange(
                  {
                    kind: "site_config",
                    configKey: JAAP_CONFIG_KEY,
                    payload: next,
                    sectionLabel: "जाप व ध्यान सेटिंग्स",
                    previous: jaapConfig,
                    summary: "जाप व ध्यान शीर्षक/मंत्र संपादन",
                  },
                  { adminPin, approvePin },
                )
                  .then((res) => {
                    if (!res.staged) setJaapConfig(next);
                    setJaapStatus(res.message);
                    setEditingJaap(false);
                  })
                  .catch((err) => {
                    setJaapStatus(err instanceof Error ? err.message : "सहेजने में त्रुटि हुई।");
                  })
                  .finally(() => setJaapBusy(false));
              }}
              className="card-elevated space-y-2 p-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={draftJaap.malaHeading}
                  onChange={(e) => setDraftJaap({ ...draftJaap, malaHeading: e.target.value })}
                  placeholder="जाप मुख्य मंत्र"
                  className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-fg ring-1 ring-line outline-none"
                />
                <input
                  value={draftJaap.dhyanHeading}
                  onChange={(e) => setDraftJaap({ ...draftJaap, dhyanHeading: e.target.value })}
                  placeholder="ध्यान शीर्षक"
                  className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-fg ring-1 ring-line outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingJaap(false)}
                  className="rounded-full bg-surface-2 px-3 py-1.5 text-muted"
                >
                  बंद करें
                </button>
                <button
                  type="submit"
                  disabled={jaapBusy}
                  className="rounded-full bg-accent px-4 py-1.5 font-medium text-accent-fg"
                >
                  {jaapBusy ? "सहेज रहे हैं…" : "सहेजें"}
                </button>
              </div>
            </form>
          ) : null}
        </div>
      ) : null}

      {mode === "mala" ? (
        /* Uncluttered Large-Center 108-Bead Sacred Mala */
        <section
          key="mala"
          aria-label="जाप माला खंड"
          className="jaap-stage-enter relative flex min-h-0 flex-1 flex-col items-center justify-between gap-2"
        >
          {/* Seamless Edge-to-Edge 108-Bead Spatial Sanctuary */}
          <div
            onClick={handleMalaTap}
            className="relative flex min-h-0 w-full flex-1 cursor-pointer select-none flex-col items-center justify-center overflow-hidden rounded-[2.25rem] bg-[radial-gradient(ellipse_85%_80%_at_50%_46%,color-mix(in_srgb,var(--color-surface)_76%,transparent)_0%,transparent_100%)] px-3 py-2"
          >
            <img
              src="/images/jaap-himalaya-bg.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 size-full object-cover object-center opacity-34 dark:opacity-40"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-surface/55 via-surface/35 to-gold/12"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(242,193,90,0.18),transparent_60%)]"
            />

            {adminPin ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!editingJaap) {
                    setDraftJaap(jaapConfig);
                    setDraftFocusLine(jaapConfig.focusMantras.join(", "));
                    setJaapStatus("");
                  }
                  setEditingJaap((v) => !v);
                }}
                aria-label="जाप शीर्षक एडिट"
                className="absolute top-3.5 right-3.5 z-20 grid size-8 place-items-center rounded-full border border-gold/35 bg-surface/80 text-accent backdrop-blur-md hover:bg-surface"
              >
                <Pencil className="size-3.5" />
              </button>
            ) : null}

            {/* Floating Tap Ripple Ring */}
            {tapSeq > 0 ? (
              <span
                key={tapSeq}
                aria-hidden="true"
                className="jaap-tap-ripple pointer-events-none absolute size-[min(78vw,48dvh,332px)] rounded-full border-2 border-gold/65 sm:size-[360px] md:size-[400px]"
              />
            ) : null}

            {/* Expanded 108-Bead Sacred Mala Ring + Floating Mantra Echoes */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleMalaTap();
              }}
              aria-label={`जाप ${count}, माला पूरी ${mala}`}
              className="relative grid size-[min(80vw,49dvh,340px)] place-items-center rounded-full transition-transform duration-150 ease-out active:scale-[0.97] sm:size-[365px] md:size-[min(48vw,48dvh,405px)] lg:size-[min(42vw,50dvh,425px)]"
            >
              <svg viewBox="0 0 100 100" className="size-full overflow-visible" aria-hidden="true">
                <defs>
                  <linearGradient id="malaRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#ec7636" />
                    <stop offset="55%" stopColor="#f2c15a" />
                    <stop offset="100%" stopColor="#ffe18c" />
                  </linearGradient>
                  <radialGradient id="beadLit" cx="35%" cy="30%">
                    <stop offset="0%" stopColor="#ffeaa6" />
                    <stop offset="55%" stopColor="#ec7636" />
                    <stop offset="100%" stopColor="#8f3210" />
                  </radialGradient>
                  <radialGradient id="beadIdle" cx="35%" cy="30%">
                    <stop offset="0%" stopColor="#b08b6f" />
                    <stop offset="100%" stopColor="#4c3324" />
                  </radialGradient>
                </defs>

                <circle
                  cx="50"
                  cy="50"
                  r="44.2"
                  fill="none"
                  strokeWidth="0.45"
                  className="stroke-gold/35"
                />

                <circle
                  cx="50"
                  cy="50"
                  r="38.5"
                  fill="none"
                  strokeWidth="0.9"
                  stroke="url(#malaRingGrad)"
                  strokeLinecap="round"
                  strokeDasharray={CIRCUMFERENCE * (38.5 / 42)}
                  strokeDashoffset={dashOffset * (38.5 / 42)}
                  transform="rotate(90 50 50)"
                  className="opacity-70 transition-[stroke-dashoffset] duration-200 ease-out"
                />

                {MALA_BEADS.map((b) => {
                  const isLit = b.idx < count;
                  const isCurrent = b.idx === count && count > 0;
                  return (
                    <g key={b.idx}>
                      {isCurrent ? (
                        <circle
                          cx={b.x}
                          cy={b.y}
                          r="2.4"
                          className="animate-pulse fill-gold/35"
                        />
                      ) : null}
                      <circle
                        cx={b.x}
                        cy={b.y}
                        r={isCurrent ? "1.35" : isLit ? "1.1" : "0.95"}
                        fill={isLit || isCurrent ? "url(#beadLit)" : "url(#beadIdle)"}
                        opacity={isLit || isCurrent ? 1 : 0.48}
                      />
                    </g>
                  );
                })}

                <g>
                  <path
                    d="M 48.8 95.8 L 51.2 95.8 L 52.3 101.2 L 47.7 101.2 Z"
                    fill="#c83724"
                    opacity="0.92"
                  />
                  <circle
                    cx="50"
                    cy="94.2"
                    r="2.45"
                    fill="url(#beadLit)"
                    stroke="#ffd984"
                    strokeWidth="0.45"
                  />
                </g>
              </svg>

              {/* Floating Mantra Echoes */}
              {mantraEchoes.map((echo) => (
                <span
                  key={echo.id}
                  aria-hidden="true"
                  className="mantra-float-echo pointer-events-none absolute z-20 font-serif text-base font-bold text-[#ffd678] drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)] sm:text-lg"
                  style={{
                    left: `${echo.leftPct}%`,
                    top: `${echo.topPct}%`,
                  }}
                >
                  {echo.word}
                </span>
              ))}

              {/* Large Centered Frosted Sanctuary Medallion with Title Inside */}
              <span
                className={`absolute top-1/2 left-1/2 z-10 grid size-[65%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border bg-surface/82 shadow-[0_22px_50px_-14px_rgba(32,14,5,0.45),inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-2xl transition-all duration-150 ${
                  tapPulse
                    ? "scale-[1.02] border-gold/90 ring-4 ring-gold/25"
                    : "border-gold/40"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-3 rounded-full bg-[radial-gradient(circle_at_50%_30%,color-mix(in_srgb,var(--color-gold)_16%,transparent),transparent_68%)]"
                />
                <span className="relative flex flex-col items-center px-3 text-center">
                  <span className="font-serif text-xs font-semibold tracking-wide text-accent sm:text-sm">
                    ॥ {malaHeading} ॥
                  </span>
                  <span className="mt-1 font-serif text-[clamp(2.9rem,10.5vw,4.6rem)] font-bold leading-none tabular-nums text-fg">
                    {count}
                  </span>
                  <span className="mt-1 text-xs font-semibold tabular-nums text-muted sm:text-sm">
                    / 108 · माला {mala}
                  </span>
                </span>
              </span>
            </button>

            {/* Docked Floating Glass Stats Trigger (आंकड़े) */}
            <div className="relative z-20 mt-2 flex items-center justify-center">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMalaStatsOpen((v) => !v);
                }}
                aria-expanded={malaStatsOpen}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold backdrop-blur-md transition-all active:scale-95 ${
                  malaStatsOpen
                    ? "bg-accent text-accent-fg shadow-sm"
                    : "border border-gold/35 bg-surface/85 text-fg hover:bg-surface"
                }`}
              >
                <BarChart3 className="size-3.5" />
                <span>आंकड़े</span>
              </button>
            </div>
          </div>

          {/* Expandable Jaap Stats Sheet */}
          {malaStatsOpen ? (
            <div className="w-full shrink-0 rounded-2xl border border-gold/30 bg-surface/95 p-3 shadow-lg backdrop-blur-xl">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-surface-2/75 px-2 py-2">
                  <p className="text-[10px] font-medium text-muted">कुल जाप</p>
                  <p className="mt-0.5 font-serif text-lg font-bold tabular-nums text-fg">
                    {total}
                  </p>
                </div>
                <div className="rounded-xl bg-surface-2/75 px-2 py-2">
                  <p className="text-[10px] font-medium text-muted">पूर्ण मालाएँ</p>
                  <p className="mt-0.5 font-serif text-lg font-bold tabular-nums text-accent">
                    {mala}
                  </p>
                </div>
                <div className="rounded-xl bg-surface-2/75 px-2 py-2">
                  <p className="text-[10px] font-medium text-muted">वर्तमान माला</p>
                  <p className="mt-0.5 font-serif text-lg font-bold tabular-nums text-gold">
                    {count}/108
                  </p>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-line/50 pt-2">
                <button
                  type="button"
                  disabled={count === 0 && mala === 0}
                  onClick={() => {
                    undoTap();
                    setConfirmReset(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1 text-[11px] font-medium text-muted hover:text-fg disabled:opacity-40"
                >
                  <Undo2 className="size-3" />
                  <span>1 मनका वापस</span>
                </button>
                <button
                  type="button"
                  disabled={count === 0 && mala === 0}
                  onClick={() => {
                    if (!confirmReset) {
                      setConfirmReset(true);
                      return;
                    }
                    resetJaap();
                    setConfirmReset(false);
                  }}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium disabled:opacity-40 ${
                    confirmReset ? "bg-bad/18 text-bad" : "bg-surface-2 text-muted hover:text-fg"
                  }`}
                >
                  <RotateCcw className="size-3" />
                  <span>{confirmReset ? "पक्का रीसेट?" : "रीसेट करें"}</span>
                </button>
              </div>
            </div>
          ) : null}
        </section>
      ) : (
        /* Simplified Open Dhyan Sanctum */
        <section
          key="dhyan"
          aria-label="ध्यान साधना खंड"
          className="jaap-stage-enter relative flex min-h-0 flex-1 flex-col items-center justify-between gap-2"
        >
          {/* Seamless Edge-to-Edge Dhyan Sanctuary (Presets + Dial Integrated Cleanly) */}
          <div className="relative flex min-h-0 w-full flex-1 flex-col items-center justify-between overflow-hidden rounded-[2.25rem] bg-[radial-gradient(ellipse_85%_80%_at_50%_48%,color-mix(in_srgb,var(--color-surface)_72%,transparent)_0%,transparent_100%)] px-2 py-2">
            <img
              src="/images/jaap-himalaya-bg.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 size-full object-cover object-center opacity-32 dark:opacity-38"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-surface/60 via-surface/40 to-gold/12"
            />
            <div
              ref={saffronAuraRef}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-1/2 size-[min(70vw,38dvh,300px)] -translate-x-1/2 -translate-y-1/2 rounded-full will-change-transform md:size-[360px]"
              style={{
                opacity: running ? 0.46 : 0.26,
                background:
                  "radial-gradient(circle, rgba(236,118,54,0.36) 0%, rgba(242,193,90,0.20) 48%, transparent 72%)",
              }}
            />
            <div
              ref={lotusAuraRef}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-1/2 size-[min(70vw,38dvh,300px)] -translate-x-1/2 -translate-y-1/2 rounded-full will-change-transform md:size-[360px]"
              style={{
                opacity: 0,
                background:
                  "radial-gradient(circle, rgba(242,193,90,0.40) 0%, rgba(236,118,54,0.22) 48%, transparent 72%)",
              }}
            />

            {/* Integrated Minimal Duration Bar Inside Top of Center Sanctum */}
            <div className="relative z-10 flex w-full items-center justify-center gap-2">
              <div className="inline-flex rounded-full border border-gold/25 bg-surface/80 p-1 backdrop-blur-md">
                {DHYAN_PRESETS.map((p) => {
                  const on = selectedMinutes === p.minutes;
                  return (
                    <button
                      key={p.minutes}
                      type="button"
                      disabled={running}
                      onClick={() => choosePreset(p.minutes)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition-all active:scale-95 disabled:opacity-60 sm:px-3.5 ${
                        on
                          ? "bg-gradient-to-r from-[#e57235] to-[#b83f16] text-white shadow-xs"
                          : "text-muted hover:text-fg"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
              {adminPin ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!editingJaap) {
                      setDraftJaap(jaapConfig);
                      setDraftFocusLine(jaapConfig.focusMantras.join(", "));
                      setJaapStatus("");
                    }
                    setEditingJaap((v) => !v);
                  }}
                  aria-label="ध्यान शीर्षक एडिट"
                  className="grid size-8 shrink-0 place-items-center rounded-full border border-gold/35 bg-surface/80 text-accent backdrop-blur-md"
                >
                  <Pencil className="size-3.5" />
                </button>
              ) : null}
            </div>

            {/* Large Center Breathing Clock Dial (Tap Dial to Play/Pause) */}
            <div className="relative z-10 my-auto flex flex-col items-center justify-center">
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -inset-6 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-gold)_22%,transparent)_0%,transparent_70%)] transition-opacity duration-700 ${
                  running ? "opacity-100 animate-pulse" : "opacity-45"
                }`}
              />
              <button
                type="button"
                ref={dialWrapRef as unknown as React.RefObject<HTMLButtonElement>}
                onClick={() => {
                  setSoundDrawerOpen(false);
                  toggleRun();
                }}
                aria-label={running ? "ध्यान सत्र विराम दें" : "ध्यान सत्र प्रारंभ करें"}
                className={`relative grid size-[min(68vw,38dvh,292px)] cursor-pointer select-none place-items-center rounded-full border bg-gradient-to-b from-surface/95 via-surface/90 to-surface-2/90 shadow-[0_24px_54px_-16px_rgba(76,38,14,0.42),inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-2xl transition-all active:scale-[0.985] will-change-transform sm:size-[305px] md:size-[min(44vw,44dvh,345px)] ${
                  running ? "border-gold/80 ring-4 ring-accent/22" : "border-gold/40 hover:border-gold/65"
                }`}
              >
                <svg viewBox="0 0 100 100" className="size-[94%]" aria-hidden="true">
                  <defs>
                    <linearGradient id="dhyanRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#ec7636" />
                      <stop offset="55%" stopColor="#f2c15a" />
                      <stop offset="100%" stopColor="#ffd678" />
                    </linearGradient>
                  </defs>
                  <circle cx="50" cy="50" r="42" fill="none" strokeWidth="2.8" className="stroke-surface-2" />
                  <circle
                    cx="50"
                    cy="50"
                    r="36"
                    fill="none"
                    strokeWidth="0.65"
                    strokeDasharray="1.6 3.6"
                    className={`origin-center stroke-gold/40 ${running ? "animate-[spin_42s_linear_infinite]" : ""}`}
                  />
                  {DIAL_TICKS.map((deg) => (
                    <line
                      key={deg}
                      x1="50"
                      y1="5.2"
                      x2="50"
                      y2="7"
                      strokeWidth={deg % 90 === 0 ? "1.35" : "0.75"}
                      strokeLinecap="round"
                      className={deg % 90 === 0 ? "stroke-gold/80" : "stroke-muted/35"}
                      transform={`rotate(${deg} 50 50)`}
                    />
                  ))}
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    strokeWidth="4.4"
                    strokeLinecap="round"
                    stroke="url(#dhyanRingGrad)"
                    strokeDasharray={CIRCUMFERENCE}
                    strokeDashoffset={dhyanDashOffset}
                    transform="rotate(-90 50 50)"
                    className="transition-[stroke-dashoffset] duration-300 ease-linear"
                  />
                </svg>

                <div className="absolute flex flex-col items-center px-3 text-center">
                  <span className="font-serif text-xs font-semibold text-accent sm:text-sm">
                    ॥ {dhyanHeading} ॥
                  </span>
                  <span className="mt-1 font-serif text-[clamp(2.4rem,9vw,3.9rem)] font-bold leading-none tabular-nums text-fg">
                    {formatClock(remainingSec)}
                  </span>

                  {breathActive ? (
                    <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-accent/15 px-3 py-0.5 text-[11px] font-semibold text-accent ring-1 ring-accent/35">
                      <Wind className="size-3" />
                      <span>{BREATH_PHASE_COPY[breathPhase]}</span>
                    </span>
                  ) : completed ? (
                    <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-good/16 px-3 py-0.5 text-[11px] font-semibold text-good">
                      <CheckCircle2 className="size-3" />
                      <span>पूर्ण · निवण प्रणाम</span>
                    </span>
                  ) : (
                    <span className="mt-2 rounded-full bg-surface-2/85 px-3 py-0.5 text-[11px] text-muted">
                      {running ? "विराम हेतु स्पर्श करें" : `${selectedMinutes} मिनट · स्पर्श से प्रारंभ`}
                    </span>
                  )}
                </div>
              </button>

              {breathGuide ? (
                <div className="mt-2.5 flex w-56 items-center gap-2 sm:w-64">
                  <span className="text-[11px] font-medium text-muted">श्वास</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2/80 ring-1 ring-line/40">
                    <div
                      ref={breathBarRef}
                      className="h-full rounded-full bg-gradient-to-r from-[#ec7636] via-[#f2c15a] to-[#ffd678]"
                      style={{ width: running ? "40%" : "10%" }}
                    />
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* Expandable Dhyan Stats Sheet */}
          {dhyanStatsOpen ? (
            <div className="grid w-full shrink-0 grid-cols-3 gap-2 rounded-2xl border border-gold/30 bg-surface/95 p-3 text-center shadow-lg backdrop-blur-xl">
              <div className="rounded-xl bg-surface-2/75 px-2 py-2">
                <p className="text-[10px] font-medium text-muted">पूर्ण सत्र</p>
                <p className="mt-0.5 font-serif text-lg font-bold tabular-nums text-fg">
                  {hydrated ? dhyanSessions : 0}
                </p>
              </div>
              <div className="rounded-xl bg-surface-2/75 px-2 py-2">
                <p className="text-[10px] font-medium text-muted">कुल मिनट</p>
                <p className="mt-0.5 font-serif text-lg font-bold tabular-nums text-accent">
                  {hydrated ? dhyanMinutes : 0}
                </p>
              </div>
              <div className="rounded-xl bg-surface-2/75 px-2 py-2">
                <p className="text-[10px] font-medium text-muted">वर्तमान अवधि</p>
                <p className="mt-0.5 font-serif text-lg font-bold tabular-nums text-gold">
                  {selectedMinutes} मि
                </p>
              </div>
            </div>
          ) : null}

          {/* Popup Ambient Sound Tray right above Circular Action Dock */}
          {soundDrawerOpen ? (
            <div className="w-full shrink-0 space-y-2 rounded-2xl border border-gold/30 bg-surface/95 p-3 shadow-lg backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {DHYAN_SOUND_OPTIONS.map((opt) => {
                  const active = ambientSound === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectAmbientSound(opt.id)}
                      className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all active:scale-95 ${
                        active
                          ? "bg-gold text-[#1e1209] shadow-xs"
                          : "bg-surface-2/75 text-fg/85 hover:text-fg"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {ambientSound !== "none" ? (
                <div className="space-y-1.5 border-t border-line/50 pt-2">
                  <p className="text-center text-[11px] text-gold">
                    {DHYAN_SOUND_OPTIONS.find((o) => o.id === ambientSound)?.hint}
                  </p>
                  <div className="flex items-center gap-2 px-1">
                    <Volume2 className="size-3.5 text-gold" />
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={ambientVolume}
                      aria-label="ध्यान ध्वनि स्तर"
                      onChange={(e) => setAmbientVolume(Number(e.target.value))}
                      className="h-1.5 flex-1 cursor-pointer accent-[var(--color-gold)]"
                    />
                    <span className="w-9 text-right text-[11px] font-semibold tabular-nums text-muted">
                      {Math.round(ambientVolume * 100)}%
                    </span>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Circular Glass Pill Action Dock (Bell · Start · Breath · Sound · Reset) */}
          <div className="inline-flex shrink-0 flex-wrap items-center justify-center gap-1 rounded-full border border-gold/25 bg-surface/95 p-1.5 shadow-[0_14px_30px_-12px_rgba(0,0,0,0.45)] backdrop-blur-xl">
            <button
              type="button"
              onClick={() => setBellEnabled((v) => !v)}
              aria-label={bellEnabled ? "मंदिर घंटी बंद करें" : "मंदिर घंटी चालू करें"}
              aria-pressed={bellEnabled}
              className={`inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition-colors active:scale-95 ${
                bellEnabled ? "bg-gold/18 text-gold" : "text-muted hover:text-fg"
              }`}
            >
              {bellEnabled ? <Bell className="size-3.5" /> : <BellOff className="size-3.5" />}
              <span className="hidden sm:inline">घंटी</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSoundDrawerOpen(false);
                toggleRun();
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#e57235] to-[#b83f16] px-4 text-xs font-semibold text-white shadow-md ring-1 ring-gold/40 transition-transform active:scale-95 sm:px-5 sm:text-sm"
            >
              {running ? <Pause className="size-3.5" /> : <Play className="size-3.5 fill-current" />}
              <span>
                {running
                  ? "विराम"
                  : elapsedSec > 0 && remainingSec > 0
                    ? "जारी रखें"
                    : "प्रारंभ"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setBreathGuide((v) => !v)}
              aria-label={breathGuide ? "श्वास गाइड बंद करें" : "श्वास गाइड चालू करें"}
              aria-pressed={breathGuide}
              className={`inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition-colors active:scale-95 ${
                breathGuide ? "bg-accent/16 text-accent" : "text-muted hover:text-fg"
              }`}
            >
              <Wind className="size-3.5" />
              <span>श्वास</span>
            </button>

            <button
              type="button"
              onClick={() => setSoundDrawerOpen((v) => !v)}
              aria-expanded={soundDrawerOpen}
              aria-label="ध्वनि चुनें"
              className={`inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition-colors active:scale-95 ${
                soundDrawerOpen || ambientSound !== "none"
                  ? "bg-gold/18 text-gold"
                  : "text-muted hover:text-fg"
              }`}
            >
              <Volume2 className="size-3.5" />
              <span>ध्वनि</span>
            </button>

            <button
              type="button"
              onClick={() => setDhyanStatsOpen((v) => !v)}
              aria-expanded={dhyanStatsOpen}
              aria-label="ध्यान आंकड़े देखें"
              title="आंकड़े"
              className={`grid size-9 shrink-0 place-items-center rounded-full transition-colors active:scale-95 ${
                dhyanStatsOpen
                  ? "bg-accent/18 text-accent"
                  : "text-muted hover:bg-surface-2 hover:text-fg"
              }`}
            >
              <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 19v-6" />
                <path d="M12 19V5" />
                <path d="M19 19v-9" />
              </svg>
            </button>

            <button
              type="button"
              onClick={resetTimer}
              disabled={!running && elapsedSec === 0 && !completed}
              aria-label="टाइमर रीसेट करें"
              title="रीसेट"
              className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-fg active:scale-95 disabled:opacity-35"
            >
              <RotateCcw className="size-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* Compact Circular Glass Pill Mode Switcher */}
      <nav aria-label="जाप और ध्यान चयन" className="mx-auto flex w-full shrink-0 justify-center pt-1">
        <div className="glass-switcher relative inline-grid grid-cols-2 gap-1 rounded-full border border-gold/25 p-1 shadow-[0_10px_28px_-10px_rgba(0,0,0,0.38)] backdrop-blur-2xl">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.375rem)] rounded-full bg-gradient-to-r from-[#e57235]/90 to-[#c44a18]/90 shadow-[0_6px_16px_-4px_rgba(200,75,23,0.45),inset_0_1px_0_rgba(255,255,255,0.38)] backdrop-blur-sm ring-1 ring-white/40 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform"
            style={{
              transform:
                mode === "dhyan" ? "translateX(calc(100% + 0.25rem))" : "translateX(0)",
            }}
          />
          <button
            type="button"
            onClick={() => setMode("mala")}
            aria-pressed={mode === "mala"}
            className={`relative z-10 inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors duration-200 active:scale-[0.98] sm:px-5 sm:text-sm ${
              mode === "mala" ? "text-white" : "text-fg/80 hover:text-fg"
            }`}
          >
            <Sparkles className="size-3.5 shrink-0" />
            <span className="whitespace-nowrap font-serif">जाप माला</span>
          </button>

          <button
            type="button"
            onClick={() => setMode("dhyan")}
            aria-pressed={mode === "dhyan"}
            className={`relative z-10 inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors duration-200 active:scale-[0.98] sm:px-5 sm:text-sm ${
              mode === "dhyan" ? "text-white" : "text-fg/80 hover:text-fg"
            }`}
          >
            <Clock className="size-3.5 shrink-0" />
            <span className="whitespace-nowrap font-serif">ध्यान साधना</span>
            {running ? (
              <span className="size-1.5 animate-pulse rounded-full bg-[#ffd67a]" aria-hidden="true" />
            ) : null}
          </button>
        </div>
      </nav>
    </main>
  );
}

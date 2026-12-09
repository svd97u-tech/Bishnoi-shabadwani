import { createFileRoute } from "@tanstack/react-router";
import {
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
  VolumeX,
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

const FOCUS_MANTRAS = ["मौन ध्यान (निःशब्द)", "विष्णु विष्णु"] as const;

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

  const focusMantras: readonly string[] =
    jaapConfig.focusMantras.length > 0 ? jaapConfig.focusMantras : FOCUS_MANTRAS;
  const [focusMantra, setFocusMantra] = useState<string>(focusMantras[0] ?? FOCUS_MANTRAS[0]);

  useEffect(() => {
    if (!focusMantras.includes(focusMantra)) {
      setFocusMantra(focusMantras[0] ?? FOCUS_MANTRAS[0]);
    }
  }, [focusMantras, focusMantra]);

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

  const malaPct = Math.round((count / 108) * 100);

  return (
    <main className="fade-up mx-auto flex h-full w-full max-w-lg flex-col justify-between gap-2 overflow-hidden px-3 pt-2 pb-1.5 sm:max-w-xl sm:gap-3 sm:px-4 sm:pt-3 md:max-w-2xl md:gap-3.5 md:px-5 lg:max-w-3xl lg:px-6">
      {/* Mode-Aware Prominent Header: Interactive Jaap Header vs Modern 2026 Dhyan Header */}
      {mode === "mala" ? (
        <header
          aria-label="जाप माला शीर्षक"
          className={`relative shrink-0 overflow-hidden rounded-[1.65rem] border bg-gradient-to-br from-[#943915] via-[#6e270d] to-[#421506] px-4 py-3.5 text-[#fff6ea] shadow-[0_18px_38px_-16px_rgba(76,25,8,0.58)] transition-all duration-200 sm:px-6 sm:py-4 md:px-7 md:py-5 ${
            tapPulse ? "border-gold/80 ring-2 ring-gold/30" : "border-gold/40"
          }`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-2 -bottom-5 select-none font-serif text-8xl leading-none text-gold/12 md:text-9xl"
          >
            ॐ
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 -left-10 size-40 rounded-full bg-gold/12 blur-2xl"
          />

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
              aria-label="जाप शीर्षक एडिट"
              className="absolute top-3.5 right-3.5 z-10 grid size-8 place-items-center rounded-full border border-gold/40 bg-white/12 text-[#ffd984] backdrop-blur-sm hover:bg-white/20"
            >
              <Pencil className="size-3.5" />
            </button>
          ) : null}

          <div className="relative space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/14 px-3.5 py-1 text-xs font-semibold text-[#ffd984] ring-1 ring-white/20 backdrop-blur-sm sm:text-sm">
                <Sparkles className="size-3.5" />
                <span>{jaapConfig.malaBadge}</span>
              </span>
              <span className="rounded-full bg-black/28 px-3 py-1 text-[11px] font-semibold tabular-nums text-[#ffe4a8] ring-1 ring-white/12 sm:text-xs">
                {count} / 108 मनके · {malaPct}%
              </span>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <h1 className="font-serif text-3xl font-bold tracking-tight text-white drop-shadow-xs sm:text-4xl">
                  {jaapConfig.malaHeading || DEFAULT_JAAP_CONFIG.malaHeading}
                </h1>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:min-w-[260px] md:min-w-[300px]">
                <button
                  type="button"
                  onClick={handleMalaTap}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-black/25 px-3.5 py-2 text-left ring-1 ring-white/15 transition-all hover:bg-black/32 active:scale-[0.97]"
                >
                  <span className="text-xs font-medium text-[#edd9c4]">पूर्ण माला</span>
                  <span className="font-serif text-xl font-bold leading-none tabular-nums text-[#ffd678] sm:text-2xl">
                    {mala}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleMalaTap}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-black/25 px-3.5 py-2 text-left ring-1 ring-white/15 transition-all hover:bg-black/32 active:scale-[0.97]"
                >
                  <span className="text-xs font-medium text-[#edd9c4]">कुल जाप</span>
                  <span className="font-serif text-xl font-bold leading-none tabular-nums text-white sm:text-2xl">
                    {total}
                  </span>
                </button>
              </div>
            </div>

            {/* Interactive Live Mala Progress Ribbon */}
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/30 ring-1 ring-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#ffd678] via-[#ec7636] to-[#ffe6a6] transition-all duration-200"
                style={{ width: `${Math.max(count > 0 ? 3 : 0, malaPct)}%` }}
              />
            </div>
          </div>
        </header>
      ) : (
        <header
          aria-label="ध्यान साधना शीर्षक"
          className={`relative shrink-0 overflow-hidden rounded-[1.65rem] border bg-gradient-to-br from-[#7c3213] via-[#5a220b] to-[#361306] px-4 py-3.5 text-[#fff6ea] shadow-[0_18px_38px_-16px_rgba(76,25,8,0.58)] transition-all duration-200 sm:px-6 sm:py-4 md:px-7 md:py-5 ${
            running ? "border-gold/80 ring-2 ring-gold/25" : "border-gold/40"
          }`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-3 -bottom-5 select-none font-serif text-8xl leading-none text-gold/12 md:text-9xl"
          >
            ॐ
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 -left-10 size-44 rounded-full bg-gold/14 blur-3xl"
          />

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
              className="absolute top-3.5 right-3.5 z-10 grid size-8 place-items-center rounded-full border border-gold/40 bg-white/12 text-[#ffd984] backdrop-blur-sm hover:bg-white/20"
            >
              <Pencil className="size-3.5" />
            </button>
          ) : null}

          <div className="relative space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/14 px-3.5 py-1 text-xs font-semibold text-[#ffd984] ring-1 ring-white/20 backdrop-blur-sm sm:text-sm">
                <Clock className="size-3.5" />
                <span>{jaapConfig.dhyanBadge}</span>
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ring-1 backdrop-blur-sm sm:text-xs ${
                  running
                    ? "bg-gold/22 text-[#ffe59e] ring-gold/50"
                    : "bg-black/28 text-[#edd9c4] ring-white/12"
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${
                    running ? "animate-pulse bg-[#ffd678]" : "bg-[#f2c15a]/70"
                  }`}
                />
                <span>{running ? "साधना सक्रिय" : `${selectedMinutes} मिनट सत्र`}</span>
              </span>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <h1 className="font-serif text-3xl font-bold tracking-tight text-white drop-shadow-xs sm:text-4xl">
                  {jaapConfig.dhyanHeading || DEFAULT_JAAP_CONFIG.dhyanHeading}
                </h1>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:min-w-[260px] md:min-w-[300px]">
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-black/25 px-3.5 py-2 ring-1 ring-white/15 backdrop-blur-sm">
                  <span className="text-xs font-medium text-[#edd9c4]">पूर्ण सत्र</span>
                  <span className="font-serif text-xl font-bold leading-none tabular-nums text-[#ffd678] sm:text-2xl">
                    {hydrated ? dhyanSessions : 0}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-black/25 px-3.5 py-2 ring-1 ring-white/15 backdrop-blur-sm">
                  <span className="text-xs font-medium text-[#edd9c4]">कुल मिनट</span>
                  <span className="font-serif text-xl font-bold leading-none tabular-nums text-white sm:text-2xl">
                    {hydrated ? dhyanMinutes : 0}
                  </span>
                </div>
              </div>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/30 ring-1 ring-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#ffd678] via-[#ec7636] to-[#ffe6a6] transition-all duration-300"
                style={{ width: `${Math.max(running ? 2 : 0, Math.round(dhyanPct * 100))}%` }}
              />
            </div>
          </div>
        </header>
      )}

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
                  value={draftJaap.malaBadge}
                  onChange={(e) => setDraftJaap({ ...draftJaap, malaBadge: e.target.value })}
                  placeholder="जाप बैज"
                  className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-fg ring-1 ring-line outline-none"
                />
                <input
                  value={draftJaap.malaHeading}
                  onChange={(e) => setDraftJaap({ ...draftJaap, malaHeading: e.target.value })}
                  placeholder="जाप मुख्य मंत्र"
                  className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-fg ring-1 ring-line outline-none"
                />
                <input
                  value={draftJaap.dhyanBadge}
                  onChange={(e) => setDraftJaap({ ...draftJaap, dhyanBadge: e.target.value })}
                  placeholder="ध्यान बैज"
                  className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-fg ring-1 ring-line outline-none"
                />
                <input
                  value={draftJaap.dhyanHeading}
                  onChange={(e) => setDraftJaap({ ...draftJaap, dhyanHeading: e.target.value })}
                  placeholder="ध्यान शीर्षक"
                  className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-fg ring-1 ring-line outline-none"
                />
              </div>
              <input
                value={draftFocusLine}
                onChange={(e) => setDraftFocusLine(e.target.value)}
                placeholder="ध्यान मंत्र (कौमा से अलग करें)"
                className="w-full rounded-lg bg-surface-2 px-2.5 py-1.5 text-fg ring-1 ring-line outline-none"
              />
              <div className="flex justify-end">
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
        /* Modern 108-Bead Sacred Interactive Mala Experience */
        <section
          key="mala"
          aria-label="जाप माला खंड"
          className="jaap-stage-enter flex min-h-0 flex-1 flex-col items-center justify-between gap-2 md:gap-3"
        >
          {/* Atmospheric Illuminated 108-Bead Sanctuary Card */}
          <div
            onClick={handleMalaTap}
            className="card-elevated relative flex min-h-0 w-full flex-1 cursor-pointer select-none flex-col items-center justify-center overflow-hidden rounded-[2rem] border border-gold/30 bg-surface px-4 py-3 shadow-[0_24px_48px_-24px_rgba(0,0,0,0.6)] transition-colors hover:border-gold/55"
          >
            <img
              src="/images/dhams/samrathal.webp"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 size-full object-cover opacity-18 dark:opacity-22"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-surface/75 via-surface/60 to-gold/12"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(242,193,90,0.18),transparent_58%)]"
            />

            {/* Floating Tap Ripple Ring */}
            {tapSeq > 0 ? (
              <span
                key={tapSeq}
                aria-hidden="true"
                className="jaap-tap-ripple pointer-events-none absolute size-[min(68vw,38dvh,276px)] rounded-full border-2 border-gold/65 sm:size-[305px] md:size-[348px]"
              />
            ) : null}

            {/* 108-Bead Sacred Mala Ring + Floating Mantra Echoes */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleMalaTap();
              }}
              aria-label={`जाप ${count}, माला पूरी ${mala}`}
              className={`relative grid size-[min(70vw,40dvh,286px)] place-items-center rounded-full transition-transform duration-150 ease-out active:scale-[0.96] sm:size-[316px] md:size-[min(45vw,44dvh,350px)] lg:size-[min(38vw,46dvh,380px)]`}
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

                {/* Subtle Mala Thread Circle */}
                <circle
                  cx="50"
                  cy="50"
                  r="44.2"
                  fill="none"
                  strokeWidth="0.45"
                  className="stroke-gold/35"
                />

                {/* Smooth Inner Progress Arc */}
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

                {/* All 108 Rudraksha / Chandan Mala Beads */}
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
                          className="fill-gold/35 animate-pulse"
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

                {/* Sumeru Guru Bead + Red Tassel at Bottom */}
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

              {/* Floating Mantra Echoes (matching video rise+fade effect) */}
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

              {/* Center Translucent Glass Counter Orb (Dead-Center inside 108-Bead Ring) */}
              <span
                className={`absolute top-1/2 left-1/2 z-10 grid size-[58%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border bg-surface/82 shadow-[0_18px_40px_-14px_rgba(32,14,5,0.55),inset_0_1px_0_rgba(255,255,255,0.22)] backdrop-blur-xl transition-all duration-150 ${
                  tapPulse ? "border-gold/85 ring-4 ring-gold/25" : "border-gold/35"
                }`}
              >
                <span className="flex flex-col items-center">
                  <span className="font-serif text-[clamp(2.4rem,8.5vw,4.1rem)] font-bold leading-none tabular-nums text-fg">
                    {count}
                  </span>
                  <span className="mt-1 text-xs font-semibold tabular-nums text-muted md:text-sm">
                    / 108
                  </span>
                  <span className="mt-1.5 rounded-full bg-accent/14 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-accent">
                    माला {mala} · {malaPct}%
                  </span>
                </span>
              </span>
            </button>

            <p className="relative mt-4 text-center text-xs font-medium text-muted">
              {jaapConfig.malaHint}
            </p>
          </div>

          {/* Sleek Glass Action Bar: Undo · +1 Jaap · Reset */}
          <div className="inline-flex w-full max-w-md shrink-0 items-center justify-between gap-2 rounded-2xl border border-gold/25 bg-surface/95 p-1.5 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.45)] backdrop-blur-md">
            <button
              type="button"
              onClick={() => {
                if (count === 0 && mala === 0) return;
                undoTap();
                setConfirmReset(false);
              }}
              disabled={count === 0 && mala === 0}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-surface-2/80 px-3.5 text-xs font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-40 sm:px-4"
            >
              <Undo2 className="size-4" />
              <span>वापस</span>
            </button>

            <button
              type="button"
              onClick={handleMalaTap}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#e57235] to-[#b83f16] px-5 text-sm font-semibold text-white shadow-sm ring-1 ring-gold/40 transition-transform active:scale-[0.97] md:text-base"
            >
              <Sparkles className="size-4" />
              <span>+1 जाप</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (count === 0 && mala === 0) return;
                if (!confirmReset) {
                  setConfirmReset(true);
                  return;
                }
                resetJaap();
                setConfirmReset(false);
              }}
              disabled={count === 0 && mala === 0}
              className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors disabled:opacity-40 sm:px-4 ${
                confirmReset
                  ? "bg-bad/18 text-bad ring-1 ring-bad/40"
                  : "bg-surface-2/80 text-muted hover:bg-surface-2 hover:text-fg"
              }`}
            >
              <RotateCcw className="size-4" />
              <span>{confirmReset ? "पक्का?" : "रीसेट"}</span>
            </button>
          </div>
        </section>
      ) : (
        /* App-Matched Sacred Glassmorphic Dhyan Sanctum */
        <section
          key="dhyan"
          aria-label="ध्यान साधना खंड"
          className="jaap-stage-enter relative flex min-h-0 flex-1 flex-col items-center justify-between gap-2.5 md:gap-3.5"
        >
          {/* Warm Frosted App-Themed Control Capsule */}
          <div className="w-full shrink-0 space-y-2 rounded-3xl border border-gold/25 bg-surface/90 p-2.5 shadow-[0_14px_30px_-18px_rgba(0,0,0,0.42)] backdrop-blur-xl md:p-3">
            <div className="grid grid-cols-5 gap-1.5">
              {DHYAN_PRESETS.map((p) => {
                const on = selectedMinutes === p.minutes;
                return (
                  <button
                    key={p.minutes}
                    type="button"
                    disabled={running}
                    onClick={() => choosePreset(p.minutes)}
                    className={`rounded-2xl py-1.5 text-xs font-semibold transition-all active:scale-95 disabled:opacity-60 md:py-2 ${
                      on
                        ? "bg-gradient-to-r from-[#e57235] to-[#b83f16] text-white shadow-sm ring-1 ring-gold/40"
                        : "bg-surface-2/75 text-muted hover:bg-surface-2 hover:text-fg"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <div className="grid min-w-0 flex-1 grid-cols-2 gap-1.5">
                {focusMantras.map((m, idx) => {
                  const on = focusMantra === m;
                  const isSilent = idx === 0;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setFocusMantra(m)}
                      className={`flex items-center justify-center gap-1.5 rounded-2xl px-2.5 py-1.5 text-xs font-semibold transition-all active:scale-[0.98] ${
                        on
                          ? "bg-accent/15 text-accent ring-1 ring-accent/45"
                          : "bg-surface-2/70 text-muted hover:text-fg"
                      }`}
                    >
                      {isSilent ? (
                        <VolumeX className="size-3.5 shrink-0" />
                      ) : (
                        <Sparkles className="size-3.5 shrink-0 text-gold" />
                      )}
                      <span className="truncate">{m}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setSoundDrawerOpen((v) => !v)}
                aria-expanded={soundDrawerOpen}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                  soundDrawerOpen || ambientSound !== "none"
                    ? "bg-gold/18 text-gold ring-1 ring-gold/40"
                    : "bg-surface-2/80 text-muted hover:text-fg"
                }`}
              >
                <Volume2 className="size-3.5" />
                <span>
                  {ambientSound === "none"
                    ? "ध्वनि"
                    : DHYAN_SOUND_OPTIONS.find((o) => o.id === ambientSound)?.label ?? "ध्वनि"}
                </span>
              </button>
            </div>

            {soundDrawerOpen ? (
              <div className="space-y-2 border-t border-line/60 pt-2">
                <div className="grid grid-cols-4 gap-1.5">
                  {DHYAN_SOUND_OPTIONS.map((opt) => {
                    const active = ambientSound === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectAmbientSound(opt.id)}
                        className={`truncate rounded-xl px-2 py-1.5 text-[11px] font-semibold transition-all active:scale-95 ${
                          active
                            ? "bg-gold text-[#1e1209] shadow-xs"
                            : "bg-surface-2/70 text-fg/85 hover:text-fg"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {ambientSound !== "none" ? (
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
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Atmospheric Luminous Breathing Dhyan Sanctum */}
          <div className="card-elevated relative flex min-h-0 w-full flex-1 flex-col items-center justify-center overflow-hidden rounded-[2rem] border border-gold/30 bg-surface px-4 py-3 shadow-[0_24px_48px_-24px_rgba(0,0,0,0.58)]">
            <img
              src="/images/nivan-pranam-bg.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 size-full object-cover object-top opacity-16 dark:opacity-20"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-surface/78 via-surface/65 to-gold/12"
            />
            <div
              ref={saffronAuraRef}
              aria-hidden="true"
              className="pointer-events-none absolute size-[min(66vw,34dvh,280px)] rounded-full will-change-transform md:size-[340px] lg:size-[380px]"
              style={{
                opacity: running ? 0.46 : 0.26,
                background:
                  "radial-gradient(circle, rgba(236,118,54,0.36) 0%, rgba(242,193,90,0.20) 48%, transparent 72%)",
              }}
            />
            <div
              ref={lotusAuraRef}
              aria-hidden="true"
              className="pointer-events-none absolute size-[min(66vw,34dvh,280px)] rounded-full will-change-transform md:size-[340px] lg:size-[380px]"
              style={{
                opacity: 0,
                background:
                  "radial-gradient(circle, rgba(242,193,90,0.40) 0%, rgba(236,118,54,0.22) 48%, transparent 72%)",
              }}
            />

            <div
              ref={dialWrapRef}
              className={`relative grid size-[min(54vw,27dvh,228px)] place-items-center rounded-full border bg-gradient-to-b from-surface via-surface to-surface-2 shadow-[0_22px_48px_-14px_rgba(76,38,14,0.45)] will-change-transform sm:size-[250px] md:size-[min(40vw,37dvh,296px)] lg:size-[min(35vw,41dvh,328px)] ${
                running ? "border-gold/80 ring-4 ring-accent/22" : "border-gold/35"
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
                  className="stroke-gold/35"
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
                <span className="font-serif text-[clamp(2.25rem,8vw,3.65rem)] leading-none tabular-nums text-fg">
                  {formatClock(remainingSec)}
                </span>
                <span className="mt-1.5 max-w-[165px] truncate text-xs font-semibold text-accent">
                  {focusMantra}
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
                    {selectedMinutes} मिनट सत्र
                  </span>
                )}
              </div>
            </div>

            {breathGuide ? (
              <div className="mt-3 flex w-full max-w-[260px] items-center gap-2.5 md:max-w-xs">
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

          {/* Warm Sacred Pill Action Dock */}
          <div className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-gold/25 bg-surface/95 p-1.5 shadow-[0_14px_30px_-12px_rgba(0,0,0,0.45)] backdrop-blur-xl">
            <button
              type="button"
              onClick={() => setBellEnabled((v) => !v)}
              aria-label={bellEnabled ? "मंदिर घंटी बंद करें" : "मंदिर घंटी चालू करें"}
              aria-pressed={bellEnabled}
              className={`inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors active:scale-95 ${
                bellEnabled ? "bg-gold/18 text-gold" : "text-muted hover:text-fg"
              }`}
            >
              {bellEnabled ? <Bell className="size-3.5" /> : <BellOff className="size-3.5" />}
              <span>घंटी</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSoundDrawerOpen(false);
                toggleRun();
              }}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-gradient-to-r from-[#e57235] to-[#b83f16] px-6 text-xs font-semibold text-white shadow-md ring-1 ring-gold/40 transition-transform active:scale-95 sm:text-sm"
            >
              {running ? <Pause className="size-4" /> : <Play className="size-4 fill-current" />}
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
              className={`inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors active:scale-95 ${
                breathGuide ? "bg-accent/16 text-accent" : "text-muted hover:text-fg"
              }`}
            >
              <Wind className="size-3.5" />
              <span>श्वास</span>
            </button>

            <button
              type="button"
              onClick={resetTimer}
              disabled={!running && elapsedSec === 0 && !completed}
              aria-label="टाइमर रीसेट करें"
              title="रीसेट"
              className="grid size-10 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-fg active:scale-95 disabled:opacity-35"
            >
              <RotateCcw className="size-4" />
            </button>
          </div>
        </section>
      )}

      {/* Frosted Translucent Glass Bottom Mode Switcher */}
      <nav aria-label="जाप और ध्यान चयन" className="mx-auto w-full shrink-0 pt-0.5">
        <div className="glass-switcher relative grid grid-cols-2 gap-1.5 rounded-2xl p-1.5">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-1.5 left-1.5 w-[calc(50%-0.5625rem)] rounded-xl bg-gradient-to-r from-[#e57235]/90 to-[#c44a18]/90 shadow-[0_6px_18px_-4px_rgba(200,75,23,0.45),inset_0_1px_0_rgba(255,255,255,0.38)] backdrop-blur-sm ring-1 ring-white/40 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform"
            style={{
              transform:
                mode === "dhyan" ? "translateX(calc(100% + 0.375rem))" : "translateX(0)",
            }}
          />
          <button
            type="button"
            onClick={() => setMode("mala")}
            aria-pressed={mode === "mala"}
            className={`relative z-10 flex min-h-11 items-center justify-between gap-2 rounded-xl px-4 py-1.5 text-left transition-colors duration-200 active:scale-[0.98] ${
              mode === "mala" ? "text-white" : "text-fg/80 hover:text-fg"
            }`}
          >
            <span className="flex min-w-0 items-center gap-2">
              <Sparkles className="size-4 shrink-0" />
              <span className="truncate font-serif text-base font-semibold">जाप माला</span>
            </span>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums transition-colors duration-200 ${
                mode === "mala"
                  ? "bg-white/20 text-white ring-1 ring-white/25"
                  : "bg-surface/65 text-accent ring-1 ring-line/50"
              }`}
            >
              {count}/108
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMode("dhyan")}
            aria-pressed={mode === "dhyan"}
            className={`relative z-10 flex min-h-11 items-center justify-between gap-2 rounded-xl px-4 py-1.5 text-left transition-colors duration-200 active:scale-[0.98] ${
              mode === "dhyan" ? "text-white" : "text-fg/80 hover:text-fg"
            }`}
          >
            <span className="flex min-w-0 items-center gap-2">
              <Clock className="size-4 shrink-0" />
              <span className="truncate font-serif text-base font-semibold">ध्यान साधना</span>
              {running ? (
                <span className="size-1.5 animate-pulse rounded-full bg-[#ffd67a]" aria-hidden="true" />
              ) : null}
            </span>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums transition-colors duration-200 ${
                mode === "dhyan"
                  ? "bg-white/20 text-white ring-1 ring-white/25"
                  : "bg-surface/65 text-accent ring-1 ring-line/50"
              }`}
            >
              {running ? formatClock(remainingSec) : `${selectedMinutes}m`}
            </span>
          </button>
        </div>
      </nav>
    </main>
  );
}

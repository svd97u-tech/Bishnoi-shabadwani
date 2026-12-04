import { createFileRoute } from "@tanstack/react-router";
import {
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  VolumeX,
  Wind,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useHydrated, useVault } from "@/lib/store";

export const Route = createFileRoute("/jaap")({
  head: () => ({ meta: [{ title: "जाप व ध्यान · जम्भ वाणी" }] }),
  component: JaapPage,
});

const CIRCUMFERENCE = 2 * Math.PI * 42;
const DIAL_TICKS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330] as const;

const DHYAN_PRESETS = [
  { minutes: 5, label: "5 मिन" },
  { minutes: 10, label: "10 मिन" },
  { minutes: 15, label: "15 मिन" },
  { minutes: 30, label: "30 मिन" },
  { minutes: 60, label: "60 मिन" },
] as const;

const FOCUS_MANTRAS = ["मौन ध्यान (निःशब्द)", "विष्णु विष्णु"] as const;

function playTempleBell(repeat = 1): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const partials = [
      { freq: 432, gain: 0.24, decay: 2.6 },
      { freq: 864, gain: 0.1, decay: 1.9 },
      { freq: 1296, gain: 0.05, decay: 1.3 },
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
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, repeat * 1000 + 2900);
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

function breathCue(elapsedSeconds: number): string {
  const phase = elapsedSeconds % 12;
  if (phase < 4) return "श्वास भीतर लें…";
  if (phase < 8) return "सहज रोकें…";
  return "शांति से छोड़ें…";
}

function JaapPage() {
  const [mode, setMode] = useState<"mala" | "dhyan">("mala");

  // Mala state
  const jaap = useVault((s) => s.jaap);
  const rounds = useVault((s) => s.rounds);
  const tap = useVault((s) => s.tap);
  const resetJaap = useVault((s) => s.resetJaap);
  const dhyanSessions = useVault((s) => s.dhyanSessions);
  const dhyanMinutes = useVault((s) => s.dhyanMinutes);
  const recordDhyan = useVault((s) => s.recordDhyan);
  const hydrated = useHydrated();
  const [confirmReset, setConfirmReset] = useState(false);

  // Dhyan timer state (default focus mantra: मौन ध्यान (निःशब्द))
  const [selectedMinutes, setSelectedMinutes] = useState<number>(10);
  const [remainingSec, setRemainingSec] = useState<number>(10 * 60);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [bellEnabled, setBellEnabled] = useState(true);
  const [breathGuide, setBreathGuide] = useState(true);
  const [focusMantra, setFocusMantra] = useState<string>(FOCUS_MANTRAS[0]);

  const endAtRef = useRef<number | null>(null);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  const count = hydrated ? jaap : 0;
  const mala = hydrated ? rounds : 0;
  const total = mala * 108 + count;
  const dashOffset = CIRCUMFERENCE * (1 - count / 108);
  const malaPct = Math.round((count / 108) * 100);

  const totalSessionSec = selectedMinutes * 60;
  const elapsedSec = Math.max(0, totalSessionSec - remainingSec);
  const dhyanPct = totalSessionSec > 0 ? Math.min(1, elapsedSec / totalSessionSec) : 0;
  const dhyanDashOffset = CIRCUMFERENCE * (1 - dhyanPct);
  const breathInhale = running && breathGuide && elapsedSec % 12 < 8;

  // Keyboard space/enter for Mala mode
  useEffect(() => {
    if (mode !== "mala") return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target;
      if (target instanceof HTMLElement && target.closest("input, textarea, button, a")) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        tap();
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

  // Screen WakeLock while meditation is running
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

  // Accurate wall-clock countdown loop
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

  return (
    <main className="fade-up mx-auto flex h-full w-full max-w-md flex-col justify-between gap-2 overflow-hidden px-3 pt-3 pb-1.5 sm:max-w-lg sm:gap-3 sm:px-4 sm:pt-4 sm:pb-2">
      {mode === "mala" ? (
        <div
          key="mala"
          className="fade-up flex min-h-0 flex-1 flex-col items-center justify-between gap-2"
        >
          {/* Modern Top Header & Stats Tiles */}
          <div className="grid w-full shrink-0 grid-cols-12 gap-2">
            <div className="card-elevated col-span-6 flex flex-col justify-between rounded-2xl border border-gold/15 bg-gradient-to-br from-accent/14 via-surface to-surface px-3.5 py-2.5">
              <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-accent/18 px-2.5 py-0.5 text-xs font-semibold text-accent">
                <Sparkles className="size-3.5" />
                <span>जाप माला</span>
              </div>
              <h1 className="text-sacred-ink mt-1.5 font-serif text-2xl leading-none sm:text-[1.7rem]">
                विष्णु विष्णु
              </h1>
            </div>

            <div className="col-span-6 grid grid-cols-2 gap-2">
              <div className="card-elevated card-interactive flex flex-col justify-between rounded-2xl border border-gold/15 px-2.5 py-2.5 text-center">
                <span className="text-[11px] font-medium text-muted">पूरी माला</span>
                <span className="mt-1 font-serif text-2xl leading-none tabular-nums text-accent sm:text-3xl">
                  {mala}
                </span>
              </div>
              <div className="card-elevated card-interactive flex flex-col justify-between rounded-2xl border border-gold/15 px-2.5 py-2.5 text-center">
                <span className="text-[11px] font-medium text-muted">कुल जाप</span>
                <span className="mt-1 font-serif text-2xl leading-none tabular-nums text-fg sm:text-3xl">
                  {total}
                </span>
              </div>
            </div>
          </div>

          {/* Centerpiece Interactive 108-Bead Mala Dial */}
          <div className="relative flex min-h-0 flex-1 items-center justify-center">
            <button
              type="button"
              onClick={() => {
                const finishing = count + 1 >= 108;
                tap();
                setConfirmReset(false);
                navigator.vibrate?.(finishing ? [24, 40, 24] : 12);
              }}
              className="card-elevated relative grid size-[min(58vw,34dvh,244px)] place-items-center rounded-full border border-gold/20 transition-transform duration-150 hover:shadow-[var(--shadow-card-hover)] active:scale-95"
              aria-label={`जाप ${count}, माला पूरी ${mala}`}
            >
              <svg viewBox="0 0 100 100" className="size-[92%]" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  strokeWidth="4.5"
                  className="stroke-surface-2"
                />
                {[0, 90, 180, 270].map((deg) => (
                  <circle
                    key={deg}
                    cx="50"
                    cy="8"
                    r="1.3"
                    className="fill-muted/50"
                    transform={`rotate(${deg} 50 50)`}
                  />
                ))}
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  strokeWidth="5"
                  strokeLinecap="round"
                  className="stroke-accent transition-[stroke-dashoffset] duration-200 ease-out"
                  strokeDasharray={CIRCUMFERENCE}
                  strokeDashoffset={dashOffset}
                  transform="rotate(-90 50 50)"
                />
              </svg>
              <span className="absolute text-center">
                <span className="block font-serif text-5xl leading-none tabular-nums text-fg sm:text-6xl">
                  {count}
                </span>
                <span className="mt-1.5 block text-xs font-medium tracking-wide text-muted">
                  / 108 मनके
                </span>
              </span>
            </button>
          </div>

          <div className="flex shrink-0 flex-col items-center gap-1.5">
            <p className="text-center text-xs text-muted">
              108 मनके · गोले को स्पर्श करें या स्पेस दबाएँ
            </p>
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
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-all disabled:opacity-40 ${
                confirmReset
                  ? "bg-bad/15 text-bad shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-bad)_40%,transparent)]"
                  : "bg-surface text-muted shadow-[0_0_0_1px_var(--color-line)] hover:bg-surface-2 hover:text-fg"
              }`}
            >
              <RotateCcw className="size-3.5" />
              <span>{confirmReset ? "पक्का मिटाएँ? फिर छुएँ" : "गिनती मिटाएँ"}</span>
            </button>
          </div>
        </div>
      ) : (
        /* Modern Single-Screen Meditation / Dhyan Section */
        <div
          key="dhyan"
          className="fade-up flex min-h-0 flex-1 flex-col items-center justify-between gap-2"
        >
          {/* Modern Top Hero & Stats Tiles */}
          <div className="grid w-full shrink-0 grid-cols-12 gap-2">
            <div className="card-elevated col-span-6 flex flex-col justify-between rounded-2xl border border-gold/15 bg-gradient-to-br from-accent/14 via-surface to-surface px-3.5 py-2.5">
              <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-accent/18 px-2.5 py-0.5 text-xs font-semibold text-accent">
                <Flame className="size-3.5" />
                <span>ध्यान सत्र</span>
              </div>
              <h1 className="text-sacred-ink mt-1.5 font-serif text-2xl leading-none sm:text-[1.7rem]">
                ध्यान साधना
              </h1>
            </div>

            <div className="col-span-6 grid grid-cols-2 gap-2">
              <div className="card-elevated card-interactive flex flex-col justify-between rounded-2xl border border-gold/15 px-2.5 py-2.5 text-center">
                <span className="text-[11px] font-medium text-muted">पूर्ण सत्र</span>
                <span className="mt-1 font-serif text-2xl leading-none tabular-nums text-accent sm:text-3xl">
                  {hydrated ? dhyanSessions : 0}
                </span>
              </div>
              <div className="card-elevated card-interactive flex flex-col justify-between rounded-2xl border border-gold/15 px-2.5 py-2.5 text-center">
                <span className="text-[11px] font-medium text-muted">कुल मिनट</span>
                <span className="mt-1 font-serif text-2xl leading-none tabular-nums text-fg sm:text-3xl">
                  {hydrated ? dhyanMinutes : 0}
                </span>
              </div>
            </div>
          </div>

          {/* Sleek Segmented Duration Bar */}
          <div
            role="group"
            aria-label="ध्यान अवधि"
            className="grid w-full shrink-0 grid-cols-5 gap-1.5 rounded-2xl bg-surface p-1 shadow-[0_0_0_1px_var(--color-line)]"
          >
            {DHYAN_PRESETS.map((p) => {
              const on = selectedMinutes === p.minutes;
              return (
                <button
                  key={p.minutes}
                  type="button"
                  disabled={running}
                  onClick={() => choosePreset(p.minutes)}
                  className={`rounded-xl py-1.5 text-xs font-semibold transition-all active:scale-95 disabled:opacity-60 sm:py-2 sm:text-sm ${
                    on
                      ? "bg-gradient-to-b from-accent to-[#a53816] text-white shadow-sm ring-1 ring-gold/40"
                      : "text-muted hover:bg-surface-2/60 hover:text-fg"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Interactive 2-Tile Focus Mantra Selector */}
          <div role="group" aria-label="ध्यान मंत्र" className="grid w-full shrink-0 grid-cols-2 gap-2">
            {FOCUS_MANTRAS.map((m, idx) => {
              const on = focusMantra === m;
              const isSilent = idx === 0;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setFocusMantra(m)}
                  className={`card-elevated relative flex items-center justify-center gap-2 rounded-2xl px-3 py-2 text-xs font-semibold transition-all active:scale-[0.97] sm:py-2.5 sm:text-sm ${
                    on
                      ? "bg-gradient-to-r from-accent/22 via-gold/14 to-surface text-fg ring-2 ring-gold/60 shadow-sm"
                      : "opacity-85 text-muted hover:opacity-100 hover:text-fg"
                  }`}
                >
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-lg ${
                      on ? "bg-accent text-accent-fg shadow-xs" : "bg-surface-2 text-muted"
                    }`}
                  >
                    {isSilent ? <VolumeX className="size-3.5" /> : <Sparkles className="size-3.5" />}
                  </span>
                  <span className="truncate">{m}</span>
                </button>
              );
            })}
          </div>

          {/* Modern Meditation Dial */}
          <div className="relative flex min-h-0 flex-1 items-center justify-center py-0.5">
            <div
              className={`card-elevated relative grid size-[min(48vw,24dvh,204px)] place-items-center rounded-full border transition-all duration-700 sm:size-[min(46vw,26dvh,228px)] ${
                running
                  ? breathInhale
                    ? "border-gold/50 shadow-[0_0_28px_-6px_color-mix(in_srgb,var(--color-accent)_40%,transparent)]"
                    : "border-accent/35"
                  : "border-gold/20"
              }`}
            >
              <svg viewBox="0 0 100 100" className="size-[93%]" aria-hidden="true">
                <defs>
                  <linearGradient id="dhyanRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#e57235" />
                    <stop offset="100%" stopColor="#f0ba58" />
                  </linearGradient>
                </defs>
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  strokeWidth="3.5"
                  className="stroke-surface-2/90"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="35.5"
                  fill="none"
                  strokeWidth="0.6"
                  strokeDasharray="1.5 3.5"
                  className="stroke-gold/30"
                />
                {DIAL_TICKS.map((deg) => (
                  <line
                    key={deg}
                    x1="50"
                    y1="5.2"
                    x2="50"
                    y2="7"
                    strokeWidth={deg % 90 === 0 ? "1.3" : "0.8"}
                    strokeLinecap="round"
                    className={deg % 90 === 0 ? "stroke-gold/70" : "stroke-muted/35"}
                    transform={`rotate(${deg} 50 50)`}
                  />
                ))}
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  strokeWidth="4.6"
                  strokeLinecap="round"
                  stroke="url(#dhyanRingGrad)"
                  strokeDasharray={CIRCUMFERENCE}
                  strokeDashoffset={dhyanDashOffset}
                  transform="rotate(-90 50 50)"
                  className="transition-[stroke-dashoffset] duration-300 ease-linear"
                />
              </svg>

              <div className="absolute flex max-w-[82%] flex-col items-center text-center">
                <span className="font-serif text-[clamp(1.75rem,6vw,2.6rem)] leading-none tracking-tight tabular-nums text-fg">
                  {formatClock(remainingSec)}
                </span>
                <span className="mt-1.5 w-full truncate text-[11px] font-medium text-gold">
                  {focusMantra}
                </span>
                {running && breathGuide ? (
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-medium text-accent">
                    <Wind className="size-2.5" />
                    <span>{breathCue(elapsedSec)}</span>
                  </span>
                ) : completed ? (
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-good/15 px-2 py-0.5 text-[10px] font-medium text-good">
                    <CheckCircle2 className="size-2.5" />
                    <span>पूर्ण · निवण प्रणाम</span>
                  </span>
                ) : (
                  <span className="mt-1 text-[10px] text-muted">{selectedMinutes} मिनट अवधि</span>
                )}
              </div>
            </div>
          </div>

          {/* Unified Compact Control Bar */}
          <div className="flex w-full shrink-0 items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setBellEnabled((v) => !v)}
              aria-label={bellEnabled ? "मंदिर घंटी बंद करें" : "मंदिर घंटी चालू करें"}
              aria-pressed={bellEnabled}
              className={`inline-flex h-10 items-center gap-1 rounded-full px-3 text-xs font-medium shadow-[0_0_0_1px_var(--color-line)] transition-all active:scale-95 ${
                bellEnabled ? "bg-surface text-gold" : "bg-surface-2/70 text-muted"
              }`}
            >
              {bellEnabled ? <Bell className="size-3.5" /> : <BellOff className="size-3.5" />}
              <span>घंटी</span>
            </button>

            <button
              type="button"
              onClick={toggleRun}
              className="inline-flex h-11 items-center gap-1.5 rounded-full bg-gradient-to-r from-accent to-[#a53816] px-5 text-xs font-semibold text-white shadow-lg transition-transform active:scale-95 sm:px-6 sm:text-sm"
            >
              {running ? <Pause className="size-4" /> : <Play className="size-4 fill-current" />}
              <span>
                {running
                  ? "विराम"
                  : elapsedSec > 0 && remainingSec > 0
                    ? "जारी रखें"
                    : "ध्यान प्रारंभ"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setBreathGuide((v) => !v)}
              aria-label={breathGuide ? "श्वास गाइड बंद करें" : "श्वास गाइड चालू करें"}
              aria-pressed={breathGuide}
              className={`inline-flex h-10 items-center gap-1 rounded-full px-3 text-xs font-medium shadow-[0_0_0_1px_var(--color-line)] transition-all active:scale-95 ${
                breathGuide ? "bg-surface text-accent" : "bg-surface-2/70 text-muted"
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
              className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-muted shadow-[0_0_0_1px_var(--color-line)] transition-all hover:text-fg active:scale-95 disabled:opacity-35"
            >
              <RotateCcw className="size-4" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom Interactive Switcher Tiles Placed Directly Above Bottom Navigation Bar */}
      <section
        aria-label="जाप और ध्यान चयन"
        className="mx-auto w-full shrink-0 rounded-3xl border border-gold/20 bg-surface p-1.5 shadow-[var(--shadow-card)]"
      >
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode("mala")}
            aria-pressed={mode === "mala"}
            className={`group relative overflow-hidden rounded-2xl p-2.5 text-left transition-all duration-150 active:scale-[0.97] sm:p-3 ${
              mode === "mala"
                ? "bg-gradient-to-br from-accent/25 via-gold/14 to-surface-2/85 ring-2 ring-accent shadow-md"
                : "bg-surface-2/40 opacity-85 hover:bg-surface-2/70 hover:opacity-100"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-2xl transition-transform duration-150 group-hover:scale-105 ${
                  mode === "mala"
                    ? "bg-gradient-to-br from-accent to-[#b6421b] text-white shadow-sm"
                    : "bg-surface-2 text-muted"
                }`}
              >
                <Sparkles className="size-4.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-serif text-base font-semibold leading-tight text-fg sm:text-lg">
                    जाप माला
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      mode === "mala" ? "bg-accent/20 text-accent" : "bg-surface-2 text-muted"
                    }`}
                  >
                    {malaPct}%
                  </span>
                </div>
                <span className="mt-0.5 block truncate text-[11px] font-medium text-muted">
                  विष्णु विष्णु · {count}/108
                </span>
              </div>
            </div>
            <span
              aria-hidden="true"
              className="mt-2 block h-1 w-full overflow-hidden rounded-full bg-surface-2/90"
            >
              <span
                className="block h-full rounded-full bg-gradient-to-r from-accent to-gold transition-all duration-300"
                style={{ width: `${Math.max(6, malaPct)}%` }}
              />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMode("dhyan")}
            aria-pressed={mode === "dhyan"}
            className={`group relative overflow-hidden rounded-2xl p-2.5 text-left transition-all duration-150 active:scale-[0.97] sm:p-3 ${
              mode === "dhyan"
                ? "bg-gradient-to-br from-accent/25 via-gold/14 to-surface-2/85 ring-2 ring-accent shadow-md"
                : "bg-surface-2/40 opacity-85 hover:bg-surface-2/70 hover:opacity-100"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-2xl transition-transform duration-150 group-hover:scale-105 ${
                  mode === "dhyan"
                    ? "bg-gradient-to-br from-accent to-[#b6421b] text-white shadow-sm"
                    : "bg-surface-2 text-muted"
                }`}
              >
                <Clock className="size-4.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1.5 font-serif text-base font-semibold leading-tight text-fg sm:text-lg">
                    <span>ध्यान साधना</span>
                    {running ? (
                      <span
                        className="size-2 animate-pulse rounded-full bg-gold"
                        aria-hidden="true"
                      />
                    ) : null}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      mode === "dhyan" ? "bg-gold/20 text-gold" : "bg-surface-2 text-muted"
                    }`}
                  >
                    {selectedMinutes}m
                  </span>
                </div>
                <span className="mt-0.5 block truncate text-[11px] font-medium text-muted">
                  ध्यान सत्र · {running ? formatClock(remainingSec) : `${selectedMinutes} मिन`}
                </span>
              </div>
            </div>
            <span
              aria-hidden="true"
              className="mt-2 block h-1 w-full overflow-hidden rounded-full bg-surface-2/90"
            >
              <span
                className="block h-full rounded-full bg-gradient-to-r from-gold to-accent transition-all duration-300"
                style={{ width: `${Math.max(running ? 6 : 22, Math.round(dhyanPct * 100))}%` }}
              />
            </span>
          </button>
        </div>
      </section>
    </main>
  );
}

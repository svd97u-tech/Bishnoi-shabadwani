/**
 * Pure Web Audio API ambient meditation sound engine for Dhyan Sadhana.
 * Runs 100% offline with smooth exponential/linear fades and zero external audio files.
 */
export type DhyanSoundId = "none" | "om_bowl" | "stream" | "temple_drone";

export interface DhyanSoundOption {
  id: DhyanSoundId;
  label: string;
  hint: string;
}

export const DHYAN_SOUND_OPTIONS: readonly DhyanSoundOption[] = [
  { id: "none", label: "निःशब्द", hint: "केवल मौन ध्यान" },
  { id: "om_bowl", label: "ॐ नाद", hint: "136Hz शांत कटोरा गूँज" },
  { id: "stream", label: "जलधारा", hint: "मन्द प्रवाहित जल ध्वनि" },
  { id: "temple_drone", label: "मंदिर स्वर", hint: "मधुर तानपुरा व स्वर" },
] as const;

interface ActiveSoundGraph {
  ctx: AudioContext;
  master: GainNode;
  cleanup: () => void;
  soundId: Exclude<DhyanSoundId, "none">;
}

let activeGraph: ActiveSoundGraph | null = null;

function createPinkNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * seconds;
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
    b6 = white * 0.115926;
  }
  return buffer;
}

export function stopDhyanAmbient(): void {
  const cur = activeGraph;
  if (!cur) return;
  activeGraph = null;
  try {
    const t = cur.ctx.currentTime;
    cur.master.gain.cancelScheduledValues(t);
    cur.master.gain.setValueAtTime(cur.master.gain.value, t);
    cur.master.gain.linearRampToValueAtTime(0.0001, t + 0.45);
    window.setTimeout(() => {
      try {
        cur.cleanup();
        void cur.ctx.close().catch(() => undefined);
      } catch {
        // ignore close errors
      }
    }, 520);
  } catch {
    try {
      cur.cleanup();
      void cur.ctx.close().catch(() => undefined);
    } catch {
      // ignore
    }
  }
}

export function updateDhyanAmbientVolume(volume: number): void {
  if (!activeGraph) return;
  const clamped = Math.max(0, Math.min(1, volume));
  try {
    const t = activeGraph.ctx.currentTime;
    activeGraph.master.gain.cancelScheduledValues(t);
    activeGraph.master.gain.linearRampToValueAtTime(clamped * 0.32, t + 0.15);
  } catch {
    // ignore
  }
}

export function startDhyanAmbient(soundId: DhyanSoundId, volume: number): void {
  if (typeof window === "undefined") return;
  if (soundId === "none") {
    stopDhyanAmbient();
    return;
  }
  if (activeGraph && activeGraph.soundId === soundId) {
    updateDhyanAmbientVolume(volume);
    return;
  }
  stopDhyanAmbient();

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const master = ctx.createGain();
    const clampedVol = Math.max(0, Math.min(1, volume));
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(clampedVol * 0.32, ctx.currentTime + 0.9);
    master.connect(ctx.destination);

    const stopCallbacks: Array<() => void> = [];

    if (soundId === "om_bowl") {
      // 136.1 Hz Om Earth-year fundamental + gentle warm fifth & octave partials with slow breath LFO
      const partials = [
        { freq: 136.1, type: "sine" as OscillatorType, gain: 0.45 },
        { freq: 272.2, type: "sine" as OscillatorType, gain: 0.16 },
        { freq: 204.15, type: "sine" as OscillatorType, gain: 0.12 },
        { freq: 408.3, type: "sine" as OscillatorType, gain: 0.05 },
      ];
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.11;
      lfoGain.gain.value = 0.08;
      lfo.connect(lfoGain);
      lfo.start();
      stopCallbacks.push(() => lfo.stop());

      for (const p of partials) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = p.type;
        osc.frequency.value = p.freq;
        g.gain.value = p.gain;
        lfoGain.connect(g.gain);
        osc.connect(g);
        g.connect(master);
        osc.start();
        stopCallbacks.push(() => osc.stop());
      }
    } else if (soundId === "stream") {
      // Gentle flowing nature stream / rain wash using pink noise + dual bandpass breathing filters
      const src = ctx.createBufferSource();
      src.buffer = createPinkNoiseBuffer(ctx, 5);
      src.loop = true;

      const lowFilter = ctx.createBiquadFilter();
      lowFilter.type = "lowpass";
      lowFilter.frequency.value = 780;
      lowFilter.Q.value = 0.7;

      const waveFilter = ctx.createBiquadFilter();
      waveFilter.type = "bandpass";
      waveFilter.frequency.value = 420;
      waveFilter.Q.value = 0.85;

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 160;
      lfo.connect(lfoGain);
      lfoGain.connect(lowFilter.frequency);
      lfo.start();
      stopCallbacks.push(() => lfo.stop());

      const baseGain = ctx.createGain();
      baseGain.gain.value = 0.85;

      src.connect(lowFilter);
      lowFilter.connect(waveFilter);
      waveFilter.connect(baseGain);
      baseGain.connect(master);
      src.start();
      stopCallbacks.push(() => src.stop());
    } else if (soundId === "temple_drone") {
      // Warm meditative Sa-Pa-Sa tanpura-inspired drone (C# / D warm tuning)
      const tones = [
        { freq: 146.83, type: "triangle" as OscillatorType, gain: 0.28 },
        { freq: 220.0, type: "sine" as OscillatorType, gain: 0.22 },
        { freq: 293.66, type: "sine" as OscillatorType, gain: 0.14 },
        { freq: 440.0, type: "sine" as OscillatorType, gain: 0.04 },
      ];
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 620;
      filter.connect(master);

      for (const t of tones) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = t.type;
        osc.frequency.value = t.freq;
        g.gain.value = t.gain;
        osc.connect(g);
        g.connect(filter);
        osc.start();
        stopCallbacks.push(() => osc.stop());
      }
    }

    activeGraph = {
      ctx,
      master,
      soundId,
      cleanup: () => {
        for (const fn of stopCallbacks) {
          try {
            fn();
          } catch {
            // ignore
          }
        }
      },
    };
  } catch {
    // Ignore browser audio errors cleanly
  }
}

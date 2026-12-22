/**
 * Pure Web Audio API ambient meditation sound engine for Dhyan Sadhana.
 * Runs 100% offline with smooth exponential/linear fades and zero external audio files.
 */
export type DhyanSoundId =
  | "none"
  | "om_bowl"
  | "stream"
  | "temple_drone"
  | "samurai_flute"
  | "ocean_tides"
  | "lord_of_dawn";

export interface DhyanSoundOption {
  id: DhyanSoundId;
  label: string;
  hint: string;
}

export const DHYAN_SOUND_OPTIONS: readonly DhyanSoundOption[] = [
  { id: "none", label: "निःशब्द", hint: "केवल मौन ध्यान" },
  { id: "om_bowl", label: "ओ३म् नाद", hint: "136Hz शांत कटोरा गूँज" },
  { id: "stream", label: "जलधारा", hint: "मन्द प्रवाहित जल ध्वनि" },
  { id: "temple_drone", label: "मंदिर स्वर", hint: "मधुर तानपुरा व स्वर" },
  { id: "samurai_flute", label: "सामुराई फ्लूट", hint: "शांत बांस की बांसुरी व पवन" },
  { id: "ocean_tides", label: "ओशियन टाइड्स", hint: "समुद्र की धीमी लहरें" },
  { id: "lord_of_dawn", label: "लार्ड ऑफ डॉन", hint: "प्रभात दिव्य स्वर व गूँज" },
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
    } else if (soundId === "samurai_flute") {
      // Shakuhachi-inspired meditative bamboo flute: warm low wind breath + slow pentatonic phrases
      const breathSrc = ctx.createBufferSource();
      breathSrc.buffer = createPinkNoiseBuffer(ctx, 6);
      breathSrc.loop = true;

      const breathBand = ctx.createBiquadFilter();
      breathBand.type = "bandpass";
      breathBand.frequency.value = 680;
      breathBand.Q.value = 1.6;

      const breathGain = ctx.createGain();
      breathGain.gain.value = 0.28;
      breathSrc.connect(breathBand);
      breathBand.connect(breathGain);
      breathGain.connect(master);
      breathSrc.start();
      stopCallbacks.push(() => breathSrc.stop());

      // Deep soft tonal bed (D3)
      const bedOsc = ctx.createOscillator();
      const bedGain = ctx.createGain();
      bedOsc.type = "sine";
      bedOsc.frequency.value = 146.83;
      bedGain.gain.value = 0.08;
      bedOsc.connect(bedGain);
      bedGain.connect(master);
      bedOsc.start();
      stopCallbacks.push(() => bedOsc.stop());

      // Meditative Japanese bamboo phrases
      const fluteNotes = [293.66, 349.23, 392.0, 440.0, 392.0, 329.63, 293.66, 523.25];
      let noteIdx = 0;
      const playFlutePhrase = () => {
        if (!activeGraph || activeGraph.soundId !== "samurai_flute") return;
        const t0 = ctx.currentTime + 0.05;
        const dur = 4.6;
        const freq = fluteNotes[noteIdx % fluteNotes.length] ?? 293.66;
        noteIdx += 1;

        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const vib = ctx.createOscillator();
        const vibGain = ctx.createGain();
        const lp = ctx.createBiquadFilter();
        const env = ctx.createGain();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq * 0.96, t0);
        osc.frequency.exponentialRampToValueAtTime(freq, t0 + 0.55);

        overtone.type = "sine";
        overtone.frequency.setValueAtTime(freq * 2, t0);

        vib.frequency.value = 4.6;
        vibGain.gain.value = 2.8;
        vib.connect(vibGain);
        vibGain.connect(osc.frequency);

        lp.type = "lowpass";
        lp.frequency.setValueAtTime(1150, t0);

        const overGain = ctx.createGain();
        overGain.gain.value = 0.18;

        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(0.24, t0 + 1.15);
        env.gain.exponentialRampToValueAtTime(0.16, t0 + dur - 1.1);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        osc.connect(lp);
        overtone.connect(overGain);
        overGain.connect(lp);
        lp.connect(env);
        env.connect(master);

        vib.start(t0);
        osc.start(t0);
        overtone.start(t0);
        vib.stop(t0 + dur + 0.1);
        osc.stop(t0 + dur + 0.1);
        overtone.stop(t0 + dur + 0.1);
      };
      playFlutePhrase();
      const phraseTimer = window.setInterval(playFlutePhrase, 5400);
      stopCallbacks.push(() => window.clearInterval(phraseTimer));
    } else if (soundId === "ocean_tides") {
      // Deep rhythmic ocean swells: pink noise shaped by slow rolling wave cutoff & amplitude LFOs
      const src = ctx.createBufferSource();
      src.buffer = createPinkNoiseBuffer(ctx, 8);
      src.loop = true;

      const lowPass = ctx.createBiquadFilter();
      lowPass.type = "lowpass";
      lowPass.frequency.value = 460;
      lowPass.Q.value = 0.65;

      const waveGain = ctx.createGain();
      waveGain.gain.value = 0.65;

      const swellLfo = ctx.createOscillator();
      swellLfo.frequency.value = 0.085; // ~11.8s natural ocean tide cycle
      const cutoffMod = ctx.createGain();
      cutoffMod.gain.value = 340;
      const ampMod = ctx.createGain();
      ampMod.gain.value = 0.35;

      swellLfo.connect(cutoffMod);
      cutoffMod.connect(lowPass.frequency);
      swellLfo.connect(ampMod);
      ampMod.connect(waveGain.gain);
      swellLfo.start();
      stopCallbacks.push(() => swellLfo.stop());

      // Subtle deep sea rumble
      const deepOsc = ctx.createOscillator();
      const deepGain = ctx.createGain();
      deepOsc.type = "sine";
      deepOsc.frequency.value = 64;
      deepGain.gain.value = 0.04;
      deepOsc.connect(deepGain);
      deepGain.connect(master);
      deepOsc.start();
      stopCallbacks.push(() => deepOsc.stop());

      src.connect(lowPass);
      lowPass.connect(waveGain);
      waveGain.connect(master);
      src.start();
      stopCallbacks.push(() => src.stop());
    } else if (soundId === "lord_of_dawn") {
      // Celestial sunrise atmosphere ("Lord of Dawn"): warm C# harmonic pad + radiant rising shimmer
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 880;
      lp.Q.value = 0.6;
      lp.connect(master);

      const filterSweep = ctx.createOscillator();
      const sweepGain = ctx.createGain();
      filterSweep.frequency.value = 0.07;
      sweepGain.gain.value = 320;
      filterSweep.connect(sweepGain);
      sweepGain.connect(lp.frequency);
      filterSweep.start();
      stopCallbacks.push(() => filterSweep.stop());

      const chord = [
        { freq: 138.59, type: "sine" as OscillatorType, gain: 0.28 }, // C#3
        { freq: 207.65, type: "sine" as OscillatorType, gain: 0.18 }, // G#3
        { freq: 277.18, type: "triangle" as OscillatorType, gain: 0.14 }, // C#4
        { freq: 349.23, type: "sine" as OscillatorType, gain: 0.09 }, // F4 radiant major third
        { freq: 415.30, type: "sine" as OscillatorType, gain: 0.06 }, // G#4
      ];
      for (const node of chord) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = node.type;
        osc.frequency.value = node.freq;
        g.gain.value = node.gain;
        osc.connect(g);
        g.connect(lp);
        osc.start();
        stopCallbacks.push(() => osc.stop());
      }

      // Gentle dawn bell shimmer every ~9 seconds
      const chimeFreqs = [554.37, 698.46, 830.61];
      let cIdx = 0;
      const playDawnChime = () => {
        if (!activeGraph || activeGraph.soundId !== "lord_of_dawn") return;
        const t0 = ctx.currentTime + 0.05;
        const f = chimeFreqs[cIdx % chimeFreqs.length] ?? 554.37;
        cIdx += 1;
        const bell = ctx.createOscillator();
        const bellEnv = ctx.createGain();
        bell.type = "sine";
        bell.frequency.value = f;
        bellEnv.gain.setValueAtTime(0.0001, t0);
        bellEnv.gain.linearRampToValueAtTime(0.07, t0 + 0.45);
        bellEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + 4.2);
        bell.connect(bellEnv);
        bellEnv.connect(master);
        bell.start(t0);
        bell.stop(t0 + 4.3);
      };
      playDawnChime();
      const chimeTimer = window.setInterval(playDawnChime, 8800);
      stopCallbacks.push(() => window.clearInterval(chimeTimer));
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

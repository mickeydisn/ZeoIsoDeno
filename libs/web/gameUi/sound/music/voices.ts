/**
 * The instruments of the music, made of oscillators and noise. `playNote` builds the nodes of one note, stops every
 * source and disconnects everything when the last one has ended (nothing piles up).
 */

export type VoiceName =
  | "drum" | "flute" | "wood" | "pluck" | "bell" | "organ" | "choir" | "handDrum" | "reed" | "tick" | "gear"
  | "chuff" | "whistle" | "radio" | "synth" | "pad" | "bass"
  | "deep" | "bone" | "breath" | "bow" | "iron" | "analog" | "analogBass" | "airy";

export interface Voice {
  /** Partials: waveform, frequency ratio, level. Empty: the noise alone. */
  partials: readonly (readonly [OscillatorType, number, number])[];
  /** Noise mixed in (breath, skin), filtered around `noiseHz`. */
  noise?: number;
  noiseHz?: number;
  attack: number;
  release: number;
  /** Level held after the attack, 1 = the peak; 0 = the note dies away by itself (struck, plucked). */
  sustain: number;
  /** Lowpass over the whole note, hertz. */
  cut?: number;
  /** Vibrato depth in hertz per 100 Hz of the note. */
  vibrato?: number;
  /** Struck sounds: the pitch falls to this ratio. */
  fall?: number;
  /** Loudness of the instrument in the band. */
  level: number;
}

export const VOICES: Record<VoiceName, Voice> = {
  drum: { partials: [["sine", 1, 1]], noise: 0.25, noiseHz: 300, attack: 0.004, release: 0.25, sustain: 0, fall: 0.5, level: 0.5 },
  handDrum: { partials: [["sine", 1, 1], ["triangle", 1.5, 0.3]], noise: 0.5, noiseHz: 900, attack: 0.003, release: 0.12, sustain: 0, fall: 0.7, level: 0.32 },
  flute: { partials: [["sine", 1, 1], ["sine", 2, 0.18]], noise: 0.04, noiseHz: 2500, attack: 0.08, release: 0.2, sustain: 0.85, vibrato: 0.6, level: 0.26 },
  wood: { partials: [["sine", 1, 1], ["sine", 3.9, 0.22]], attack: 0.004, release: 0.35, sustain: 0, level: 0.28 },
  pluck: { partials: [["triangle", 1, 1], ["sawtooth", 1, 0.15]], attack: 0.004, release: 0.7, sustain: 0, cut: 2200, level: 0.22 },
  bell: { partials: [["sine", 1, 1], ["sine", 2.76, 0.35], ["sine", 5.4, 0.1]], attack: 0.004, release: 1.8, sustain: 0, level: 0.18 },
  organ: { partials: [["sine", 1, 1], ["sine", 2, 0.45], ["sine", 3, 0.2]], attack: 0.12, release: 0.4, sustain: 0.95, level: 0.12 },
  choir: { partials: [["sawtooth", 0.997, 0.5], ["sawtooth", 1.003, 0.5]], attack: 0.5, release: 0.9, sustain: 0.9, cut: 1100, vibrato: 0.4, level: 0.09 },
  reed: { partials: [["square", 1, 0.6], ["sawtooth", 1.002, 0.4]], attack: 0.05, release: 0.15, sustain: 0.8, cut: 1600, vibrato: 0.5, level: 0.13 },
  tick: { partials: [], noise: 1, noiseHz: 5000, attack: 0.001, release: 0.03, sustain: 0, level: 0.12 },
  gear: { partials: [["square", 1, 0.5], ["sine", 3.1, 0.5]], attack: 0.002, release: 0.09, sustain: 0, cut: 3000, level: 0.11 },
  chuff: { partials: [], noise: 1, noiseHz: 700, attack: 0.012, release: 0.14, sustain: 0, level: 0.24 },
  whistle: { partials: [["sine", 1, 1], ["sine", 1.19, 0.5]], noise: 0.06, noiseHz: 1800, attack: 0.1, release: 0.35, sustain: 0.8, vibrato: 0.3, level: 0.17 },
  radio: { partials: [["square", 1, 0.5], ["sine", 2, 0.5]], attack: 0.01, release: 0.12, sustain: 0.6, cut: 1800, vibrato: 0.8, level: 0.13 },
  synth: { partials: [["sawtooth", 0.995, 0.5], ["sawtooth", 1.005, 0.5], ["sine", 0.5, 0.4]], attack: 0.03, release: 0.6, sustain: 0.7, cut: 2600, level: 0.13 },
  pad: { partials: [["triangle", 0.996, 0.6], ["triangle", 1.004, 0.6]], attack: 0.7, release: 1.4, sustain: 0.9, cut: 1400, level: 0.11 },
  bass: { partials: [["sine", 1, 1], ["triangle", 2, 0.2]], attack: 0.02, release: 0.25, sustain: 0.6, cut: 700, level: 0.26 },
  // the slow music of the second round (compose.ts)
  deep: { partials: [["sine", 1, 1], ["sine", 1.004, 0.6], ["triangle", 2, 0.25]], attack: 0.6, release: 2.5, sustain: 0.85, cut: 500, level: 0.16 },
  bone: { partials: [["sine", 1, 1], ["sine", 2.57, 0.35], ["sine", 4.9, 0.08]], noise: 0.2, noiseHz: 1400, attack: 0.004, release: 0.6, sustain: 0, level: 0.2 },
  breath: { partials: [], noise: 1, noiseHz: 520, attack: 2.2, release: 3, sustain: 0.8, level: 0.07 },
  bow: { partials: [["sawtooth", 0.996, 0.5], ["sawtooth", 1.004, 0.5], ["sine", 0.5, 0.5]], attack: 2.8, release: 4, sustain: 0.85, cut: 620, vibrato: 0.35, level: 0.09 },
  iron: { partials: [["sine", 1, 1], ["sine", 2.09, 0.4], ["sine", 3.39, 0.18]], noise: 0.08, noiseHz: 3200, attack: 0.003, release: 2.2, sustain: 0, level: 0.11 },
  analog: { partials: [["sawtooth", 0.993, 0.5], ["square", 1.007, 0.3], ["sine", 0.5, 0.5]], attack: 1.6, release: 3, sustain: 0.8, cut: 750, level: 0.085 },
  analogBass: { partials: [["square", 1, 0.5], ["sine", 0.5, 1]], attack: 0.015, release: 0.3, sustain: 0, cut: 420, level: 0.22 },
  airy: { partials: [["sine", 1, 1], ["sine", 1.5, 0.3], ["triangle", 2.003, 0.15]], noise: 0.05, noiseHz: 1800, attack: 3.5, release: 5, sustain: 0.85, cut: 1600, level: 0.08 },
};

/**
 * Plays one note on `out` at time `at` for `dur` seconds (`vel` 0..1). `done` is called once everything is freed.
 * Returns a function that cuts the note short.
 */
export function playNote(
  ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer,
  voice: Voice, freq: number, at: number, dur: number, vel: number, done: () => void = () => {},
): () => void {
  const env = ctx.createGain(), nodes: AudioNode[] = [env], sources: AudioScheduledSourceNode[] = [];
  const struck = voice.sustain === 0;
  const hold = Math.max(voice.attack, dur);
  const end = struck ? at + voice.attack + voice.release : at + hold + voice.release;
  const peak = Math.max(0.0002, voice.level * vel);
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(peak, at + voice.attack);
  if (!struck) env.gain.setValueAtTime(Math.max(0.0002, peak * voice.sustain), at + hold);
  env.gain.exponentialRampToValueAtTime(0.0001, end);
  let last: AudioNode = env;
  if (voice.cut) {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = voice.cut;
    env.connect(f);
    nodes.push(f);
    last = f;
  }
  last.connect(out);
  const part = (level: number) => {
    const g = ctx.createGain();
    g.gain.value = level;
    g.connect(env);
    nodes.push(g);
    return g;
  };
  let lfo: GainNode | null = null;
  if (voice.vibrato) {
    const o = ctx.createOscillator();
    lfo = ctx.createGain();
    o.frequency.value = 5;
    lfo.gain.value = voice.vibrato * freq / 100;
    o.connect(lfo);
    nodes.push(o, lfo);
    sources.push(o);
  }
  for (const [wave, ratio, level] of voice.partials) {
    const o = ctx.createOscillator();
    o.type = wave;
    o.frequency.setValueAtTime(freq * ratio, at);
    if (voice.fall) o.frequency.exponentialRampToValueAtTime(freq * ratio * voice.fall, end);
    lfo?.connect(o.frequency);
    o.connect(part(level));
    nodes.push(o);
    sources.push(o);
  }
  if (voice.noise) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = noise;
    s.loop = true;
    f.type = "bandpass";
    f.frequency.value = voice.noiseHz ?? 1000;
    s.connect(f).connect(part(voice.noise));
    nodes.push(s, f);
    sources.push(s);
  }
  let left = sources.length;
  for (const s of sources) {
    s.onended = () => {
      if (--left > 0) return;
      for (const n of nodes) n.disconnect();
      done();
    };
    s.start(at);
    s.stop(end + 0.02);
  }
  return () => {
    for (const s of sources) s.stop(ctx.currentTime);
  };
}

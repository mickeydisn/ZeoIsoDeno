/**
 * The only part that touches WebAudio: four buses (music, ambience, effects, interface) into a soft limiter,
 * the short sounds, the notes of the music and the continuous layers of the ambience.
 * Works with a live `AudioContext` and with an `OfflineAudioContext` (essai/son.ts).
 */
import type { Note } from "./music/arrange.ts";
import type { ClipName } from "./catalog.ts";
import type { Plan } from "./music/piece.ts";
import type { Tone } from "./effects/effects.ts";
import type { Clip } from "./render/render.ts";
import { makeSamples } from "./render/samples.ts";
import { PieceStage } from "./music/stage.ts";
import { hertz } from "./music/theme.ts";
import type { Tones } from "./music/tones.ts";
import { playNote, VOICES } from "./music/voices.ts";

export type Bus = "music" | "ambience" | "effects" | "interface";
export const BUSES: readonly Bus[] = ["music", "ambience", "effects", "interface"];
export type Levels = Record<Bus, number>;

/** What `Sound` asks of the machine (the tests give a fake one). */
export interface Synth {
  now(): number;
  tones(tones: readonly Tone[], bus: Bus, gain: number, done: () => void): void;
  /** A rendered sound, once, `delay` seconds from now. */
  sample(clip: Clip, variant: number, bus: Bus, gain: number, pitch: number, delay: number, done: () => void, pan?: number): void;
  /** A rendered loop at this loudness; 0 stops it. */
  loop(name: ClipName, clip: Clip, bus: Bus, gain: number): void;
  stopSamples(): void;
  note(note: Note, at: number): void;
  /** Cuts the notes still sounding. */
  stopMusic(): void;
  /** Continuous layers, 0 to 1, reached slowly. null: all stops. */
  layers(levels: { wind: number; river: number; rain: number } | null): void;
  /** Plays a recorded piece on the music bus; `ended` once it is over or cannot be played. */
  track?(url: string, ended: () => void): void;
  /** Samples a second of the machine: the room of a piece is computed for it. */
  rate?: number;
  /** Plays a piece of the Sound Workshop on the music bus; `ended` after its last echo. */
  piece?(plan: Plan, tones: Tones, files: Readonly<Record<string, unknown>>, ended: () => void): void;
  /** Gives the next notes of the piece: call it a few times a second. */
  /** Makes ready one sound of a piece to come; false when all are. */
  piecePrepare?(tones: Tones): boolean;
  pieceTick?(): void;
  /** Cuts the highs of the ambience (seen from high up). */
  muffle?(hz: number): void;
  /** The volume of each bus, and of everything. */
  volumes(levels: Levels, master: number): void;
}

/** Seconds for a layer to move most of the way to its new level. */
const FADE = 1.5;
const LAYERS = {
  wind: { type: "lowpass", hz: 380, q: 0.7, gain: 0.16, swell: 0.07 },
  river: { type: "bandpass", hz: 900, q: 0.6, gain: 0.14, swell: 0.9 },
  rain: { type: "highpass", hz: 1800, q: 0.5, gain: 0.12, swell: 0 },
} as const;
type Layer = keyof typeof LAYERS;

/** Under 0.7 nothing changes; above, the peaks are rounded and never reach 1. */
export function limitCurve(x: number): number {
  const a = Math.abs(x);
  return a <= 0.7 ? x : Math.sign(x) * (0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25));
}

/** The answer of a valley: seven returns that thin out, over 1.3 s of noise that gets darker. */
function openAir(ctx: BaseAudioContext, random: () => number): AudioBuffer {
  const { sampleRate } = ctx, b = ctx.createBuffer(2, Math.floor(sampleRate * 1.3), sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let low = 0, power = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sampleRate, dark = 0.45 * Math.exp(-t * 3) + 0.04;
      low += dark * (random() * 2 - 1 - low);
      d[i] = low * Math.exp(-t * 5.2) * Math.min(1, t / 0.03);
    }
    for (let k = 0; k < 7; k++) d[Math.floor(sampleRate * (0.017 + 0.021 * k + 0.012 * random()))] += (random() < 0.5 ? -1 : 1) * 0.5 / (k + 1);
    for (const v of d) power += v * v;
    for (let i = 0; i < d.length; i++) d[i] /= Math.sqrt(power);
  }
  return b;
}

export function makeSynth(ctx: BaseAudioContext, random: () => number = Math.random): Synth {
  const master = ctx.createGain(), comp = ctx.createDynamicsCompressor(), clip = ctx.createWaveShaper();
  // a light hand on the whole, and the curve below for what still goes over
  comp.threshold.value = -16;
  comp.knee.value = 14;
  comp.ratio.value = 3;
  comp.attack.value = 0.012;
  comp.release.value = 0.3;
  clip.curve = Float32Array.from({ length: 2049 }, (_, i) => limitCurve(i / 1024 - 1));
  master.connect(comp).connect(clip).connect(ctx.destination);
  const buses = Object.fromEntries(BUSES.map((b) => {
    const g = ctx.createGain();
    g.connect(master);
    return [b, g];
  })) as Record<Bus, GainNode>;

  // the ambience goes through a lowpass, wide open on the ground
  const haze = ctx.createBiquadFilter();
  haze.type = "lowpass";
  haze.frequency.value = 12000;
  buses.ambience.disconnect();
  buses.ambience.connect(haze).connect(master);

  // everything done outside sounds in the same open place: some early returns, then a short dark tail
  const outside = ctx.createConvolver();
  outside.buffer = openAir(ctx, random);
  outside.connect(master);
  for (const [b, amount] of [["effects", 0.2], ["ambience", 0.12]] as const) {
    const send = ctx.createGain();
    send.gain.value = amount;
    buses[b].connect(send).connect(outside);
  }

  // two seconds of noise, shared by everything that needs it
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
  // a small room for the music: a second and a half of dying noise
  const room = ctx.createConvolver(), wet = ctx.createGain();
  const echo = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.5), ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = echo.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = (random() * 2 - 1) * (1 - i / d.length) ** 3;
  }
  room.buffer = echo;
  wet.gain.value = 0.35;
  room.connect(wet).connect(buses.music);
  const musicIn = ctx.createGain();
  musicIn.connect(buses.music);
  musicIn.connect(room);

  const noiseSource = () => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    return s;
  };

  const samples = makeSamples(ctx, buses);
  const notes = new Set<() => void>();
  let layers: Record<Layer, { level: GainNode; stop: () => void }> | null = null;

  const startLayer = (name: Layer) => {
    const def = LAYERS[name], s = noiseSource(), f = ctx.createBiquadFilter(), level = ctx.createGain();
    f.type = def.type;
    f.frequency.value = def.hz;
    f.Q.value = def.q;
    level.gain.value = 0;
    s.connect(f).connect(level).connect(buses.ambience);
    const nodes: AudioNode[] = [s, f, level], sources: AudioScheduledSourceNode[] = [s];
    // gusts and ripples: a slow oscillator moves the filter
    if (def.swell) {
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.frequency.value = def.swell;
      depth.gain.value = def.hz * 0.35;
      lfo.connect(depth).connect(f.frequency);
      nodes.push(lfo, depth);
      sources.push(lfo);
    }
    let left = sources.length;
    for (const src of sources) {
      src.onended = () => {
        if (--left === 0) for (const n of nodes) n.disconnect();
      };
      src.start();
    }
    const stop = () => {
      level.gain.setTargetAtTime(0, ctx.currentTime, FADE / 3);
      for (const src of sources) src.stop(ctx.currentTime + FADE);
    };
    return { level, stop };
  };

  const stage = new PieceStage(ctx, buses.music);
  let recorded: HTMLAudioElement | null = null;

  return {
    now: () => ctx.currentTime,
    rate: ctx.sampleRate,
    piece: (plan, tones, files, ended) => stage.play(plan, tones, files, ended),
    piecePrepare: (tones) => stage.prepare(tones),
    pieceTick: () => stage.tick(),
    track(url, ended) {
      if (typeof Audio === "undefined" || !(ctx instanceof AudioContext)) return ended();
      recorded?.pause();
      recorded = new Audio(url);
      recorded.onended = recorded.onerror = () => ended();
      ctx.createMediaElementSource(recorded).connect(buses.music);
      recorded.play().catch(ended);
    },
    tones(tones, bus, gain, done) {
      let left = tones.length;
      if (!left) return done(); // a sound that has no bip
      for (const t of tones) {
        const start = ctx.currentTime + (t.at ?? 0), end = start + t.dur;
        const env = ctx.createGain(), nodes: AudioNode[] = [env];
        env.gain.setValueAtTime(0.0001, start);
        env.gain.exponentialRampToValueAtTime(Math.max(0.0002, t.peak * gain), start + Math.min(0.008, t.dur / 4));
        env.gain.exponentialRampToValueAtTime(0.0001, end);
        env.connect(buses[bus]);
        let src: AudioScheduledSourceNode, pitch: AudioParam;
        if (t.wave === "noise") {
          const s = noiseSource(), f = ctx.createBiquadFilter();
          f.type = "lowpass";
          s.connect(f).connect(env);
          nodes.push(s, f);
          src = s;
          pitch = f.frequency;
        } else {
          const o = ctx.createOscillator();
          o.type = t.wave;
          o.connect(env);
          nodes.push(o);
          src = o;
          pitch = o.frequency;
        }
        pitch.setValueAtTime(t.from, start);
        pitch.exponentialRampToValueAtTime(t.to, end);
        src.onended = () => {
          for (const n of nodes) n.disconnect();
          if (--left === 0) done();
        };
        src.start(start);
        src.stop(end + 0.02);
      }
    },
    sample: samples.sample,
    loop: samples.loop,
    stopSamples: samples.stopAll,
    note(n, at) {
      const cut = playNote(ctx, musicIn, noise, VOICES[n.voice], hertz(n.midi), at, n.dur, n.vel, () => notes.delete(cut));
      notes.add(cut);
    },
    stopMusic() {
      recorded?.pause();
      recorded = null;
      stage.stop(2);
      for (const cut of notes) cut();
    },
    layers(want) {
      if (!want) {
        if (layers) for (const l of Object.values(layers)) l.stop();
        layers = null;
        return;
      }
      layers ??= { wind: startLayer("wind"), river: startLayer("river"), rain: startLayer("rain") };
      for (const name of Object.keys(LAYERS) as Layer[]) layers[name].level.gain.setTargetAtTime(want[name] * LAYERS[name].gain, ctx.currentTime, FADE / 3);
    },
    muffle(hz) {
      haze.frequency.setTargetAtTime(hz, ctx.currentTime, 0.8);
    },
    volumes(levels, all) {
      master.gain.setTargetAtTime(all, ctx.currentTime, 0.05);
      for (const b of BUSES) buses[b].gain.setTargetAtTime(levels[b], ctx.currentTime, 0.2);
    },
  };
}

let early: AudioContext | null = null;

/** Opens the audio output while the page loads, silent until the first gesture: opening it takes about 100 ms. */
export function prepareAudio(): void {
  if (typeof AudioContext !== "undefined") early ??= new AudioContext();
}

/** The real synth; null when the browser has no WebAudio. */
export function webSynth(): Synth | null {
  if (typeof AudioContext === "undefined") return null;
  const ctx = early ?? new AudioContext();
  early = null;
  if (ctx.state === "suspended" && !document.hidden) void ctx.resume();
  document.addEventListener("visibilitychange", () => void (document.hidden ? ctx.suspend() : ctx.resume()));
  const synth = makeSynth(ctx);
  const wake = <A extends unknown[]>(f: (...a: A) => void) => (...a: A) => {
    if (ctx.state === "suspended" && !document.hidden) void ctx.resume();
    f(...a);
  };
  return { ...synth, tones: wake(synth.tones), sample: wake(synth.sample) };
}

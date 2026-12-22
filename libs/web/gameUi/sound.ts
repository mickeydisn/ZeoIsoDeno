/// <reference lib="dom" />
/**
 * The game's sounds, all made in code with WebAudio (no audio file).
 * `Sound` decides what is played (which event, how loud, how many at once) and knows nothing of the browser:
 * it talks to a `Synth`, so it is tested alone. `webSynth` is the only part that touches WebAudio.
 */
import type { GameEvent } from "@iso-engine/game/types.ts";

export type SoundName = "pickup" | "chop" | "place" | "demolish" | "click" | "research" | "alert" | "workshop";

/** One note or one burst of filtered noise. `from`/`to` are in hertz, `dur`/`at` in seconds. */
export interface Tone {
  wave: "sine" | "triangle" | "square" | "noise";
  from: number;
  to: number;
  dur: number;
  peak: number;
  at?: number;
}

export const RECIPES: Record<SoundName, readonly Tone[]> = {
  pickup: [{ wave: "triangle", from: 520, to: 780, dur: 0.09, peak: 0.22 }],
  chop: [{ wave: "noise", from: 1400, to: 500, dur: 0.08, peak: 0.3 }, { wave: "triangle", from: 190, to: 90, dur: 0.12, peak: 0.25 }],
  place: [{ wave: "sine", from: 160, to: 80, dur: 0.16, peak: 0.3 }, { wave: "noise", from: 700, to: 300, dur: 0.06, peak: 0.14 }],
  demolish: [{ wave: "noise", from: 900, to: 120, dur: 0.4, peak: 0.28 }],
  click: [{ wave: "sine", from: 660, to: 520, dur: 0.04, peak: 0.14 }],
  research: [
    { wave: "sine", from: 523, to: 523, dur: 0.18, peak: 0.2 },
    { wave: "sine", from: 659, to: 659, dur: 0.18, peak: 0.2, at: 0.12 },
    { wave: "sine", from: 784, to: 784, dur: 0.35, peak: 0.2, at: 0.24 },
  ],
  alert: [{ wave: "square", from: 440, to: 440, dur: 0.1, peak: 0.1 }, { wave: "square", from: 330, to: 330, dur: 0.16, peak: 0.1, at: 0.14 }],
  workshop: [{ wave: "noise", from: 500, to: 250, dur: 0.07, peak: 0.12 }, { wave: "noise", from: 420, to: 220, dur: 0.07, peak: 0.09, at: 0.3 }],
};

/** What an event of the rules sounds like (null = silent). Only the player's own gestures: the citizens stay quiet. */
export function soundFor(e: GameEvent): SoundName | null {
  switch (e.type) {
    case "gesture":
      return e.item === "wood" ? "chop" : "pickup";
    case "taken":
      return "pickup";
    case "placed":
    case "stamped":
      return "place";
    case "pathChanged":
      return e.on ? "place" : "demolish";
    case "dismantled":
      return "demolish";
    case "unlocked":
      return "research";
    default:
      return null;
  }
}

/** How far a working workshop is heard, in tiles. */
export const WORKSHOP_RANGE = 8;

/** 1 next to the player, 0 from WORKSHOP_RANGE on: the nearest of the working workshops. */
export function workshopLoudness(me: { x: number; y: number }, working: readonly { x: number; y: number }[]): number {
  let best = 0;
  for (const p of working) best = Math.max(best, 1 - Math.hypot(p.x - me.x, p.y - me.y) / WORKSHOP_RANGE);
  return best;
}

/** The codes of `now` that were not in `before`. `before` null (first look at a game) says nothing. */
export function newCauses(before: ReadonlySet<string> | null, now: readonly string[]): string[] {
  return before ? now.filter((c) => !before.has(c)) : [];
}

export interface Synth {
  /** Plays a recipe at `gain` (0 to 1); calls `done` when it is over. */
  play(tones: readonly Tone[], gain: number, done: () => void): void;
  /** Starts or retunes the background air; 0 stops it. */
  ambient(gain: number): void;
  master(volume: number): void;
}

/** Sounds at the same time, the background air included. */
export const MAX_SOUNDS = 8;
/** The whole game is never louder than this. */
export const MASTER_CEILING = 0.5;

export class Sound {
  private synth: Synth | null = null;
  private volume = 0;
  private playing = 0;
  private air = false;
  private airOn = false;

  constructor(private make: () => Synth | null) {}

  /** To call on the player's first gesture: browsers refuse sound before it. */
  unlock(): void {
    if (this.synth) return;
    this.synth = this.make();
    this.apply();
  }

  setVolume(volume: number, muted = false): void {
    this.volume = muted ? 0 : Math.min(1, Math.max(0, volume));
    this.apply();
  }

  ambient(on: boolean): void {
    if (on === this.air) return;
    this.air = on;
    this.apply();
  }

  play(name: SoundName, gain = 1): boolean {
    const room = MAX_SOUNDS - (this.airOn ? 1 : 0);
    if (!this.synth || this.volume <= 0 || gain <= 0 || this.playing >= room) return false;
    this.playing++;
    this.synth.play(RECIPES[name], Math.min(1, gain), () => this.playing--);
    return true;
  }

  /** The sounds of one answer of the rules: each name once, however many events. */
  events(events: readonly GameEvent[]): void {
    const names = new Set<SoundName>();
    for (const e of events) {
      const n = soundFor(e);
      if (n) names.add(n);
    }
    for (const n of names) this.play(n);
  }

  private apply(): void {
    if (!this.synth) return;
    this.synth.master(this.volume * MASTER_CEILING);
    const on = this.air && this.volume > 0;
    if (on === this.airOn) return;
    this.airOn = on;
    this.synth.ambient(on ? 0.05 : 0);
  }
}

/** The real synth; null when the browser has no WebAudio. */
export function webSynth(): Synth | null {
  if (typeof AudioContext === "undefined") return null;
  const ctx = new AudioContext();
  const out = ctx.createGain();
  out.connect(ctx.destination);
  // two seconds of noise, shared by the bursts and the background air
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  let air: AudioBufferSourceNode | null = null;
  const noiseSource = () => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    return s;
  };
  document.addEventListener("visibilitychange", () => void (document.hidden ? ctx.suspend() : ctx.resume()));
  return {
    play(tones, gain, done) {
      void ctx.resume();
      let left = tones.length;
      for (const t of tones) {
        const start = ctx.currentTime + (t.at ?? 0), end = start + t.dur;
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, start);
        env.gain.exponentialRampToValueAtTime(Math.max(0.0002, t.peak * gain), start + 0.008);
        env.gain.exponentialRampToValueAtTime(0.0001, end);
        env.connect(out);
        let src: AudioScheduledSourceNode, pitch: AudioParam;
        if (t.wave === "noise") {
          const s = noiseSource(), f = ctx.createBiquadFilter();
          f.type = "lowpass";
          s.connect(f).connect(env);
          src = s;
          pitch = f.frequency;
        } else {
          const o = ctx.createOscillator();
          o.type = t.wave;
          o.connect(env);
          src = o;
          pitch = o.frequency;
        }
        pitch.setValueAtTime(t.from, start);
        pitch.exponentialRampToValueAtTime(t.to, end);
        src.onended = () => {
          env.disconnect();
          if (--left === 0) done();
        };
        src.start(start);
        src.stop(end + 0.02);
      }
    },
    ambient(gain) {
      air?.stop();
      air = null;
      if (gain <= 0) return;
      const s = noiseSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = "lowpass";
      f.frequency.value = 320;
      g.gain.setValueAtTime(0, ctx.currentTime);
      g.gain.linearRampToValueAtTime(gain, ctx.currentTime + 2);
      s.connect(f).connect(g).connect(out);
      s.start();
      air = s;
    },
    master(volume) {
      out.gain.value = volume;
    },
  };
}

/** The page's sounds: the menus set the volume, the game view plays. */
export const sound = new Sound(webSynth);

/** Unlocks on the first gesture, and makes every button of the page click. */
export function listenToPage(s: Sound = sound): void {
  const unlock = () => s.unlock();
  addEventListener("pointerdown", unlock, true);
  addEventListener("keydown", unlock, true);
  addEventListener("click", (e) => {
    if ((e.target as Element | null)?.closest?.("button")) s.play("click");
  }, true);
}

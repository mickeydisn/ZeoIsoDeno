/**
 * The music of « Dernier métro » as notes, bar after bar, from a seed: known before it is heard, so that the line (line.ts),
 * the town (town.ts) and the sound (band.ts) all read the same one. All times are beats. Pure.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import type { Track } from "../meta/progress.ts";

export type Level = "easy" | "normal" | "hard";
export const levelOf = (track: Track): Level => track === "3d" ? "normal" : track;

/** Beats of a bar, bars of an age, ages of a round: about 50 seconds an age. */
export const BAR = 4, AGE_BARS = 24, AGE_BEATS = BAR * AGE_BARS;
export const AGES = [4, 5, 7] as const;
export type Age = (typeof AGES)[number];
export const ageAt = (beat: number): Age => AGES[Math.max(0, Math.floor(beat / AGE_BEATS)) % AGES.length];
/** Bars before the first obstacle, and those kept free about a change of age. */
const INTRO = 2;

/** Beats a minute at the start, more at each age, and at most. */
export const PACE: Record<Level, { bpm: number; more: number; most: number }> = {
  easy: { bpm: 100, more: 3, most: 126 },
  normal: { bpm: 110, more: 4, most: 142 },
  hard: { bpm: 122, more: 4, most: 154 },
};
/** Tiles of the line for one beat. */
export const TILES_OF: Record<Level, number> = { easy: 4.4, normal: 5, hard: 5.5 };
export const bpmAt = (level: Level, beat: number): number => {
  const { bpm, more, most } = PACE[level];
  return Math.min(most, bpm + more * Math.max(0, Math.floor(beat / AGE_BEATS)));
};
/** Seconds since beat 0, and back: the tempo changes with the age only. */
export function secondsAt(level: Level, beat: number): number {
  let s = 0, b = 0;
  while (beat - b > AGE_BEATS) s += AGE_BEATS * 60 / bpmAt(level, b), b += AGE_BEATS;
  return s + (beat - b) * 60 / bpmAt(level, b);
}
export function beatAt(level: Level, seconds: number): number {
  let s = seconds, b = 0;
  for (;;) {
    const long = AGE_BEATS * 60 / bpmAt(level, b);
    if (s <= long) return b + s * bpmAt(level, b) / 60;
    s -= long, b += AGE_BEATS;
  }
}

/** Who plays: `lead` is only heard when its coin is taken. */
export type Voice = "kick" | "clap" | "hat" | "tock" | "bass" | "arp" | "pad" | "glass" | "lead" | "rise" | "boom";
export interface Note { at: number; voice: Voice; midi: number; vel: number; long: number }
/** calm: the start of an age; build; breath: no drum; full; turn: the bar before the next age. */
export type Section = "calm" | "build" | "breath" | "full" | "turn";
export interface Bar {
  n: number;
  age: Age;
  section: Section;
  notes: Note[];
  /** Where something may come: always half a beat after a beat, so that one acts on the beat. */
  accents: number[];
  /** The coins: the melody. */
  melody: Note[];
}

const sectionOf = (n: number): Section => {
  const b = n % AGE_BARS;
  return b < 4 ? "calm" : b < 12 ? "build" : b < 15 ? "breath" : b < AGE_BARS - 1 ? "full" : "turn";
};
/** Rows of four chords, semitones over the root; minor, open. */
const ROWS: number[][] = [[0, -4, 3, -2], [0, 3, -2, -4], [0, -4, -7, -2], [0, 5, -4, -2]];
/** The third of each chord, and a high note that is of it: all in the key. */
const third = (chord: number): number => [0, 5, -7].includes(chord) ? 15 : 16;
const HIGH: Record<number, number> = { 0: 7, 3: 7, 5: 0, [-2]: 10, [-4]: 0, [-7]: 0 };
const PENTA = [0, 3, 5, 7, 10];
/** The n-th note of the minor pentatonic over a root. */
const penta = (root: number, n: number): number => root + 12 * Math.floor(n / 5) + PENTA[((n % 5) + 5) % 5];

/** Patterns of accents of a bar, by how full it is. */
const RHYTHMS: Record<Level, Partial<Record<Section, number[][]>>> = {
  easy: { calm: [[2.5], [0.5]], build: [[0.5], [2.5], [0.5, 2.5]], breath: [[2.5]], full: [[0.5, 2.5], [2.5], [0.5, 2.5]] },
  normal: { calm: [[2.5], [0.5, 2.5]], build: [[0.5, 2.5], [0.5, 2.5], [1.5, 3.5], [2.5]], breath: [[2.5], [0.5]], full: [[0.5, 2.5], [0.5, 2.5, 3.5], [0.5, 1.5, 3.5], [0.5, 2.5]] },
  hard: { calm: [[0.5, 2.5]], build: [[0.5, 2.5], [0.5, 2.5, 3.5], [1.5, 3.5]], breath: [[0.5, 2.5], [2.5]], full: [[0.5, 1.5, 3.5], [0.5, 1.5, 2.5, 3.5], [0.5, 2.5, 3.5]] },
};
/** Where the notes of a melody may start in two bars. */
const PHRASES = [[0, 1, 1.5, 2.5, 3, 4, 5, 5.5, 6.5], [0, 0.5, 1.5, 2, 3, 4, 4.5, 5.5, 6, 7], [0, 1.5, 2, 3, 3.5, 4, 5.5, 6, 6.5], [0, 1, 2, 2.5, 3, 4, 5, 6, 6.5, 7]];

export class Score {
  /** The key, MIDI. */
  readonly root: number;
  private row: number[];
  private phrases: { at: number; step: number }[][];
  private made: Bar[] = [];

  constructor(readonly seed: number, readonly level: Level) {
    const rng = subRng(seed, "metro key");
    this.root = 33 + Math.floor(rng() * 5);
    this.row = ROWS[Math.floor(rng() * ROWS.length)];
    // two phrases by age: A A B A
    this.phrases = Array.from({ length: AGES.length * 2 }, (_, i) => {
      const own = subRng(seed, `metro phrase ${i}`);
      let step = Math.floor(own() * 4);
      return PHRASES[Math.floor(own() * PHRASES.length)].map((at) => {
        step += [-2, -1, -1, 1, 1, 2][Math.floor(own() * 6)];
        if (step < -1) step += 3;
        if (step > 7) step -= 3;
        return { at, step };
      });
    });
  }

  bar(n: number): Bar {
    return this.made[n] ??= this.make(n);
  }
  /** Beats a minute there. */
  bpm(beat: number): number {
    return bpmAt(this.level, beat);
  }
  /** Bars that are past are forgotten. */
  drop(n: number): void {
    if (n >= 0) delete this.made[n];
  }

  private make(n: number): Bar {
    const rng = subRng(this.seed, `metro bar ${n}`), t = n * BAR, section = sectionOf(n), kind = Math.floor(n / AGE_BARS) % AGES.length, age = AGES[kind], notes: Note[] = [];
    const chord = this.row[Math.floor(n / 2) % 4], bass = this.root + chord, fourth = n % 4 === 3, first = n % AGE_BARS === 0;
    const add = (voice: Voice, at: number, midi: number, vel: number, long = 0.25) => notes.push({ voice, at: t + at, midi, vel, long });
    const drums = section !== "breath" && section !== "turn";
    if (first && n) add("boom", 0, 0, 1, 4);
    if (drums) for (let i = 0; i < BAR; i++) add("kick", i, 0, i ? 0.85 : 1);
    if (section === "breath") add("kick", 0, 0, 0.55);
    if (drums && fourth && section === "full") add("kick", 3.75, 0, 0.6);
    if (section === "full" || (section === "build" && kind > 0)) add("clap", 1, 0, 0.8), add("clap", 3, 0, 0.9);
    if (section !== "calm" && section !== "turn") for (let i = 0; i < BAR; i++) add("hat", i + 0.5, 0, 0.8), section === "full" && (add("hat", i + 0.25, 0, 0.35), add("hat", i + 0.75, 0, 0.45));
    // the bass never falls on the kick alone: it answers it
    if (section !== "turn") for (const [at, up, vel] of BASS[(kind + (section === "full" ? 1 : 0)) % BASS.length]) add("bass", at, bass + up, vel * (section === "breath" ? 0.6 : 1), 0.45);
    // the wide chords, two bars each
    if (n % 2 === 0) {
      for (const up of [12, 19, 12 + third(chord), 26]) add("pad", 0, this.root + chord + up, section === "breath" ? 0.95 : 0.65, 8);
      if (kind > 0 || section === "breath") add("glass", 0, this.root + 36 + HIGH[chord], kind === 2 ? 0.8 : 0.5, 8);
    }
    // the small notes that turn: a chord broken over sixteen, never quite the same
    if (section !== "calm" || kind > 0) {
      const wide = [0, 7, 12, third(chord), 19, 24], shift = Math.floor(rng() * 6);
      for (let i = 0; i < 16; i++) {
        if ((i * 7 + shift) % 16 > (section === "full" ? 12 : section === "breath" ? 10 : 8)) continue;
        add("arp", i / 4, bass + 24 + wide[(i * 5 + shift) % 6], 0.35 + 0.3 * Math.abs(Math.sin((n * 16 + i) * 0.13)), 0.2);
      }
    }
    if (section === "turn") add("rise", 0, 0, 1, 4), [0, 1, 2, 2.5, 3, 3.25, 3.5, 3.75].forEach((at, i) => add("tock", at, 0, 0.35 + i * 0.06));
    // the melody of the coins
    const phrase = this.phrases[kind * 2 + (Math.floor(n / 2) % 4 === 2 ? 1 : 0)], half = n % 2 * BAR;
    const rests = n < 1 || (section === "calm" && n % AGE_BARS < 2 && n >= AGE_BARS);
    const melody: Note[] = rests ? [] : phrase.filter((p) => p.at >= half && p.at < half + BAR).map((p) => ({ voice: "lead", at: t + p.at - half, midi: penta(this.root + 36, p.step), vel: 0.9, long: 0.5 }));
    // the last bar before a change is a stream of them
    if (section === "turn") melody.splice(0, 9, ...Array.from({ length: 8 }, (_, i): Note => ({ voice: "lead", at: t + i / 2, midi: penta(this.root + 36, i), vel: 0.7 + i * 0.04, long: 0.5 })));
    const beats = RHYTHMS[this.level][section], quiet = n < INTRO || first || section === "turn";
    const accents = quiet || !beats ? [] : beats[Math.floor(rng() * beats.length)].map((a) => t + a);
    return { n, age, section, notes, accents, melody };
  }
}
const BASS: [at: number, up: number, vel: number][][] = [
  [[0.5, 0, 0.8], [1.5, 0, 0.9], [2.5, 0, 0.8], [3.5, 7, 0.7]],
  [[0.5, 0, 0.9], [0.75, 0, 0.5], [1.5, 12, 0.7], [2.5, 0, 0.9], [2.75, 0, 0.5], [3.5, 12, 0.7]],
  [[0, 0, 0.9], [0.75, 0, 0.7], [1.5, 0, 0.8], [2.25, 12, 0.5], [2.5, 0, 0.8], [3.25, 7, 0.6], [3.5, 0, 0.7]],
  [[0.25, 0, 0.7], [0.5, 0, 0.9], [1.25, 0, 0.6], [1.5, 12, 0.8], [2.25, 0, 0.7], [2.5, 0, 0.9], [3.25, 0, 0.6], [3.5, 7, 0.8]],
];

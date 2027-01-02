/**
 * How each age plays the theme: its scale, its tempo, its instruments. Data only.
 */
import type { Mode } from "./theme.ts";
import type { VoiceName } from "./voices.ts";

/** A percussion stroke: the instrument, its beat in the bar (0 to 4), its pitch (MIDI) and its strength. */
export type Stroke = readonly [voice: VoiceName, beat: number, midi: number, vel: number];

export interface Score {
  /** MIDI note of the tonic (the melody's octave). */
  root: number;
  mode: Mode;
  bpm: number;
  melody: VoiceName;
  /** Joins the melody an octave up at the second time through. */
  second?: VoiceName;
  chords?: { voice: VoiceName; style: "held" | "strum" | "arp" | "pulse" };
  bass?: { voice: VoiceName; beats: readonly number[] };
  drums: readonly Stroke[];
}

export const SCORES: readonly Score[] = [
  // 1 camp: a drum and a flute
  { root: 69, mode: "dorian", bpm: 76, melody: "flute", drums: [["drum", 0, 43, 1], ["drum", 1.5, 45, 0.5], ["drum", 2, 43, 0.7]] },
  // 2 hamlet: wood and plucked strings
  {
    root: 67, mode: "major", bpm: 84, melody: "wood", second: "pluck", chords: { voice: "pluck", style: "arp" },
    bass: { voice: "bass", beats: [0, 2] }, drums: [["handDrum", 2, 55, 0.4]],
  },
  // 3 town: bells
  {
    root: 72, mode: "mixolydian", bpm: 80, melody: "bell", second: "flute", chords: { voice: "pluck", style: "strum" },
    bass: { voice: "bass", beats: [0, 2] }, drums: [["drum", 0, 45, 0.6]],
  },
  // 4 stone city: organ and choir
  { root: 62, mode: "aeolian", bpm: 72, melody: "organ", second: "bell", chords: { voice: "choir", style: "held" }, bass: { voice: "bass", beats: [0] }, drums: [] },
  // 5 caravans: hand drum and reed
  {
    root: 64, mode: "dorian", bpm: 96, melody: "reed", second: "flute", chords: { voice: "pluck", style: "pulse" }, bass: { voice: "bass", beats: [0, 2.5] },
    drums: [["handDrum", 0, 50, 1], ["handDrum", 0.75, 62, 0.4], ["handDrum", 1.5, 62, 0.6], ["handDrum", 2, 50, 0.8], ["handDrum", 3, 62, 0.6], ["handDrum", 3.5, 62, 0.35]],
  },
  // 6 machines: clockwork
  {
    root: 65, mode: "major", bpm: 100, melody: "wood", second: "bell", chords: { voice: "gear", style: "arp" }, bass: { voice: "bass", beats: [0, 1, 2, 3] },
    drums: [["tick", 0, 96, 0.9], ["tick", 0.5, 96, 0.4], ["tick", 1, 96, 0.7], ["tick", 1.5, 96, 0.4], ["tick", 2, 96, 0.9], ["tick", 2.5, 96, 0.4], ["tick", 3, 96, 0.7], ["tick", 3.5, 96, 0.4], ["gear", 3.75, 60, 0.6]],
  },
  // 7 railway: the rhythm of a train
  {
    root: 67, mode: "mixolydian", bpm: 112, melody: "whistle", second: "reed", chords: { voice: "organ", style: "pulse" }, bass: { voice: "bass", beats: [0, 2] },
    drums: [["chuff", 0, 60, 1], ["chuff", 0.5, 60, 0.5], ["chuff", 0.75, 60, 0.35], ["chuff", 1, 60, 0.7], ["chuff", 2, 60, 1], ["chuff", 2.5, 60, 0.5], ["chuff", 2.75, 60, 0.35], ["chuff", 3, 60, 0.7]],
  },
  // 8 signal: radio tones
  {
    root: 69, mode: "major", bpm: 90, melody: "radio", second: "bell", chords: { voice: "pad", style: "held" }, bass: { voice: "bass", beats: [0, 1.5, 3] },
    drums: [["tick", 1, 96, 0.6], ["tick", 3, 96, 0.6], ["drum", 0, 40, 0.5]],
  },
  // 9 launch: a wide synthesiser
  {
    root: 62, mode: "major", bpm: 88, melody: "synth", second: "bell", chords: { voice: "pad", style: "held" }, bass: { voice: "bass", beats: [0, 2] },
    drums: [["drum", 0, 40, 0.8], ["handDrum", 2, 55, 0.4]],
  },
];

/** The score of each age, 1 to 7 and the worlds after: the merged ages play the caravans, the railway, then the last one. */
const OF_AGE = [1, 2, 3, 4, 5, 7, 9, 9];

/** The score of an age (anything else is brought back inside). */
export const scoreOf = (age: number): Score => SCORES[OF_AGE[Math.min(OF_AGE.length, Math.max(1, Math.round(age) || 1)) - 1] - 1];

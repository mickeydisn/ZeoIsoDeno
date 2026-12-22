/**
 * The mood of the music of each age: slow, dark and sparse. Data only; compose.ts writes the notes.
 */
import type { VoiceName } from "./voices.ts";

export interface Mood {
  id: "os" | "bois" | "fer" | "courant" | "vide";
  /** Last age that hears it. */
  until: number;
  /** MIDI note of the drone. */
  root: number;
  /** Semitones above the root that the piece may use. */
  scale: readonly number[];
  bpm: number;
  /** The long low notes. */
  pad: VoiceName;
  /** The few notes above. */
  motif: VoiceName;
  /** The soft beat, and the beats of a bar (of 4) where it falls. */
  pulse: VoiceName;
  beats: readonly number[];
  /** Air now and then: breath, wind in the machines. */
  air: VoiceName;
  /** Makes the piece as loud as the music of the first round (the volume the author likes). */
  loud: number;
}

const MINOR_PENTA = [0, 3, 5, 7, 10];

export const MOODS: readonly Mood[] = [
  // ages 1-2: bone, skins, breath
  { id: "os", until: 2, root: 38, scale: MINOR_PENTA, bpm: 52, pad: "deep", motif: "bone", pulse: "drum", beats: [0, 2.5], air: "breath", loud: 1.3 },
  // ages 3-5: strings and wood
  { id: "bois", until: 5, root: 40, scale: [0, 2, 3, 5, 7, 8, 10], bpm: 58, pad: "bow", motif: "pluck", pulse: "handDrum", beats: [0, 3], air: "breath", loud: 2.6 },
  // ages 6-7: iron pulse
  { id: "fer", until: 7, root: 36, scale: [0, 2, 3, 5, 7, 10], bpm: 66, pad: "bow", motif: "iron", pulse: "deep", beats: [0, 1, 2, 3], air: "chuff", loud: 2.7 },
  // ages 8-9: analog synth
  { id: "courant", until: 9, root: 33, scale: [0, 2, 3, 7, 9, 10], bpm: 72, pad: "analog", motif: "radio", pulse: "analogBass", beats: [0, 1.5, 2, 3.5], air: "airy", loud: 2.6 },
  // age 10: empty space
  { id: "vide", until: 10, root: 31, scale: [0, 2, 7, 9], bpm: 46, pad: "airy", motif: "bell", pulse: "deep", beats: [0], air: "breath", loud: 2.2 },
];

export const moodOf = (age: number): Mood => MOODS.find((m) => age <= m.until) ?? MOODS[MOODS.length - 1];

/**
 * The town's one theme, written as scale degrees (0 = the tonic, 7 = the tonic an octave up), so each age can play
 * it in its own scale. Pure data and pure functions: no WebAudio here.
 */

export type Mode = "major" | "dorian" | "mixolydian" | "aeolian";

/** Semitones above the tonic of the 7 degrees of each scale. */
export const SCALES: Record<Mode, readonly number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
};

export const BEATS_PER_BAR = 4;

/** The chord of each bar (its root degree). Only I, IV and V: none is diminished in the scales above. */
export const CHORDS: readonly number[] = [0, 0, 3, 0, 3, 0, 4, 0];

/** One note of the melody: a degree (null: a rest) and its length in beats. */
export type Step = readonly [degree: number | null, beats: number];

/** 8 bars. The first note of each bar belongs to its chord; the phrase ends long on the tonic. */
export const MELODY: readonly (readonly Step[])[] = [
  [[0, 1], [2, 1], [4, 2]],
  [[4, 1], [5, 1], [4, 2]],
  [[3, 1], [5, 1], [7, 2]],
  [[4, 3], [null, 1]],
  [[5, 1], [7, 1], [5, 1], [3, 1]],
  [[4, 2], [2, 1], [0, 1]],
  [[1, 1], [4, 1], [6, 1], [1, 1]],
  [[0, 4]],
];

/** The MIDI note of a degree (it may go below 0 or above 6: other octaves). */
export function midiOf(root: number, mode: Mode, degree: number): number {
  const octave = Math.floor(degree / 7);
  return root + 12 * octave + SCALES[mode][degree - 7 * octave];
}

/** The degrees of the three notes of the chord built on `degree`. */
export const triad = (degree: number): number[] => [degree, degree + 2, degree + 4];

export const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

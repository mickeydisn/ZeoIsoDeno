/**
 * Writes the notes of a whole piece from the theme and the score of an age. Pure: the times are in seconds from
 * the start of the piece.
 *
 * A piece: 2 bars of introduction, the theme 2 to 4 times (fuller after the first), 2 bars of ending on the tonic.
 * It lasts 60 to 90 seconds. The launch of the rocket has its own version: the same theme, building up.
 */
import { BEATS_PER_BAR, CHORDS, MELODY, midiOf, triad } from "./theme.ts";
import { type Score, scoreOf } from "./scores.ts";
import type { VoiceName } from "./voices.ts";

export type Part = "melody" | "chords" | "bass" | "drums";

export interface Note {
  t: number;
  dur: number;
  midi: number;
  voice: VoiceName;
  vel: number;
  part: Part;
}

export interface Piece {
  notes: readonly Note[];
  /** Seconds until the last note has been released. */
  length: number;
}

const INTRO_BARS = 2, END_BARS = 2, MIN_SECONDS = 60;

/** One bar of the piece: which bar of the theme (-1: none), and how full it is (0 intro, 1 plain, 2 full, 3 all out). */
interface Bar {
  theme: number;
  full: number;
}

function write(score: Score, bars: readonly Bar[], bpm: number): Piece {
  const beat = 60 / bpm, notes: Note[] = [];
  const { root, mode } = score;
  bars.forEach((bar, i) => {
    const start = i * BEATS_PER_BAR * beat;
    const add = (part: Part, voice: VoiceName, at: number, beats: number, midi: number, vel: number) =>
      notes.push({ part, voice, t: start + at * beat, dur: beats * beat, midi, vel });
    const chord = bar.theme < 0 ? 0 : CHORDS[bar.theme];
    if (bar.theme >= 0) {
      let at = 0;
      for (const [degree, beats] of MELODY[bar.theme]) {
        if (degree !== null) {
          add("melody", score.melody, at, beats * 0.95, midiOf(root, mode, degree), at === 0 ? 1 : 0.8);
          if (bar.full >= 2 && score.second) add("melody", score.second, at, beats * 0.9, midiOf(root, mode, degree) + 12, 0.35);
        }
        at += beats;
      }
    }
    const tones = triad(chord).map((d) => midiOf(root, mode, d) - 12);
    // the age's drum plays alone in the introduction; the bass comes with the theme
    if (score.chords && bar.theme >= 0) {
      const { voice, style } = score.chords;
      const vel = bar.full >= 2 ? 0.8 : 0.55;
      if (style === "held") tones.forEach((m) => add("chords", voice, 0, BEATS_PER_BAR, m, vel));
      if (style === "strum") for (const at of [0, 2]) tones.forEach((m, n) => add("chords", voice, at + n * 0.08, 1.5, m, vel));
      if (style === "pulse") for (const at of [1, 3]) tones.forEach((m) => add("chords", voice, at, 0.5, m, vel * 0.7));
      if (style === "arp") for (let n = 0; n < 8; n++) add("chords", voice, n / 2, 0.5, tones[[0, 1, 2, 1][n % 4]], vel * 0.7);
    }
    if (score.chords && bar.theme < 0) tones.forEach((m) => add("chords", score.chords!.voice, 0, BEATS_PER_BAR, m, 0.45));
    if (score.bass && bar.full > 0) for (const at of score.bass.beats) add("bass", score.bass.voice, at, 0.9, midiOf(root, mode, chord) - 24, 0.8);
    for (const [voice, at, midi, vel] of score.drums) if (bar.full > 0 || at === 0 || at === 2) add("drums", voice, at, 0.25, midi, vel * (bar.full === 0 ? 0.7 : 1));
  });
  return { notes: notes.sort((a, b) => a.t - b.t), length: bars.length * BEATS_PER_BAR * beat };
}

/** The last bar: the tonic chord, held, with the melody resting on the tonic. */
function ending(piece: Piece, score: Score, bpm: number): Piece {
  const beat = 60 / bpm, t = piece.length - END_BARS * BEATS_PER_BAR * beat, dur = END_BARS * BEATS_PER_BAR * beat;
  const note = (part: Part, voice: VoiceName, midi: number, vel: number): Note => ({ part, voice, t, dur: dur * 0.8, midi, vel });
  const tones = triad(0).map((d) => midiOf(score.root, score.mode, d) - 12);
  const held = [
    ...tones.map((m) => note("chords", score.chords?.voice ?? score.melody, m, 0.4)),
    note("melody", score.melody, score.root, 0.7),
  ];
  return { notes: [...piece.notes.filter((n) => n.t < t - 0.001), ...held], length: piece.length + 2 };
}

const themeBars = (full: number): Bar[] => MELODY.map((_, theme) => ({ theme, full }));
const rest = (n: number, full: number): Bar[] => Array.from({ length: n }, () => ({ theme: -1, full }));

/** The music of an age: 60 to 90 seconds. */
export function arrange(age: number): Piece {
  const score = scoreOf(age), bar = BEATS_PER_BAR * 60 / score.bpm;
  let times = 1;
  while ((INTRO_BARS + END_BARS + times * MELODY.length) * bar < MIN_SECONDS) times++;
  const bars = [...rest(INTRO_BARS, 0), ...themeBars(1)];
  for (let i = 1; i < times; i++) bars.push(...themeBars(2));
  bars.push(...rest(END_BARS, 1));
  return ending(write(score, bars, score.bpm), score, score.bpm);
}

/** The launch of the rocket: the wide version of the theme, a long build-up, then everything together. */
export function launchPiece(): Piece {
  const score: Score = { ...scoreOf(7), bpm: 100, second: "bell" };
  const beat = 60 / score.bpm, bars = [...rest(4, 0), ...themeBars(2), ...themeBars(3), ...rest(END_BARS, 3)];
  const piece = ending(write(score, bars, score.bpm), score, score.bpm);
  // the countdown: drum strokes closer and closer, and louder
  const roll: Note[] = [];
  for (let at = 0; at < 4 * BEATS_PER_BAR; at += at < 8 ? 1 : at < 12 ? 0.5 : 0.25) {
    roll.push({ part: "drums", voice: "drum", t: at * beat, dur: 0.2, midi: 40, vel: 0.25 + at / 32 });
  }
  return { notes: [...piece.notes, ...roll].sort((a, b) => a.t - b.t), length: piece.length };
}

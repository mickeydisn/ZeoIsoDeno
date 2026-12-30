/**
 * Writes one slow piece of 2 to 4 minutes for an age: a low drone that moves rarely, short motifs with long rests,
 * a soft pulse that comes and goes. No tune to hum. At night: lower, sparser, no pulse.
 * Pure: times in seconds, the random numbers are given.
 */
import type { Note, Piece } from "./arrange.ts";
import { moodOf } from "./moods.ts";

export const PIECE_SECONDS = { min: 130, max: 220 } as const;
/** Bars of one section: the pad changes, the pulse may enter or leave. */
const SECTION = 4;

export function compose(age: number, night = false, random: () => number = Math.random): Piece {
  const m = moodOf(age), beat = 60 / m.bpm, bar = 4 * beat, section = SECTION * bar;
  const seconds = PIECE_SECONDS.min + random() * (PIECE_SECONDS.max - PIECE_SECONDS.min);
  const sections = Math.max(4, Math.round(seconds / section));
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  const notes: Note[] = [];
  const add = (t: number, dur: number, midi: number, voice: Note["voice"], vel: number, part: Note["part"]) =>
    notes.push({ t, dur, midi, voice, vel: vel * m.loud, part });
  // the drone walks little: the root, then a step of the scale, then back
  const walk = [0, 0, pick(m.scale.slice(1)), 0, pick(m.scale.slice(1))];
  const motif = Array.from({ length: 4 }, () => pick(m.scale));
  for (let s = 0; s < sections; s++) {
    const at = s * section, root = m.root + (s === sections - 1 ? 0 : walk[s % walk.length]) - (night ? 2 : 0);
    const edge = s === 0 || s === sections - 1;
    add(at, section, root, m.pad, edge ? 0.6 : 0.85, "chords");
    if (s > 0) add(at + bar, section - bar, root + 7, m.pad, night ? 0.3 : 0.5, "chords");
    if (random() < 0.6) add(at + random() * (section - bar), bar * 1.5, root + 36, m.air, 0.35 + 0.3 * random(), "chords");
    // the motif: two or three notes of it, once or twice a section, sometimes not at all
    const phrases = edge ? (s === 0 ? 0 : 1) : random() < 0.25 ? 0 : night ? 1 : 1 + Math.floor(random() * 2);
    for (let p = 0; p < phrases; p++) {
      let t = at + (p * 2 + Math.floor(random() * 2)) * bar + beat * pick([0, 1, 2]);
      const from = Math.floor(random() * 3), length = night ? 2 : 2 + Math.floor(random() * 2);
      for (let i = from; i < Math.min(motif.length, from + length); i++) {
        add(t, beat * 1.5, m.root + (night ? 12 : 24) + motif[i] - (night ? 2 : 0), m.motif, 0.45 + 0.3 * random(), "melody");
        t += beat * pick([1, 1.5, 2, 3]);
      }
    }
    // the pulse: not at the ends, not at night, and it breathes
    if (!edge && !night && random() < 0.65) {
      for (let b = 0; b < SECTION; b++) {
        for (const x of m.beats) add(at + b * bar + x * beat, beat / 2, m.root + 12, m.pulse, (x === 0 ? 0.55 : 0.3) * (0.85 + 0.3 * random()), "drums");
      }
    }
  }
  notes.sort((a, b) => a.t - b.t);
  return { notes, length: sections * section + 6 };
}

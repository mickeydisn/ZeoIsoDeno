/**
 * A piece of slow music as data ("morceau"), made and saved in the Sound Workshop (tab Musique) and played by the
 * game from the same file (iso-config/game-sounds/morceau-*.json). `planOf` turns it into notes and slow curves.
 * Long evolution comes from the curves and from layers that enter one by one, not from stored audio. Pure.
 * The keys of the file are in French, as in the recipes of the Workshop.
 */
import { MELODY } from "./theme.ts";

/** Semitones of the scales. */
export const GAMMES = {
  dorien: [0, 2, 3, 5, 7, 9, 10],
  eolien: [0, 2, 3, 5, 7, 8, 10],
  mixolydien: [0, 2, 4, 5, 7, 9, 10],
  lydien: [0, 2, 4, 6, 7, 9, 11],
  penta: [0, 3, 5, 7, 10],
} as const;
export type Gamme = keyof typeof GAMMES;

/** How a track plays its instrument. */
export const JEUX = {
  tenu: "Accords tenus",
  boucle: "Boucle au tempo",
  basse: "Basse longue",
  phrase: "Petites phrases",
  arpege: "Notes égrenées",
  rare: "Notes rares",
  pulse: "Rythme écrit",
  theme: "Thème du village, très lent",
} as const;
export type Jeu = keyof typeof JEUX;

export interface Couche {
  /** Name of the instrument's file (ins-...). */
  instrument: string;
  nom?: string;
  jeu: Jeu;
  /** Mixer: dB, -1 to 1, and the two sends, 0 to 1. */
  gain: number;
  pan?: number;
  salle?: number;
  echo?: number;
  muet?: boolean;
  /** Semitones from the tonic of the piece. */
  hauteur: number;
  /** `tenu`: the steps of the scale stacked on the chord. */
  notes?: number[];
  /** Follows the chord of the section (else it stays on the tonic). */
  suit?: boolean;
  /** Another number, other notes. */
  motif?: number;
  densite?: number;
  /** Length of a note, in beats. */
  longueur?: number;
  /** `pulse`: eighths, "X" strong, "x" soft, "." nothing. */
  rythme?: string;
  /** Slow curves, 0 to 1: one point at the start of each section and one at the end. */
  volume: number[];
  filtre?: number[];
}

export interface Morceau {
  type: "morceau";
  format: 1;
  id: string;
  nom: string;
  note?: string;
  tempo: number;
  /** MIDI note of the tonic, around 38 (low). */
  tonique: number;
  gamme: Gamme;
  /** Step of the scale of each section's chord; it goes round. */
  accords: number[];
  sections: number;
  /** Bars of 4 beats in a section. */
  mesures: number;
  graine: number;
  /** When the game may play it. */
  ages: number[];
  moment: "jour" | "nuit" | "pluie";
  salle: { duree: number; sombre: number };
  echo: { division: number; retour: number; sombre: number };
  volume: number;
  couches: Couche[];
}

export const isPiece = (v: unknown): v is Morceau => (v as Morceau | null)?.type === "morceau" && Array.isArray((v as Morceau).couches);

export const LIMITS = { tracks: 14, sections: 24, bars: 16, tempo: [40, 140] } as const;

/** Why a piece cannot be played (empty: it is fine). `instruments`: the names there are. */
export function pieceProblems(p: Morceau, instruments?: ReadonlySet<string>): string[] {
  const out: string[] = [], n = (v: unknown, a: number, b: number) => typeof v === "number" && v >= a && v <= b;
  if (!n(p.tempo, ...LIMITS.tempo as [number, number])) out.push("tempo: 40 to 140");
  if (!(p.gamme in GAMMES)) out.push(`gamme: ${p.gamme}`);
  if (!n(p.tonique, 24, 60)) out.push("tonique: 24 to 60");
  if (!n(p.sections, 1, LIMITS.sections) || !n(p.mesures, 1, LIMITS.bars)) out.push("sections, mesures");
  if (!p.accords?.length) out.push("accords: empty");
  if (!p.couches.length || p.couches.length > LIMITS.tracks) out.push(`couches: 1 to ${LIMITS.tracks}`);
  p.couches.forEach((c, i) => {
    if (!(c.jeu in JEUX)) out.push(`track ${i + 1}: jeu ${c.jeu}`);
    if (instruments && !instruments.has(c.instrument)) out.push(`track ${i + 1}: no instrument ${c.instrument}`);
    for (const l of [c.volume, c.filtre]) if (l && !(l.length === p.sections + 1 && l.every((v) => n(v, 0, 1)))) out.push(`track ${i + 1}: curve of ${l.length} points`);
  });
  return out;
}

/** A small seeded generator, numbers in [0, 1[. */
export function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface PlanNote {
  track: number;
  t: number;
  dur: number;
  midi: number;
  /** Strength, 0 to 1. */
  vel: number;
  /** Seconds to rise and to die (held notes only). */
  rise: number;
  fall: number;
}

/** One strip of the mixer. */
export interface Strip {
  instrument: string;
  gain: number;
  pan: number;
  room: number;
  echo: number;
  /** [seconds, amplitude] and [seconds, hertz], straight lines between them. */
  level: [number, number][];
  cut: [number, number][];
}

export interface Plan {
  strips: Strip[];
  notes: PlanNote[];
  /** Seconds, the last echoes not counted. */
  length: number;
  tempo: number;
  echo: { seconds: number; back: number; dark: number };
  room: { seconds: number; dark: number };
  volume: number;
}

export const beatOf = (p: Morceau): number => 60 / p.tempo;
export const lengthOf = (p: Morceau): number => p.sections * p.mesures * 4 * beatOf(p);
export const cutHz = (v: number): number => 240 * 60 ** v;

/** The note of step `d` of the scale (any octave). */
export function stepOf(g: Gamme, d: number): number {
  const s = GAMMES[g], o = Math.floor(d / s.length);
  return 12 * o + s[d - o * s.length];
}

/** All the notes and curves. `seed` other than the file's: the same piece, other small choices. */
export function planOf(p: Morceau, seed = p.graine): Plan {
  const beat = beatOf(p), bar = 4 * beat, section = p.mesures * bar, length = lengthOf(p), notes: PlanNote[] = [];
  const at = (l: readonly number[], t: number) => {
    const x = Math.min(p.sections, Math.max(0, t / section)), i = Math.min(p.sections - 1, Math.floor(x));
    return l[i] + (l[i + 1] - l[i]) * (x - i);
  };
  p.couches.forEach((c, track) => {
    if (c.muet) return;
    const rnd = dice(seed * 1009 + track * 97 + (c.motif ?? 1) * 7), gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
    const heard = (s: number) => c.volume[s] > 0.001 || c.volume[s + 1] > 0.001;
    const chord = (s: number) => (c.suit === false ? 0 : p.accords[s % p.accords.length]);
    const note = (step: number) => p.tonique + c.hauteur + stepOf(p.gamme, step);
    const put = (t: number, dur: number, midi: number, vel: number, rise = 0, fall = 0) => {
      if (t < length && at(c.volume, t + (rise ? section / 2 : 0)) > 0.001 || rise) notes.push({ track, t: Math.max(0, t), dur, midi, vel: Math.min(1, Math.max(0.05, vel)), rise, fall });
    };
    // a hand is never exactly on the beat
    const loose = (t: number, by = 0.014) => t + gauss() * by, dens = c.densite ?? 0.5, len = (c.longueur ?? 2) * beat;

    if (c.jeu === "boucle") {
      for (let s = 0; s < p.sections; s++) {
        if (!heard(s) || (s && heard(s - 1))) continue;
        let e = s;
        while (e < p.sections && heard(e)) e++;
        put(s * section, (e - s) * section, p.tonique + c.hauteur, 1, 0.05, 1.5);
      }
    } else if (c.jeu === "tenu") {
      // a voice that keeps its note over several sections is one long note: no dip between two chords
      const fade = Math.min(9, section * 0.4), steps = c.notes?.length ? c.notes : [0];
      const open = new Map<number, number>();
      for (let s = 0; s <= p.sections; s++) {
        const want = new Set(s < p.sections && heard(s) ? steps.map((d) => note(chord(s) + d)) : []);
        for (const [m, from] of [...open]) if (!want.has(m)) {
          open.delete(m);
          put(Math.max(0, from * section - fade / 2), (s - from) * section + fade / 2, m, 0.9, fade, fade);
        }
        for (const m of want) if (!open.has(m)) open.set(m, s);
      }
    } else if (c.jeu === "basse") {
      for (let b = 0; b < p.sections * p.mesures; b++) {
        const s = Math.floor(b / p.mesures);
        if (!heard(s) || (b % 2 && rnd() > dens)) continue;
        put(loose(b * bar), len, note(chord(s)), 0.85 + 0.1 * rnd());
        if (rnd() < dens * 0.45) put(loose((b + (rnd() < 0.5 ? 0.625 : 0.75)) * bar), len * 0.5, note(chord(s)) + (rnd() < 0.6 ? 0 : 7), 0.5 + 0.2 * rnd());
      }
    } else if (c.jeu === "phrase") {
      // a question of a few notes, a breath, an answer with the same rhythm that comes home; the motif is the track's
      const m = dice((c.motif ?? 1) * 7919), cells = [[1, 1, 2], [1.5, 0.5, 2], [2, 1, 1], [0.5, 0.5, 1, 2], [3, 1], [1, 2, 1]], rhythm = cells[Math.floor(m() * cells.length)];
      let d = [0, 2, 4][Math.floor(m() * 3)];
      const line = rhythm.map((_, i) => i ? (d += [-2, -1, 1, 1, 2, 3][Math.floor(m() * 6)]) : d), slow = Math.max(1, len / beat / 2);
      for (let s = 0; s < p.sections; s++) {
        if (!heard(s)) continue;
        for (let b = 0; b + 1 < p.mesures; b += 4) {
          if (rnd() > dens) continue;
          let t = (s * p.mesures + b) * bar + (rnd() < 0.5 ? beat : 0);
          for (const answer of [false, true]) {
            if (answer && (b + 2 >= p.mesures || rnd() < 0.25)) break;
            const turn = rnd() < 0.3 ? 1 : 0;
            line.forEach((step, i) => {
              const end = i === line.length - 1, k = end ? (answer ? 0 : line[i]) : step + (answer ? turn : 0), long = rhythm[i] * beat * slow;
              if (!end && rnd() < 0.1) return void (t += long); // a note is left out now and then
              put(loose(t, 0.022), long * (end ? 1.6 : 1.05), note(chord(s) + k), 0.5 + 0.35 * Math.sin(Math.PI * (i + 0.7) / line.length) + 0.08 * gauss());
              t += long;
            });
            t += 2 * beat;
          }
        }
      }
    } else if (c.jeu === "arpege") {
      const steps = c.notes?.length ? c.notes : [0, 2, 4, 7], every = len / 2, order = dice((c.motif ?? 1) * 101), walk = Array.from({ length: 7 }, () => Math.floor(order() * steps.length)), skip = Array.from({ length: 7 }, order);
      for (let i = 0; i * every < length; i++) {
        const s = Math.floor(i * every / section);
        // seven steps against the four beats: the figure never falls twice in the same place
        if (s >= p.sections || !heard(s) || skip[i % 7] > dens || rnd() < 0.12) continue;
        put(loose(i * every, 0.016), len, note(chord(s) + steps[walk[i % 7]]), 0.4 + 0.3 * (i % 7 === 0 ? 1 : 0.4) + 0.25 * rnd());
      }
    } else if (c.jeu === "rare") {
      const steps = c.notes?.length ? c.notes : [0, 4, 7];
      for (let t = bar * (0.5 + rnd()); t < length; t += bar * (0.8 + 2.4 * rnd()) / Math.max(0.1, dens)) {
        const s = Math.floor(t / section), on = Math.round(t / beat * 2) / 2 * beat;
        if (!heard(s)) continue;
        const k = steps[Math.floor(rnd() * steps.length)];
        put(loose(on, 0.03), len, note(chord(s) + k), 0.35 + 0.45 * rnd());
        if (rnd() < 0.3) put(loose(on + 1.5 * beat, 0.03), len, note(chord(s) + k + (rnd() < 0.5 ? 2 : -3)), 0.25 + 0.25 * rnd());
      }
    } else if (c.jeu === "pulse") {
      const r = (c.rythme ?? "X...").replace(/[^Xx.]/g, "") || "X...";
      for (let i = 0; i * beat / 2 < length; i++) {
        const k = r[i % r.length], s = Math.floor(i * beat / 2 / section);
        if (k === "." || !heard(s) || rnd() > 0.6 + dens * 0.4) continue;
        put(loose(i * beat / 2, 0.008), len, p.tonique + c.hauteur, (k === "X" ? 0.85 : 0.42) + 0.12 * gauss());
      }
    } else {
      // the first half of the town's theme, each beat stretched: a memory of it
      const slow = Math.max(1, len / beat);
      for (let s = 0; s < p.sections; s++) {
        if (!heard(s) || rnd() > 0.35 + dens) continue;
        let t = s * section + bar;
        for (const [d, beats] of MELODY.slice(0, 2).flat()) {
          if (t >= (s + 1) * section) break;
          const k = d === null ? null : p.gamme === "penta" ? Math.round(d * 5 / 7) : d;
          if (k !== null) put(loose(t, 0.025), beats * slow * beat, note(k), 0.45 + 0.2 * rnd());
          t += beats * slow * beat;
        }
      }
    }
  });
  notes.sort((a, b) => a.t - b.t);
  const curve = (l: readonly number[], f: (v: number) => number): [number, number][] => l.map((v, i) => [i * section, f(v)]);
  return {
    notes, length, tempo: p.tempo, volume: 10 ** (p.volume / 20),
    strips: p.couches.map((c) => ({
      instrument: c.instrument, gain: 10 ** (c.gain / 20), pan: c.pan ?? 0, room: c.salle ?? 0, echo: c.echo ?? 0,
      level: curve(c.volume, (v) => v * v), cut: curve(c.filtre ?? c.volume.map(() => 1), cutHz),
    })),
    echo: { seconds: p.echo.division * beat, back: p.echo.retour, dark: p.echo.sombre }, room: { seconds: p.salle.duree, dark: p.salle.sombre },
  };
}

/** The pieces the game may play now; the ones made for this very moment first. */
export function piecesFor(all: readonly Morceau[], age: number, moment: Morceau["moment"]): Morceau[] {
  const mine = all.filter((p) => p.ages.includes(age)), now = mine.filter((p) => p.moment === moment);
  return now.length ? now : mine.filter((p) => p.moment === "jour");
}

/**
 * The notes of the instruments: an instrument is a recipe of the Workshop (iso-config/game-sounds/ins-*.json) with
 * the MIDI note it was written at. The few notes a piece needs are rendered once, in the worker, and moved a
 * little when played. Pure.
 */
import { type Recipe, renderRecipe } from "../atelier/atelier.ts";
import type { Morceau, Plan } from "./piece.ts";
import { type Clip, levelled, readSoundFile, type SoundFile, TARGET_DB } from "../render/render.ts";

/** What to render: `key` is how the player finds it. */
export interface ToneAsk {
  key: string;
  file: SoundFile;
  /** Semitones to move the recipe by. */
  shift: number;
  tempo: number;
  /** The room of a piece is asked at the rate of the audio context. */
  rate?: number;
}
export type Tones = Map<string, Clip>;

/** The effects that the mixer of the piece makes for all its tracks. */
const SENDS = new Set(["ping-pong", "grande-salle"]);
type Layer = { gen: string; p?: Record<string, unknown>; fx?: { fx: string; p?: Record<string, unknown> }[] };

/** The layer that beats time, if any: the loop must last a whole number of its rounds. */
const beating = (r: Recipe) => (r.couches as unknown as Layer[]).find((c) => c.gen === "sequence" || c.gen === "balais");

/** Notes near each other share one rendering (3 semitones for the held loops, 2 for the struck notes); the loops in time keep their speed: exact note. */
export function toneOf(file: SoundFile, midi: number): { shift: number; play: number } {
  if (file.note === undefined) return { shift: 0, play: 0 };
  const far = midi - file.note, near = file.recipe.boucle ? 6 : 4, shift = beating(file.recipe) ? far : Math.round(far / near) * near;
  return { shift, play: 2 ** ((far - shift) / 12) };
}
export const toneKey = (instrument: string, shift: number, tempo: number): string => `${instrument}|${shift}|${tempo}`;

export const roomFile = (duree: number, sombre: number): SoundFile => ({
  level: "music",
  recipe: { format: 1, id: "salle", duree: Math.min(7, duree * 0.8), couches: [{ gen: "impulsion", p: {} }], fx: [{ fx: "grande-salle", p: { duree, sombre, bouge: 0, dose: 1 } }] },
});
export const roomKey = (plan: Plan): string => `salle|${plan.room.seconds}|${plan.room.dark}`;

/** The renderings a plan needs; an instrument that is missing is left out. */
export function asksOf(plan: Plan, files: Readonly<Record<string, unknown>>, rate: number): ToneAsk[] {
  const asks = new Map<string, ToneAsk>();
  for (const n of plan.notes) {
    const name = plan.strips[n.track].instrument;
    if (!files[name]) continue;
    const file = readSoundFile(files[name]), { shift } = toneOf(file, n.midi), key = toneKey(name, shift, plan.tempo);
    if (!asks.has(key)) asks.set(key, { key, file, shift, tempo: plan.tempo });
  }
  asks.set(roomKey(plan), { key: roomKey(plan), file: roomFile(plan.room.seconds, plan.room.dark), shift: 0, tempo: plan.tempo, rate });
  return [...asks.values()];
}

/** Samples played before the start of a loop, as the engine does it. */
const LEAD = 1.5;

export function renderTone(ask: ToneAsk): Clip {
  const { file } = ask, rate = ask.rate ?? file.rate ?? 22050, r = file.recipe;
  if (r.couches.some((c) => c.gen === "impulsion")) return room(r, rate);
  const timed = (p?: Record<string, unknown>) => (p && "tempo" in p ? { ...p, tempo: ask.tempo } : p);
  const couches = (r.couches as unknown as Layer[]).map((c) => ({ ...c, p: timed(c.p), fx: c.fx?.map((f) => ({ ...f, p: timed(f.p) })) }));
  const fx = ((r.fx ?? []) as { fx: string; p?: Record<string, unknown> }[]).filter((f) => !SENDS.has(f.fx)).map((f) => ({ ...f, p: timed(f.p) }));
  const recipe = { ...r, couches, fx, hauteur: ((r.hauteur as number | undefined) ?? 0) + ask.shift } as unknown as Recipe;
  let offset = 0;
  const beat = beating(r);
  if (beat && r.boucle) {
    const steps = Math.round(Number(beat.p?.pas ?? 16)), step = beat.gen === "balais" ? 15 / ask.tempo : 60 / ask.tempo / Number(beat.p?.division ?? 4), round = steps * step;
    recipe.duree = round * Math.max(1, Math.round(r.duree / round));
    // the engine starts a loop a little after the first step: play it from where the figure begins
    offset = recipe.duree - Math.min(LEAD, recipe.duree);
  }
  const draws = r.boucle ? 1 : file.variants ?? 1, stereo = file.stereo ?? false, data: Float32Array[] = [], right: Float32Array[] = [];
  for (let i = 0; i < draws; i++) {
    const s = renderRecipe(recipe, rate, (r.graine ?? 1) + i + ask.shift * 31, stereo);
    levelled(s.right ? [s.samples, s.right] : [s.samples], rate, TARGET_DB.music + (file.gain ?? 0));
    data.push(s.samples);
    if (s.right) right.push(s.right);
  }
  return { rate, loop: !!r.boucle, data, ...(stereo ? { right } : {}), ...(offset ? { offset } : {}) };
}

/** The room alone, without the dry click, at a power of 1. */
function room(r: Recipe, rate: number): Clip {
  const s = renderRecipe(r, rate, 1, true), both = [s.samples, s.right!];
  let power = 0;
  for (const x of both) {
    x.fill(0, 0, Math.round(rate * 0.01));
    for (const v of x) power += v * v / 2;
  }
  for (const x of both) for (let i = 0; i < x.length; i++) x[i] /= Math.sqrt(power) || 1;
  return { rate, loop: false, data: [both[0]], right: [both[1]] };
}

/** Everything of a piece at once (tests, exports). */
export function tonesFor(plan: Plan, files: Readonly<Record<string, unknown>>, rate: number): Tones {
  return new Map(asksOf(plan, files, rate).map((a) => [a.key, renderTone(a)]));
}
export type { Morceau };

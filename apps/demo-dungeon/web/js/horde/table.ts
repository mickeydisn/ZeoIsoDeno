/** All the numbers of « Sept âges, une nuit », and the words of its bonuses. Pure data. */
import type { Level } from "../beasts/hero.ts";
import type { PowerId } from "./plan.ts";

/** Most of each that there are at once. */
export const MOST = { foes: 520, bolts: 320, gems: 460, shots: 90, rings: 24, fires: 60, marks: 28, arcs: 140, pops: 160, bursts: 160 } as const;
/** Life and harm of the monsters, how many come. */
export const HARDNESS: Record<Level, { life: number; harm: number; many: number; score: number }> = {
  easy: { life: 0.78, harm: 0.6, many: 0.85, score: 0.7 },
  normal: { life: 0.92, harm: 0.85, many: 0.95, score: 1 },
  hard: { life: 1.12, harm: 1.25, many: 1.08, score: 1.6 },
};
/** `speed`: tiles a second. `blade`: its own blow, at the nearest one, every `rest` seconds; stronger with each level. */
export const HERO = { life: 100, speed: 6, half: 0.3, mends: 0.6, spared: 0.4, blade: { rest: 0.5, reach: 2.6, open: 2.3, harm: 11, more: 0.11, push: 2.6 }, magnet: 2.4 };
/** A hero without life falls, and stands up at the heart after so many seconds, longer each time, with a share of its life. */
export const FALL = { long: 4, more: 1, most: 8, back: 0.6 };
/** What is to be kept: what it mends a second once left alone; what a new chapter, one more piece of town give. */
export const HEART = { mends: 3, after: 5, passes: 0.5, grows: 30, takes: 0.3 };
/** Seconds before the first block rises. */
export const OPENS = 1.5;

export interface FoeKind { life: number; speed: number; harm: number; size: number; half: number; gem: number }
/** The small ones, the hunters, those that break blocks, those that throw; then the boss. */
export const SMALL = 0, HUNTER = 1, BRUTE = 2, CASTER = 3, BOSS = 4;
const kinds = (life: number, harm: number, gem: number, speed: number, size: readonly number[]): FoeKind[] => [
  { life, speed: speed * 1.12, harm: harm * 0.7, size: size[0] * 0.8, half: 0.24, gem },
  { life: life * 2.2, speed, harm, size: size[0] * 1.05, half: 0.32, gem: gem * 2 },
  { life: life * 6.5, speed: speed * 0.62, harm: harm * 1.8, size: size[1], half: 0.5, gem: gem * 6 },
  { life: life * 2.6, speed: speed * 0.8, harm: harm * 1.3, size: size[2], half: 0.32, gem: gem * 3 },
];
export interface Stage {
  /** Seconds until its boss comes; monsters there are at once, at first and at the end. */
  long: number;
  many: readonly [number, number];
  foes: FoeKind[];
  boss: { life: number; harm: number; size: number; speed: number; rest: number };
  /** The life of the heart there. */
  heart: number;
}
/** The chapters, as they are for three of them; with four they lie between. */
const STAGES: readonly Stage[] = [
  { long: 78, many: [14, 65], foes: kinds(9, 7, 1, 2.7, [1.6, 1.35, 1.05]), boss: { life: 900, harm: 20, size: 1.9, speed: 2.6, rest: 2.6 }, heart: 1000 },
  { long: 78, many: [30, 130], foes: kinds(21, 9, 2, 3, [1.35, 1.4, 1.15]), boss: { life: 3600, harm: 26, size: 1.9, speed: 2.9, rest: 2.2 }, heart: 2200 },
  { long: 78, many: [70, 260], foes: kinds(50, 13, 3, 3.3, [1.3, 1.5, 1.2]), boss: { life: 11000, harm: 36, size: 2.2, speed: 3.1, rest: 1.9 }, heart: 4500 },
];
const mix = <T>(a: T, b: T, t: number): T => typeof a === "number" ? a + ((b as number) - a) * t as T : Array.isArray(a) ? a.map((v, i) => mix(v, (b as T[])[i], t)) as T : Object.fromEntries(Object.entries(a as object).map(([k, v]) => [k, mix(v, (b as Record<string, unknown>)[k], t)])) as T;
/** The stage of chapter `i` of `n`. */
export function stageOf(i: number, n: number): Stage {
  const t = i / Math.max(1, n - 1) * 2, k = Math.min(1, Math.floor(t)), s = mix(STAGES[k], STAGES[k + 1], t - k);
  return n > 3 ? { ...s, long: 58 } : s;
}
/** A wave: its seconds; its gate warns first, then a share of all runs in at once, others follow until the calm. `first`: those there at the start. */
export const WAVE = { long: 34, warns: 5, calm: 12, rush: 0.34, first: 8 };
/** Every third wave is a big one: at its calm, the night stops until the player says « Prêt ». */
export const BIG = 3;
/** Gates that are open at each wave of a chapter, the last one with the boss; the share that comes by the gate that warned; tiles before a gate where they come. */
export const GATES = { opens: [[1, 1, 2, 2], [1, 2, 2, 2], [2, 2, 2, 2], [2, 2, 2, 2]], share: 0.65, near: 30 };
/** A monster nearer than that to the hero (tiles of way) goes for it: the small, the hunters, the breakers, the throwers; it gives up so much farther. Breakers see a block so far. */
export const SENSES = { hero: [4.5, 7, 0, 8], more: 3.5, breaker: 6 };
/** Tiles the town grows by itself, on each side, with each new chapter. */
export const GROWS = 1;
/** Breakers and throwers there are at once at most: at first, more with each chapter. */
export const FEW = { breakers: [2, 2], throwers: [3, 3] } as const;
/** An elite: every so many seconds, how much more life, how much larger. */
export const ELITE = { every: 38, life: 7, size: 1.45, gem: 14, heals: 18 };
/** Seconds between two chapters: all fall. */
export const PASSING = { long: 3.6, widen: 1.3, wave: 13 };
/** What a level asks, in worth of gems; after so many blocks a level only gives life. */
export const needOf = (level: number): number => Math.round(6 + level * 8 + level ** 2 * 2.5);
export const BLOCKS = 30;
export const HIGHEST = 5;
/** Blocks of the same power whose middles are so near strengthen each other. */
export const NEAR = 10;
/** Seconds without a kill that end a row; the rows that are told. */
export const ROW = { rest: 0.75, told: [25, 50, 100, 200, 400] };
export const SCORE = { kill: 5, level: 120, age: 1500, won: 4000, life: 20 };
/** A block: its life, what it mends a second once it is left alone, seconds until it acts. */
export const WALLS = { life: 200, more: 40, mends: 14, after: 4, rises: 0.9 };

/** What lies on the ground by a block, for the hero to walk to: the two turrets he carries, the bonuses that act at once. */
export type TurretKind = "arrow" | "fire" | "storm" | "surge";
export type BonusKind = "freeze" | "magnet" | "heal" | "aura" | "fury";
export type PickupKind = TurretKind | BonusKind;
export type EffectKind = "freeze" | "aura" | "fury";
/** What a block of each power gives; the heart gives `HEARTS`, one after the other. */
export const GIVES: Record<PowerId, PickupKind> = { tower: "arrow", forge: "fire", chapel: "storm", fountain: "surge", clock: "freeze", store: "magnet", life: "heal" };
export const HEARTS: readonly BonusKind[] = ["fury", "aura"];
/** Seconds until it is there again, by the force of the block (of the heart: by the chapter); a turret: once it is destroyed. */
export const COMES: Record<PickupKind, readonly number[]> = {
  arrow: [12, 11, 10, 9, 8],
  fire: [14, 13, 12, 11, 10],
  storm: [22, 19, 17, 15, 13],
  surge: [24, 21, 19, 17, 15],
  freeze: [32, 29, 26, 23, 20],
  magnet: [20, 17, 15, 13, 11],
  heal: [30, 27, 24, 21, 18],
  aura: [24, 22, 20, 18, 16],
  fury: [24, 22, 20, 18, 16],
};
/** Seconds after a block rose until its first one; the hero takes it from so near. */
export const FIRST = 1.5, TAKES = 1;
/** What a bonus and a turret strike with grows so much with each chapter. */
export const GROWN = 1.2;
/** A turret: its shots by the force of its block; `life`, what it mends a second once left alone, what a monster on it takes of it (share of its harm, a second). */
export const TURRET = {
  life: [140, 170, 200, 240, 280], mends: 8, after: 4, wears: 0.8,
  /** Tiles between two, at least; from so far it is taken back. */
  apart: 0.9, take: 1.3,
  /** Seconds between two pulses of a lightning or a wave turret, by its level. */
  pulse: { storm: [2.4, 2.2, 2.0, 1.8, 1.6], surge: [3.4, 3.2, 3.0, 2.8, 2.6] },
  arrow: { reach: [7, 7.5, 8, 8.5, 9], rest: [0.8, 0.68, 0.58, 0.5, 0.42], many: [1, 1, 2, 2, 3], harm: [8, 10, 11, 13, 14], speed: 24 },
  fire: { reach: [7.5, 8, 8.5, 9, 9.5], rest: [2.3, 2.1, 1.9, 1.7, 1.5], many: [1, 2, 2, 3, 3], harm: [14, 18, 22, 27, 34], burst: [1.35, 1.5, 1.65, 1.8, 2], flies: 0.75, burns: [0, 0, 5, 7, 10] },
} as const;
/** The bonuses, by the force of their block. */
export const BONUS = {
  /** Lightning from the hero, from one to the next, several times over. */
  storm: { bolts: [2, 2, 3, 3, 4], links: [8, 10, 12, 15, 18], harm: [30, 36, 44, 54, 68], reach: 11, jump: 4.5 },
  /** A wave from the hero that throws all far back. */
  surge: { far: [9, 10, 11, 12, 13], harm: [10, 13, 17, 22, 28], push: 22, speed: 22, wet: 3, slow: 0.5 },
  /** All monsters stand still, the boss goes at half. */
  freeze: { long: [4, 4.5, 5, 6, 7] },
  /** A circle round the hero that strikes all in it. */
  aura: { long: [7, 8, 9, 10, 11], r: [2.6, 2.9, 3.2, 3.5, 3.8], harm: [7, 9, 11, 14, 18], every: 0.3 },
  /** A new weapon for a while: the blow goes all round, farther, faster, stronger; the hero too is faster. */
  fury: { long: [7, 8, 9, 10, 11], reach: 1.6, rest: 0.5, harm: 2.6, push: 2.2, speed: 1.2 },
  /** Shares of their whole the hero, the heart and each block get back. */
  heal: { hero: [0.5, 0.6, 0.7, 0.85, 1], heart: [0.1, 0.13, 0.16, 0.2, 0.25], blocks: 0.5 },
} as const;
/** Life a block of life adds to the hero. */
export const HEARTY = 8;
/** What two neighbours of those powers do together. */
export const TOGETHER = { burst: 1.3, share: 0.45, bolts: 3 };
export interface Pair { of: readonly [PowerId, PowerId]; name: string; says: string }
export const PAIRS: readonly Pair[] = [
  { of: ["tower", "forge"], name: "Flèches de feu", says: "les tourelles à flèches explosent" },
  { of: ["fountain", "chapel"], name: "Eau et foudre", says: "la vague lance des éclairs" },
];

/** How each block is shown: its sign, its colour, what it gives. */
export const SAYS: Record<PowerId, { sign: string; color: string; does: string; says: string }> = {
  tower: { sign: "bow", color: "#ffe08a", does: "Tourelle à flèches", says: "Donne une tourelle à poser sur un chemin" },
  forge: { sign: "flame", color: "#ff8a3c", does: "Tourelle à braises", says: "Donne une tourelle de feu à poser sur un chemin" },
  chapel: { sign: "bolt", color: "#c79bff", does: "Orage", says: "Donne un orage d'éclairs" },
  fountain: { sign: "drop", color: "#6fc8ff", does: "Onde", says: "Donne une onde qui repousse tout" },
  clock: { sign: "timer", color: "#9fe8ff", does: "Gel", says: "Donne l'arrêt du temps" },
  store: { sign: "gem", color: "#9dff8a", does: "Aimant", says: "Donne un aimant à gemmes" },
  life: { sign: "heart", color: "#ff7a9a", does: "Grand soin", says: "Donne un grand soin, +8 de vie" },
};
/** What lies on the ground: its French name, its sign, its colour. */
export const PICKS: Record<PickupKind, { label: string; sign: string; color: string }> = {
  arrow: { label: "Tourelle à flèches", sign: "bow", color: "#ffe08a" },
  fire: { label: "Tourelle à braises", sign: "flame", color: "#ff8a3c" },
  storm: { label: "Orage", sign: "bolt", color: "#c79bff" },
  surge: { label: "Onde", sign: "drop", color: "#6fc8ff" },
  freeze: { label: "Gel", sign: "timer", color: "#9fe8ff" },
  magnet: { label: "Aimant", sign: "gem", color: "#9dff8a" },
  heal: { label: "Grand soin", sign: "heart", color: "#ff7a9a" },
  aura: { label: "Aura", sign: "star", color: "#fff2b0" },
  fury: { label: "Furie", sign: "star", color: "#ff5a4a" },
};

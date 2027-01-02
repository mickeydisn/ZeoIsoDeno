/**
 * What an arena holds (arena.ts): the shapes of its things, the shapes of its blows and the figures of its rules. Imports
 * no other part of the fight at play, so that the moves may read it.
 */
import type { Boost } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import type { Kind, Role } from "./catalog.ts";
import type { Weapon } from "./hero.ts";

export interface Spot {
  x: number;
  y: number;
}
export interface Beast extends Spot {
  id: number;
  role: Role;
  kind: Kind;
  /** The beasts it came with. */
  group: number;
  home: Spot;
  /** The height of its feet over 0, and over the ground when it leaps. */
  z: number;
  lift: number;
  /** Where it looks, radians from x. */
  heading: number;
  half: number;
  /** What it is doing, for how long, and how long until it may strike again. */
  state: string;
  clock: number;
  cool: number;
  /** The animation, and where in its four frames. */
  pose: { name: string; at: number };
  emoji: string;
  /** Seconds the emoji still shows. */
  said: number;
  /** Where it is going or striking, and where from. */
  aim: Spot;
  from: Spot;
  /** Seconds the player has been out of its reach. */
  lost: number;
  /** A boss: 1 or 2, how long the fight lasts, how many blows since its last breath. */
  phase: number;
  fight: number;
  blows: number;
  /** When it appears, on the clock of the dungeon. */
  born: number;
  /** Of the move it makes (moves.ts): its part, its animation, the way it turns, whether a blow does not stop it; the last one made. */
  step: number;
  anim: string;
  spin: number;
  firm: boolean;
  last: string;
  /** Seconds it is stunned for, it is slowed for. */
  daze: number;
  slow: number;
  /** It fell once already, and was raised. */
  risen: boolean;
  /** Of a twist (twists.ts): it wears a mask, blows from before do next to nothing. */
  masked?: boolean;
  /** How large it is: more than 1, the elite of a seal. */
  size: number;
  /** It comes with a wave, to an altar; until then it is "away". */
  wave: boolean;
  /** The boss while a seal holds it: nothing wakes or touches it. */
  shut: boolean;
  /** What it has left of its life, out of `whole`; seconds since it was last struck. */
  life: number;
  whole: number;
  struck: number;
  /** The way that blow pushed it, radians. */
  knock: number;
  /** Life the fire of the player still takes from it. */
  burn?: number;
  /** To the player: straight, and by the way there. */
  near: number;
  way: number;
}
/** Something thrown: it flies straight until it meets the player, a wall or the ground. */
export interface Shot extends Spot {
  h: number;
  vx: number;
  vy: number;
  vh: number;
  size: number;
  age: number;
  harm: number;
  /** What pulls it down; more than 0: it is lobbed, over all, and does no harm itself. */
  fall: number;
  /** The beast that threw it. */
  by?: number;
  /** Thrown by the player, at the beasts: with what, whom it met, whether it is on its way back; a bomb: its harm. */
  mine: { held: Weapon; met: Set<number>; back: boolean; harm?: number; heavy?: boolean; returned?: boolean } | null;
}
/** A piece of ground that is marked, then rises: the same rise as the buildings when the dungeon appears. */
export interface Zone {
  cells: { x: number; y: number; z: number; when: number; tall: number }[];
  age: number;
  /** Seconds it is marked before it rises, and until all of it has sunk again. */
  delay: number;
  end: number;
  /** Seconds each piece stays up; more than STAY: bad ground, it hurts all that time. */
  stay: number;
  /** How hard it throws the player, and what it takes from its life; null: only a mark. */
  hurts: Hurts | null;
  from: Spot;
  /** The beast that raised it, or -1: the player, and with what. */
  by: number;
  held: Weapon;
}
export type Hurts = readonly [power: number, harm: number];
/** A boost in its court; `away`: seconds before it is back, then less than 0: since it is. */
export interface Gift extends Spot {
  boost: Boost;
  z: number;
  away: number;
  /** Seconds it lasts, if not as usual (Infinity: until another is taken); it never comes back; the block it lies at. */
  lasts?: number;
  once?: boolean;
  lot?: number;
}
/** A cube of dust or light. */
export interface Bit extends Spot {
  h: number;
  vx: number;
  vy: number;
  vh: number;
  age: number;
  life: number;
  size: number;
  light: boolean;
  /** Its colour, or that of the dungeon. */
  tint?: string;
}
/** A blow that landed: where, what it took, on whom. */
export interface Hit extends Spot {
  h: number;
  harm: number;
  age: number;
  on: "hero" | "boss" | "beast";
}
export interface Prey extends Spot {
  z: number;
  /** Tiles a second. */
  vx: number;
  vy: number;
}
export type Shape = (dx: number, dy: number) => boolean;
export const cone = (a: number, r: number, open: number): Shape => (x, y) => {
  const off = Math.atan2(y, x) - a;
  return x * x + y * y <= r * r && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < open / 2;
};

export const lane = (a: number, long: number, wide: number): Shape => (x, y) => {
  const u = x * Math.cos(a) + y * Math.sin(a), v = y * Math.cos(a) - x * Math.sin(a);
  return u > 0.4 && u < long && Math.abs(v) < wide / 2;
};

/** The angle between two ways. */
export const gap = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** It can be touched: it lives, is not under the ground, and no seal holds it. */
export const there = (b: Beast): boolean => b.life > 0 && b.lift > -0.5 && !b.shut;
export const SHIELD = 0.1, GRAVITY = 14;

/** The colour of the blood of the player, and of a blow on a beast. */
export const RED = "#ff3b3b", SPARK = "#fff1b8";
/** Seconds a blow is still told of, and a boost is there before it can be taken: one sees it come. */
export const TOLD = 0.8, COMING = 0.35;
/** Seconds nothing touches the player after a blow. */
export const SAFE = 1;
/** Seconds the ground stays up once risen. */
export const STAY = 0.55;
/** Seconds a dodge at the last moment stuns a monster, a boss, and until a boss is caught again; a strike asked for too soon is kept so long. */
export const CAUGHT = 1.6, CAUGHT_BOSS = 1, WARY = 7, KEPT = 0.25;
/** Seconds between two throws of the field while the player moves. */
export const REFRESH = 0.1;
/** What the elite of a seal is, beside its like. */
export const ELITE = { size: 1.4, life: 2.6 };
/** Until its wave comes. */
export const AWAY = { state: "away", lift: -3 };
export const HALVES: Record<Role, number> = { hunter: 0.3, brute: 0.38, caster: 0.3, boss: 0.45 };
/** The room each takes from the others. */
export const WIDTH: Record<Role, number> = { hunter: 0.45, brute: 0.6, caster: 0.45, boss: 0.95 };

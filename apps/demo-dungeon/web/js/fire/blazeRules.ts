/** The figures of a quarter that burns (blaze.ts) and the shapes of what is in it. */
import type { DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import type { Level } from "../beasts/hero.ts";
import type { GiftId } from "./gifts.ts";
import type { Burns, Stuff } from "./quarters.ts";

/** How many of each by size: fires, those that start later, wells, homes with people, gifts at once. */
export const COUNTS: Record<DungeonSize, { fires: number; later: number; wells: number; people: number; gifts: number; barrels: number }> = {
  small: { fires: 2, later: 10, wells: 3, people: 4, gifts: 3, barrels: 3 },
  medium: { fires: 3, later: 13, wells: 4, people: 6, gifts: 3, barrels: 4 },
  large: { fires: 3, later: 15, wells: 5, people: 8, gifts: 4, barrels: 5 },
};
/** By difficulty: how fast the fire spreads, how much it hurts, the lives, how many more fires start, and how long between them. */
export const HARD: Record<Level, { spread: number; harm: number; lives: number; more: number; gap: number }> = {
  easy: { spread: 0.85, harm: 0.7, lives: 4, more: 0.75, gap: 1.2 }, normal: { spread: 1.3, harm: 1, lives: 3, more: 1, gap: 1 }, hard: { spread: 2.3, harm: 1.25, lives: 3, more: 1.35, gap: 0.8 },
};
/** From a quarter to the next: fires more, and the share of the time between them that is left. */
export const RAMP = { more: 0.5, gap: 0.97 };
/** The last fires start all together. */
export const FINALE = 3;
/** Heat a tile in full fire gives its neighbour each second, how far it reaches, and what a tile loses by itself. */
export const HEAT = 0.13, REACH = 4.2, COOLS = 0.03;
/** Seconds a fire takes to be full; a tile stays wet; coals sleep before they start again; between two fires that start, the first after, and what is left of it once all is out. */
export const GROWS = 5, WET = 16, COALS = 7, LATER = 9, FIRST = 8, REST = 2.5;
/** The jet: tiles it reaches, half its opening (radians), fire it puts out a second, seconds of a full tank and to fill it. */
export const JET = { reach: 4.6, open: 0.42, force: 0.75, lasts: 12, fills: 1.5 };
/** Tiles a second (it stands still while it sprays), and how fast the jet turns, radians a second. */
export const SPEED = 4.2 * 1.7, TURNS = 16;
/** Seconds before what is on fire bursts, tiles it takes with it. The rocket: the whole quarter. */
export const BURST = { fuse: 11, reach: 2.9, rocket: 24, barrel: 7 };
/** After a burst: the embers of a dome and how far past the blast; how far the steam of a boiler throws; the burning puddle of oil. */
export const DOME = { embers: 6, far: 5 }, STEAM = { beyond: 2, steps: 10, step: 0.35 }, OIL = { share: 0.6, most: 6 };
/** The great wave: tiles it runs, seconds it takes, flames put out by hand to have it. */
export const WAVE = { reach: 7, takes: 0.7, needs: 18 };
/** Seconds between two flames of one row. */
export const ROW = 2.5;
/** Tiles about its flame the jet drowns; tiles farther than the jet one goes to a flame by oneself. */
export const SPLASH = 1.3, STEP_IN = 2.5;
/** Seen from behind: radians aside of where one looks within which the jet goes onto a flame. */
export const HELPS = 0.5;
/** Tiles about a well, a door, a switch, a gift, the gate; seconds to call people out and to throw a switch. */
export const NEAR = { well: 1.3, door: 1.35, gift: 0.9, gate: 2.2 }, CALLS = 0.7, THROWS = 0.8;
/** People that follow at once; the share of a house gone at which those inside are lost. */
export const BAND = 3, LOST = 0.45;
/** Under this share of the houses saved, all is lost. */
export const KEEP = 0.5;
/** Seconds nothing hurts after a fall, and it takes to be back. */
export const SAFE = 2.5, BACK = 1.4;

export interface Cell {
  /** Its place in the grid, its middle, its ground, how high it stands. */
  at: number;
  x: number;
  y: number;
  z: number;
  top: number;
  lot: number;
  unit: number;
  stuff: Stuff;
  is: Burns;
  /** 1: it catches. How much it burns, 0 to 1. What is left to burn. */
  heat: number;
  fire: number;
  left: number;
  /** Seconds it is still wet; foam holds for good; coals that start again in so many. */
  wet: number;
  foam: boolean;
  coals: number;
  state: "whole" | "fire" | "ash" | "gone";
}
/** Part of a lot that bursts: its seconds left once it burns. */
export interface Fuse { cells: number[]; x: number; y: number; z: number; top: number; left: number; whole: number; lit: boolean; done: boolean; rocket: boolean;
  /** A barrel in the street: seconds it is still wet. */
  barrel?: { wet: number } }
/** The switch of a house with current. */
export interface Switch { lot: number; x: number; y: number; z: number; held: number; off: boolean }
export interface Folk {
  lot: number;
  /** Its door, then where they are once out. */
  door: { x: number; y: number };
  x: number;
  y: number;
  z: number;
  look: number;
  goes: number;
  state: "home" | "calls" | "follows" | "flees" | "safe" | "lost";
  held: number;
}
export interface Gift { id: GiftId; x: number; y: number; z: number; away: number }
/** A page on fire: where it left, where it falls, its age. */
export interface Ember { x: number; y: number; h: number; tx: number; ty: number; to: number; age: number; long: number }
/** Something seen for a while: a blast, a splash, water that falls, a shock. */
export interface Flash { kind: "blast" | "splash" | "drop" | "shock" | "steam" | "wave" | "saved"; x: number; y: number; z: number; r: number; age: number; long: number }
/** Points: a flame (times the row), a house saved, somebody brought to the gate; once it is won, a whole quarter and each life left. */
export const POINTS = { flame: 10, house: 250, person: 500, kept: 1000, life: 200 };
/** How many times a flame counts: one more each four in a row. */
export const TIMES = 5;
export const timesOf = (combo: number): number => Math.min(TIMES, 1 + Math.floor(combo / 4));
/** Points that fly up from where they were won. */
export interface Pop { points: number; x: number; y: number; z: number; age: number; big: boolean }
export interface Input { dx: number; dy: number; sprays: boolean; facing: number;
  /** Seen from behind: the way the camera looks, radians on the ground. The jet goes there; `aim` and the walk to a flame are not used. */
  view?: number;
  /** The great wave, once it is ready. */
  wave?: boolean;
  /** Where the pointer asks for water; `to`: the flame it holds, one goes there when it is too far. */
  aim?: { x: number; y: number; to?: number } }

export interface Hero {
  x: number;
  y: number;
  look: number;
  lives: number;
  /** How well it is, 0 to 1; its water, 0 to `holds`. */
  life: number;
  water: number;
  holds: number;
  sprays: boolean;
  /** The flame the jet is on, or would be; -1: none in reach. */
  on: number;
  /** Flames put out one after the other, seconds since the last one; how near the great wave is, 0 to 1. */
  combo: number;
  row: number;
  power: number;
  /** Seconds since: it was hurt, shocked, fell. */
  hurt: number;
  shocked: number;
  fell: number;
  back: number;
  held: Partial<Record<GiftId, number>>;
  dry: boolean;
}

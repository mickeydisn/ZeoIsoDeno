/** The files of the animals (iso-config/3d-animals): written by apps/game-3d/tools/animals, read by `beast.ts`. */

export type Triple = [number, number, number];
/** Offset in bytes in <name>.bin, then number of values. */
export type Range = [number, number];

/** Scales of the whole numbers of the .bin file. */
export const POSITION_ONE = 8192, NORMAL_ONE = 127, UV_ONE = 65535;

/** A bone turns about its place; `parent` is -1 for the root and always comes before. */
export interface Bone {
  name: string;
  parent: number;
  /** At rest, in metres: x to its left, y up, z forward. */
  at: Triple;
}

/** Three bones from the top of a leg to its hoof; `bend` 1 = the middle joint bends forward, -1 backward. */
export interface Leg {
  name: string;
  bend: number;
  bones: number[];
  foot: Triple;
}

/** A way of going: when each leg lifts (share of the cycle), and its step in metres. */
export interface Gait {
  phase: Record<string, number>;
  /** Share of the cycle a hoof stays on the ground. */
  duty: number;
  /** How far a hoof goes back under the body while on the ground. */
  stride: number;
  lift: number;
  bob: number;
  pitch?: number;
  /** Metres the head goes to and fro at each step (a hen). */
  nod?: number;
  /** Metres the whole body leaves the ground (a rabbit). */
  hop?: number;
}

/** How the head goes down to the grass: turns of the neck and head, and how far the neck moves. */
export interface Graze {
  neck: number;
  head: number;
  drop: number;
  reach: number;
  chest: number;
  /** How far and how often the head goes for a bite (a hen pecks deep and fast). */
  bite?: number;
  bites?: number;
}

/**
 * Where a kind lives: "meadow", "wood", "any" (both) or "pen" (never wild: only the rules show it). "wary" keeps its
 * distance instead of running.
 */
export type Where = "meadow" | "wood" | "any" | "pen";

/** How a kind lives: animals in a flock, metres a second, tiles of fear, roaming, room and body, tint in the game. */
export interface HerdData {
  where: Where;
  mind: "flee" | "wary";
  count: [number, number];
  walk: number;
  run: number;
  fear: number;
  roam: number;
  room: number;
  body: number;
  tone: Triple;
}

export interface AnimalFile {
  herd: HerdData;
  bones: Bone[];
  legs: Leg[];
  nose: Triple;
  height: number;
  gaits: { graze: Graze; walk: Gait; run: Gait };
  mesh: Record<"position" | "normal" | "uv" | "joint" | "weight" | "index", Range>;
}

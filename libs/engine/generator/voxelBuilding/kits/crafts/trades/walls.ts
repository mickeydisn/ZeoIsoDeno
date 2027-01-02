/**
 * What the houses two tiles wide of the workshops of ages 2 and 3 share (slimHouse.ts draws their roofs): the walls of
 * each roof group, their doors and windows. A trade gives the rest (`AtelierTrade`, one file each).
 */
import type { Primitive } from "../../../../../asset/voxelEnv/types.ts";
import { rod } from "../../camp/camp.ts";
import { box, type Rng } from "../../drawing/hameauOutils.ts";
import type { SlimTrade } from "../../houses/slimHouse.ts";
import { FLOOR, glazing, groundFloor, storey } from "./industry.ts";

export type AtelierGroup = "timber2" | "stone2" | "fire2" | "brick3" | "iron3" | "works4" | "vault6";

/** What differs from one workshop to the next. */
export interface AtelierTrade {
  kind: string;
  /** The roof group, with its walls and, at age 3, its taller eave. */
  group: AtelierGroup;
  /** The trade's colours: `tint_<kind>` (its awning) and the roles of its own things. */
  palette: Record<string, string>;
  /** What fills the wide opening of a wall along N (x -0.42..0.42, y -0.66..-0.36, z 0..0.7). */
  goods(rng: Rng): Primitive[];
  /** The work things of the stall of a straight wall (x -0.42..0.42, y -0.68..-0.34, z under 0.7). */
  works(rng: Rng): Primitive[];
  /** A small mark of the trade on its closed walls (along N, y about -0.55, z under 1). */
  mark?(): Primitive[];
  /** What is the trade's own in place of its group's: walls, covering, end, tip... (slimHouse.ts). */
  own?: Partial<SlimTrade>;
}

/** The ground worked in front of the stall. */
export const floor = (role: string): Primitive => box(role, 0.94, 0.26, 0.024, 0, -0.56, 0);

/** The colours every workshop shares. */
export const ATELIER_PALETTE: Record<string, string> = {
  legs: "#4a3b30", skin: "#e0ac82", linen: "#e6ddc4", beamDark: "#5a3f2a", stoneA: "#b4ada0", stoneB: "#8d877d", stoneC: "#a29b8f",
  brickA: "#96503c", brickB: "#84442f", cutPale: "#c2bdae", plaster: "#e0d3b3",
  cut: "#a8a395", cutTop: "#c2bdae", brickPale: "#b4735a", dark: "#1d1510", smoke: "#c9c4bc",
};

type How = "door" | "window" | "blank";

/** A door of planks with its iron, in a frame of `frame`. */
export const door = (frame: string): Primitive[] => [
  box(frame, 0.46, 0.09, 0.82, 0, -0.5, 0), box("door", 0.34, 0.06, 0.74, 0, -0.54, 0),
  box("wIron", 0.3, 0.02, 0.035, 0, -0.575, 0.18), box("wIron", 0.3, 0.02, 0.035, 0, -0.575, 0.52), box("wIron", 0.04, 0.03, 0.04, 0.11, -0.58, 0.38),
  box(frame, 0.5, 0.16, 0.05, 0, -0.62, 0),
];
/** A window with its small cross, in a frame of `frame`. */
export const window = (frame: string, x: number, z = 0.34, w = 0.26): Primitive[] => [
  box(frame, w + 0.09, 0.09, w + 0.09, x, -0.5, z), box("glass", w, 0.04, w, x, -0.545, z + 0.045),
  box("beamDark", 0.025, 0.02, w, x, -0.57, z + 0.045), box("beamDark", w, 0.02, 0.025, x, -0.57, z + 0.045 + w / 2), box(frame, w + 0.14, 0.12, 0.04, x, -0.52, z - 0.04),
];
const openingIn = (how: How, frame: string, rng: Rng): Primitive[] => how === "door" ? door(frame) : how === "window" ? window(frame, rng() < 0.5 ? -0.14 : 0.14) : [];

/** Courses of blocks over the wall's face, staggered; `roles` in turn. */
const courses = (roles: string[], rows: number, h: number, per: number, z0 = 0.02): Primitive[] => {
  const out: Primitive[] = [];
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i <= per; i++) {
      const w = 1 / per, x = -0.5 + i * w - (r % 2) * (w / 2);
      const a = Math.max(-0.5, x), b = Math.min(0.5, x + w);
      if (b - a > 0.05) out.push(box(roles[(r + i) % roles.length], b - a - 0.02, 0.04, h - 0.02, (a + b) / 2, -0.47, z0 + r * h));
    }
  }
  return out;
};

/** The ground wall along N of a group, 1 high. */
export function groundWall(group: AtelierGroup, how: How, rng: Rng): Primitive[] {
  if (group === "brick3" || group === "iron3") return groundFloor("cut", how);
  const out: Primitive[] = [box(`wall_${group}`, 1, 0.09, 1, 0, -0.43, 0)];
  if (group === "timber2") {
    // planks, a rail and the studs of the frame
    for (let i = 0; i < 8; i++) out.push(box("beamDark", 0.012, 0.02, 1, -0.4 + i * 0.115, -0.475, 0));
    out.push(box("beamDark", 1, 0.06, 0.07, 0, -0.47, 0.9), box("beamDark", 1, 0.06, 0.07, 0, -0.47, 0.05));
    for (const x of [-0.46, 0.46]) out.push(box("beamDark", 0.08, 0.06, 1, x, -0.47, 0));
    if (how === "blank") out.push(rod([-0.42, -0.49, 0.1], [0.42, -0.49, 0.9], 0.028, 0.028, "beamDark", 4));
  } else if (group === "stone2") {
    out.push(...courses(["stoneA", "stoneC", "stoneB"], 5, 0.19, 3));
  } else if (group === "fire2") {
    out.push(...courses(["brickA", "brickB"], 3, 0.14, 4), box("beamDark", 1, 0.1, 0.07, 0, -0.47, 0.44));
    for (const x of [-0.46, 0, 0.46]) out.push(box("beamDark", 0.07, 0.05, 0.5, x, -0.47, 0.5));
  }
  out.push(...openingIn(how, "beamDark", rng));
  return out;
}

/** The storey of an age 3 wall over its ground floor, up to `top`: brick piers, a great window. */
export const upperWall = (top: number): Primitive[] => storey("brickA", "brickB", top, glazing(0, FLOOR + 0.14, 0.62, Math.min(0.5, top - FLOOR - 0.24), "cutPale"));

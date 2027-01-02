/**
 * The houses two tiles wide of the harvest camp (age 1), of the farm (age 2) and of the workshops (ages 2 and 3): the
 * drawing of one of their 8 tiles (blockCells.ts, `slimShape`). The roof's cross-section is the one of its roof group
 * (slimRoofs.ts), so that two trades of a group share a house without a step; the covering, the walls, the end of the house
 * (hip or gable, open or closed), what stands on the roof and its tip are the trade's (`SlimTrade`). Pure.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { turnPrim } from "../../model/parts.ts";
import { openingFrame } from "../crafts/craftHouse.ts";
import { rotation } from "../../../../asset/voxelEnv/primitives.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import { box, moved, type Rng } from "../drawing/hameauOutils.ts";
import { outers, PROFILE, ridgeZ, type RoofGroup, type RoofLook, type RoofTile, roofTile, slimRoof } from "./slimRoofs.ts";

export type { RoofGroup, RoofLook, RoofTile };
/** The roof of each trade: trades of one group may share a house. */
export const ROOF_OF: Readonly<Record<string, RoofGroup>> = {
  lumber: "thatch", gatherer: "thatch", rootpicker: "thatch", fibrepicker: "thatch", flaxpicker: "thatch",
  hunter: "hide", trapper: "hide", stonepicker: "hide", nursery: "nursery",
  carpenter: "timber2", ropewalk: "timber2", loom: "timber2", stonecutter: "stone2", grinder: "stone2", engraver: "stone2",
  kiln: "fire2", tarpit: "fire2", smelter2: "fire2", smelter3: "brick3", bakery: "brick3", alchemist: "brick3", forge: "iron3", framer: "iron3", sharp3: "iron3",
  seed4: "works4", smith4: "works4", power6: "vault6", crusher6: "vault6", glass6: "vault6", milk6: "vault6",
  kitchen: "hearth", smokehouse: "hearth", henhouse: "barn", stable: "barn", goat: "barn", sheep: "barn", reaper: "crop", sower: "crop",
};

/** Roof and wall colours of the groups, and the roles of their coverings. */
export const GROUP_PALETTE: Record<string, string> = {
  roof_thatch: "#c3a052", thatchLight: "#d9bb6c", thatchDark: "#8f7238", thatchCrown: "#cfae5c",
  roof_hide: "#8c4e34", hideH: "#9b5a3b", hideHB: "#7a4229", bone: "#e8e0cc", rope: "#cbb784",
  roof_nursery: "#3f7f80", nurseryLine: "#2f6263",
  roof_hearth: "#b8502e", hearthLine: "#8e3a20",
  roof_barn: "#8a6a4a", barnLine: "#6a4f36", barnPale: "#a3825d",
  roof_crop: "#c9962f", cropPale: "#dcb04a", cropDark: "#9c7222",
  wall_thatch: "#6b4a30", wall_hide: "#6b4a30", wall_hearth: "#d4b98c", wall_barn: "#b38a5c", wall_crop: "#c2955a",
  roof_timber2: "#a5652f", shinglePale: "#c08446", shingleMid: "#b3743a", shingleDark: "#7a4820",
  roof_stone2: "#77716c", slabPale: "#98928a", slabDark: "#5a5550",
  roof_fire2: "#75362a", fireLine: "#4e2018", firePale: "#9a4c36",
  roof_brick3: "#6b6d70", leadPale: "#8b8d8e", leadMid: "#7b7d80", slabMid: "#857f78",
  roof_iron3: "#3f4956", tileDark: "#2b323c", tilePale: "#5a6676",
  wall_timber2: "#b98a5a", wall_stone2: "#a39e93", wall_fire2: "#8b7364", wall_brick3: "#96503c", wall_iron3: "#a8a395",
  wall_nursery: "#bfae7e", wall_lumber: "#6b4a30", post: "#6e5035", woodDark: "#43311f",
};

/** What tells a trade from another. Everything along N stands in front of y = -0.46, below the eave. */
export interface SlimTrade {
  kind: string;
  /** A closed wall along N, with the door, a window or nothing. */
  wall(how: "door" | "window" | "blank", rng: Rng, group: RoofGroup): Primitive[];
  /** The wide opening along N, with the trade's goods. */
  open(rng: Rng, group: RoofGroup): Primitive[];
  /** A small mark of the trade on its closed walls. */
  mark?(): Primitive[];
  /** The posts or log ends of an outer corner (at -x, -y). */
  corner(): Primitive[];
  /** The stripes of the stall's awning. */
  awning: readonly [string, string];
  /** The whole bay of a stall along N, for a trade whose walls are not the common ones: else the common frame and awning. */
  stall?(rng: Rng, params: ParamTree): Primitive[];
  /** The work things of the stall of a straight wall, in and in front of its bay (x -0.42..0.42, y -0.68..-0.34, z under 0.7). */
  works(rng: Rng, params: ParamTree): Primitive[];
  /** What stands over the roofs, at (0, 0), drawn for a ridge at 1.85: readable at the four turns. */
  emblem(): Primitive[];
  /** The tip of the roof in place of `emblem`: drawn on Head0, z from the ridge (0), its foot sunk in the roof. */
  tip?(): Primitive[];
  /** Where the tip stands on Head0: the middle of the house's end unless given; (0.5, -0.4) is over a gable's front. */
  tipAt?: readonly [number, number];
  /** The roof group, when the kind alone does not say it (the two smelters). */
  roof?: RoofGroup;
  /** The colours, the covering and the gable of its roof. */
  look?: RoofLook;
  /** The end of its houses: a hip, or a gable over the front (N) of its four corners. */
  end?: "hip" | "gable";
  /** Walls from 1 up to the eave of a taller group, along N. */
  upper?(how: "door" | "window" | "blank", rng: Rng): Primitive[];
  /** What stands in the outer corner of the trade's end (-, -): tower, crane, wheel... The eave is `lift` higher than 1.16. */
  feature?(rng: Rng, lift: number): Primitive[];
  /** The walls and the inside of an open end, in place of the walls of cells 0 and 1 (null: the walls as usual). */
  head?(cell: 0 | 1, rng: Rng): Primitive[] | null;
  /**
   * What the front of its four corners bears, over the walls: drawn around the middle of the house's end (x = 0, along N),
   * then cut in two halves. Boxes and hulls only. `tail`: the end that closes a house alone.
   */
  front?(tail: boolean): Primitive[];
  /** What stands on the roof of a cell, inside the tile: vents, skylights, dormers. The outer side of a straight tile is N. */
  top?(cell: number, t: RoofTile, rng: Rng): Primitive[];
}

/** The awning of a stall along N: striped boards from under the eave, their valance, two posts. */
export function awning([a, b]: readonly [string, string]): Primitive[] {
  const tilt = Math.atan2(0.18, 0.25), out: Primitive[] = [];
  for (const x of [-0.45, 0.45]) out.push(box("post", 0.05, 0.05, 0.8, x, -0.66, 0));
  for (let i = 0; i < 6; i++) {
    const x = -0.4 + i * 0.16, role = i % 2 ? b : a;
    out.push(box(role, 0.16, 0.3, 0.04, x, -0.56, 0.86, 0, tilt), box(role, 0.11, 0.025, 0.07, x, -0.69, 0.72));
  }
  return out;
}

/** The half of a front (x = 0 in its middle) that falls on a corner tile: its middle is the tile's E side, or its W one. */
function halfFront(prims: Primitive[], west: boolean): Primitive[] {
  return prims.flatMap((p): Primitive[] => {
    const [x, y, z] = p.pos ?? [0, 0, 0], at = west ? 0.5 : -0.5;
    if (p.shape === "hull") return [{ ...p, pos: [x + at, y, z], planes: [...p.planes, west ? [1, 0, 0, -x] : [-1, 0, 0, x]] }];
    if (p.shape !== "box") return [];
    if (p.rot?.some((r) => r)) {
      // a turned box, as the hull of its six faces about its own foot
      const [w, d, h] = p.size;
      const hull: Primitive = { shape: "hull", role: p.role, planes: rotated([[1, 0, 0, w / 2], [-1, 0, 0, w / 2], [0, 1, 0, d / 2], [0, -1, 0, d / 2], [0, 0, 1, h], [0, 0, -1, 0]], p.rot), pos: [x, y, z] };
      return halfFront([hull], west);
    }
    const a = Math.max(west ? -Infinity : 0, x - p.size[0] / 2), b = Math.min(west ? 0 : Infinity, x + p.size[0] / 2);
    return b - a > 0.002 ? [{ ...p, size: [b - a, p.size[1], p.size[2]], pos: [(a + b) / 2 + at, y, z] }] : [];
  });
}
/** Planes turned by Euler angles (X, then Y, then Z) about the origin. */
function rotated(planes: [number, number, number, number][], [a, b, c]: readonly [number, number, number]): [number, number, number, number][] {
  const r = rotation([a, b, c]);
  return planes.map(([x, y, z, d]) => [r[0][0] * x + r[0][1] * y + r[0][2] * z, r[1][0] * x + r[1][1] * y + r[1][2] * z, r[2][0] * x + r[2][1] * y + r[2][2] * z, d]);
}

/**
 * Tile `cell` of a trade's house, its sides `shape` (at turn 0). `v`: its look (0 the wide opening, 1 a window, 2 a
 * plain wall).
 */
export function slimCell(trade: SlimTrade, cell: number, shape: TileShape, seed: number, v: number, params: ParamTree): Primitive[] {
  let s = seed | 0;
  const rng: Rng = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0) >>> 0) / 0x100000000;
  const group = trade.roof ?? ROOF_OF[trade.kind], lift = PROFILE[group].lift ?? 0, out: Primitive[] = [];
  const on = (prims: Primitive[], side: number) => prims.map((p) => turnPrim(p, side));
  const outer = outers(shape), end = cell < 4;
  const opened = cell < 2 ? trade.head?.(cell as 0 | 1, rng) : null;
  if (opened) out.push(...opened);
  // the trade's end (cell 0) always shows its goods; a straight wall (cell 4) is its stall
  for (const n of outer) {
    const door = shape.sides[n] === "door";
    if (lift) out.push(...on(trade.upper?.(door ? "door" : v === 1 ? "window" : "blank", rng) ?? [], n));
    if (opened) continue;
    if (cell === 4) out.push(...on(trade.stall?.(rng, params) ?? [...openingFrame(group), ...trade.works(rng, params), ...awning(trade.awning)], n));
    else if (!door && (v === 0 || cell === 0)) out.push(...on(trade.open(rng, group), n));
    else out.push(...on([...trade.wall(door ? "door" : v === 1 ? "window" : "blank", rng, group), ...(door ? [] : trade.mark?.() ?? [])], n));
  }
  // corner c lies between sides c and c - 1: side 0 and side 3 make the (-, -) one
  if (!opened) for (let n = 0; n < 4; n++) if (outer.includes(n) && outer.includes((n + 3) % 4)) out.push(...on(trade.corner(), n));
  // the inner corner: the walls of the two neighbours meet on a post
  for (const c of shape.notches) out.push(...on([box("post", 0.16, 0.16, 1 + lift, -0.43, -0.43, 0)], c === 3 ? 0 : c + 1));
  const t = roofTile(shape, group, end && trade.end === "gable");
  out.push(...slimRoof(t, trade.look));
  if (end && trade.front) out.push(...halfFront(trade.front(cell > 1), cell % 2 === 0));
  if (trade.top) out.push(...trade.top(cell, t, rng));
  if (cell !== 0) return out;
  if (trade.feature) out.push(...trade.feature(rng, lift));
  const [x, y] = trade.tipAt ?? [0.5, 0.5], up = ridgeZ(group);
  // the emblems drawn before the groups had their own section stand on a ridge at 1.85
  out.push(...(trade.tip ? moved(trade.tip(), x, y, up) : moved(trade.emblem(), x, y, up - 1.85)));
  return out;
}

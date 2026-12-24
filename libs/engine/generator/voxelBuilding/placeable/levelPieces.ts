/**
 * What a building of level 2 or 3 gets round it: small pieces in the manner of the kits (worn wood, stone,
 * iron), chosen by family in one table. A piece is its half size on the ground and its shapes. Only the drawing.
 */
import { box } from "@iso-engine/generator/voxelBuilding/parts.ts";
import { cask, lantern } from "@iso-engine/generator/voxelBuilding/kits/boatParts.ts";
import { logBench, woodStack } from "@iso-engine/generator/voxelBuilding/kits/yardThings.ts";
import type { Primitive } from "@iso-engine/asset/voxelEnv/types.ts";
import { createRng } from "@iso-engine/core/rng.ts";

export type Family = "post" | "workshop" | "depot" | "house";

/** The colours of the pieces (the muted ones of the kits); `goods` is the colour of what the building makes. */
export const PALETTE: Record<string, string> = {
  pole: "#5a3f2a", bark: "#63452d", cut: "#a57f54", polePale: "#8a6a48", plank: "#8a6842", plankB: "#765636", board: "#6b4d32",
  iron: "#43464a", lamp: "#e0b060", stone: "#8a857a", stoneB: "#7a766d", dirt: "#4f3d2c", leaf: "#5d7a3a", cabbage: "#8aa253", fruit: "#a8632f", rope: "#8d7650",
};
export const MATERIALS: Record<string, string> = {
  pole: "bark", bark: "bark", cut: "wood", polePale: "wood", plank: "wood", plankB: "wood", board: "wood",
  lamp: "lit", stone: "rock", stoneB: "rock", dirt: "soil", leaf: "leaf", cabbage: "leaf", goods: "plain",
};

/** A piece: half width, half depth, where it likes to stand, and its shapes at (x, y), y toward the front. */
export interface Piece {
  hx: number;
  hy: number;
  wants: "front" | "side" | "back";
  /** The strong piece of a level 3: it stands in a front corner even when the cells are full. */
  must?: true;
  /** Drawn this much larger (PIECE_SCALE when absent). */
  size?: number;
  shapes: (x: number, y: number) => Primitive[];
}

const rod = (role: string, x: number, y: number, z: number, r: number, h: number): Primitive => ({ shape: "frustum", r0: r, r1: r, h, sides: 6, role, pos: [x, y, z] });
const wheel = (x: number, y: number): Primitive[] => [
  { shape: "frustum", r0: 0.11, r1: 0.11, h: 0.035, sides: 10, role: "plankB", pos: [x - 0.018, y, 0.11], rot: [0, Math.PI / 2, 0] },
  { shape: "frustum", r0: 0.03, r1: 0.03, h: 0.05, sides: 6, role: "iron", pos: [x - 0.025, y, 0.11], rot: [0, Math.PI / 2, 0] },
];

/** The pieces are drawn this much larger than life, to be told apart from the sky view. */
export const PIECE_SCALE = 1.6;

/** Worn stone slabs before the door. */
const doorstep: Piece = {
  hx: 0.22, hy: 0.12, wants: "front",
  shapes: (x, y) => [[-0.13, 0.03, 0.14], [0.02, -0.03, 0.15], [0.15, 0.04, 0.12]].map(([dx, dy, s], i) => box(i % 2 ? "stoneB" : "stone", x + dx, y + dy, 0, s, s * 0.9, 0.022)),
};
/** More of what it makes: two crates filled with it, one on the other. */
const stock: Piece = {
  hx: 0.19, hy: 0.14, wants: "side",
  shapes: (x, y) => [[-0.08, 0], [0.09, 0], [0, 0.15]].flatMap(([dx, z]) => [
    box("plank", x + dx, y, z, 0.15, 0.16, 0.13), box("board", x + dx, y, z + 0.11, 0.165, 0.175, 0.025),
    ...[-0.035, 0.035].map((d) => box("goods", x + dx + d, y, z + 0.13, 0.055, 0.11, 0.045)),
  ]),
};
const logs: Piece = { hx: 0.19, hy: 0.17, wants: "side", shapes: (x, y) => woodStack(x, y, { bark: "bark", cut: "cut", pole: "pole" }) };
const barrels: Piece = { hx: 0.14, hy: 0.09, wants: "side", shapes: (x, y) => [...cask(x - 0.065, y, 0, 0.065, 0.17), ...cask(x + 0.07, y + 0.01, 0, 0.058, 0.145)] };
const light: Piece = { hx: 0.07, hy: 0.07, wants: "front", shapes: (x, y) => [rod("pole", x, y, 0, 0.022, 0.34), ...lantern(x, y, 0.34)] };
const bench: Piece = { hx: 0.23, hy: 0.08, wants: "front", shapes: (x, y) => logBench(x, y) };
/** A bigger tool: a heavy bench with its vice, a saw and a mallet. */
const workbench: Piece = {
  hx: 0.25, hy: 0.13, wants: "front",
  shapes: (x, y) => [
    box("plank", x, y, 0.2, 0.46, 0.22, 0.05), ...[[-0.18, -0.07], [0.18, -0.07], [-0.18, 0.07], [0.18, 0.07]].map(([dx, dy]) => box("board", x + dx, y + dy, 0, 0.05, 0.05, 0.2)),
    box("iron", x - 0.17, y + 0.1, 0.19, 0.07, 0.06, 0.09), box("iron", x + 0.02, y - 0.02, 0.25, 0.2, 0.012, 0.055), box("polePale", x + 0.16, y + 0.03, 0.25, 0.04, 0.09, 0.04),
  ],
};
/** Level 3 of a post: a handcart, loaded. */
const cart: Piece = {
  hx: 0.24, hy: 0.28, wants: "front", must: true, size: 2.1,
  shapes: (x, y) => [
    ...wheel(x - 0.18, y), ...wheel(x + 0.18, y), box("plank", x, y, 0.13, 0.3, 0.36, 0.03),
    ...[-0.14, 0.14].map((dx) => box("board", x + dx, y, 0.16, 0.025, 0.36, 0.09)), box("board", x, y - 0.17, 0.16, 0.3, 0.025, 0.09),
    ...[-0.1, 0.1].map((dx) => box("pole", x + dx, y + 0.24, 0.135, 0.025, 0.14, 0.025)),
    box("goods", x - 0.05, y - 0.05, 0.16, 0.14, 0.17, 0.12), box("goods", x + 0.07, y + 0.06, 0.16, 0.1, 0.11, 0.08),
  ],
};
/** Level 3 of a workshop: a wooden hoist with a load on its rope. */
const hoist: Piece = {
  hx: 0.28, hy: 0.14, wants: "front", must: true, size: 2,
  shapes: (x, y) => [
    box("stoneB", x - 0.12, y, 0, 0.2, 0.2, 0.06), rod("pole", x - 0.12, y, 0, 0.04, 1.05), box("bark", x + 0.04, y, 1.0, 0.42, 0.055, 0.055),
    { shape: "box", size: [0.3, 0.035, 0.035], role: "pole", pos: [x - 0.04, y, 0.86], rot: [0, -0.72, 0] },
    rod("rope", x + 0.19, y, 0.62, 0.008, 0.4), box("plank", x + 0.19, y, 0.46, 0.14, 0.14, 0.13), box("goods", x + 0.19, y, 0.59, 0.09, 0.09, 0.04),
  ],
};
/** Level 3 of a house: a real kitchen garden, three rows in turned earth behind a fence. */
const garden: Piece = {
  hx: 0.27, hy: 0.24, wants: "front", must: true, size: 1.8,
  shapes: (x, y) => {
    const rng = createRng(7);
    return [
      box("dirt", x, y, 0, 0.5, 0.44, 0.035),
      ...[-0.14, 0, 0.14].flatMap((dy, row) => [-0.18, -0.06, 0.06, 0.18].map((dx): Primitive => ({
        shape: "blob", detail: 1, jitter: 0.25, seed: 1 + Math.floor(rng() * 90), role: row === 1 ? "cabbage" : "leaf",
        pos: [x + dx, y + dy, 0.065], scale: [0.052, 0.05, 0.045],
      }))),
      ...[-0.26, -0.09, 0.09, 0.26].flatMap((dx) => [-0.23, 0.23].map((dy) => rod("polePale", x + dx, y + dy, 0, 0.016, 0.15))),
      ...[-0.23, 0.23].map((dy) => box("polePale", x, y + dy, 0.1, 0.54, 0.015, 0.02)),
      ...[-0.26, 0.26].map((dx) => box("polePale", x + dx, y, 0.1, 0.015, 0.46, 0.02)),
    ];
  },
};

/** Level 3 of a reserve: a second bay full of goods, `w` cells wide, along the front (y). */
export function goodsBay(w: number, y: number): Primitive[] {
  const n = Math.max(3, Math.floor((w - 0.14) / 0.22)), step = (w - 0.14) / n, left = -0.5 + 0.07;
  return [
    box("board", (w - 1) / 2, y, 0, w - 0.08, 0.32, 0.035),
    ...Array.from({ length: n }, (_, i) => {
      const x = left + (i + 0.5) * step, high = i % 2 ? 1 : 2;
      return Array.from({ length: high }, (_, k) => [
        box("plank", x, y, 0.035 + k * 0.17, step * 0.9, 0.26, 0.14), box("goods", x, y, 0.175 + k * 0.17, step * 0.68, 0.19, 0.035),
      ]).flat();
    }).flat(),
  ];
}

/** By family: what level 2 adds, then what level 3 adds (its strong piece first, so it gets the room). */
export const BY_FAMILY: Record<Family, [Piece[], Piece[]]> = {
  post: [[doorstep, stock, barrels, light], [cart]],
  workshop: [[workbench, stock, doorstep, light], [hoist]],
  depot: [[stock, logs, barrels, light], []],
  house: [[doorstep, barrels, light, bench], [garden]],
};

/** The pieces of a level, the strong one of level 3 first. */
export const piecesOf = (family: Family, level: number): Piece[] => level > 2 ? [...BY_FAMILY[family][1], ...BY_FAMILY[family][0]] : BY_FAMILY[family][0];

/**
 * A reserve is often full to its edges: what it gets stands over it. Level 2: four posts, rails and a
 * lantern; level 3: a roof of old boards over the back half. `top` is the height of what is stored.
 */
export function shelter(level: number, w: number, h: number, top: number): Primitive[] {
  const cx = (w - 1) / 2, cy = (h - 1) / 2, x = w / 2 - 0.05, y = h / 2 - 0.05, tall = top + 0.22;
  const out: Primitive[] = [
    ...[-1, 1].flatMap((i) => [-1, 1].map((j) => rod("pole", cx + i * x, cy + j * y, 0, 0.03, tall))),
    box("bark", cx, cy - y, tall - 0.04, 2 * x + 0.08, 0.05, 0.05), ...[-1, 1].map((i) => box("bark", cx + i * x, cy, tall - 0.04, 0.05, 2 * y, 0.05)),
    ...lantern(cx + x - 0.03, cy + y - 0.03, tall),
  ];
  if (level > 2) {
    const n = Math.max(4, Math.round(w / 0.12)), step = (2 * x + 0.08) / n;
    for (let i = 0; i < n; i++) out.push(box(i % 2 ? "board" : "plankB", cx - x - 0.04 + (i + 0.5) * step, cy - y / 2, tall + 0.02, step * 0.94, y + 0.1, 0.03));
  }
  return out;
}

/** A second lean-to over a corner of the cells: four posts and a roof of old boards that slopes to the front. */
export function canopy(x: number, y: number, w: number, d: number, tall: number): Primitive[] {
  const n = Math.max(4, Math.round(w / 0.12)), step = w / n, drop = 0.14;
  return [
    ...[-1, 1].flatMap((i) => [rod("pole", x + i * (w / 2 - 0.04), y - d / 2 + 0.04, 0, 0.03, tall), rod("pole", x + i * (w / 2 - 0.04), y + d / 2 - 0.04, 0, 0.03, tall - drop)]),
    ...Array.from({ length: n }, (_, i): Primitive => ({
      shape: "box", size: [step * 0.93, Math.hypot(d, drop), 0.035], role: i % 2 ? "board" : "plankB", pos: [x - w / 2 + (i + 0.5) * step, y, tall - drop / 2 - 0.02], rot: [-Math.atan2(drop, d), 0, 0],
    })),
  ];
}

/** How many of these lean-tos a family gets at levels 2 and 3 (a reserve has its shelter). */
export const CANOPIES: Record<Family, [number, number]> = { post: [1, 1], workshop: [1, 2], depot: [0, 0], house: [1, 1] };

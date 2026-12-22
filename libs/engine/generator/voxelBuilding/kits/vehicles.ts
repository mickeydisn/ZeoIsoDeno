/**
 * The "vehicle" kit: the small things that move on the map (decor, one cell, heading
 * east), and the drawings the buildings reuse (locomotive, wagon, robot, plane).
 */
import { box, cyl, disc, lumps, part, type Piece, pieceArchetype, rod, smoke, type Rng } from "./works_parts.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";

/** Wheels on both sides, at the given x. */
const wheels = (xs: number[], y: number, r: number, role = "ironB", hub = "red"): Primitive[] =>
  xs.flatMap((x, i) => part(i + 1, [-y, y].flatMap((s) => [disc(role, x, s, r, r, 0.05, 10), disc(hub, x, s + Math.sign(s) * 0.028, r, r * 0.35, 0.012, 8), box(hub, r * 1.6, 0.012, r * 0.18, x, s + Math.sign(s) * 0.026, r * 0.91)])));

/** A small steam locomotive, about one cell long. */
export function locomotive(rng: Rng): Primitive[] {
  return [
    box("ironB", 0.9, 0.22, 0.08, 0, 0, 0.11), ...wheels([-0.26, 0.02], 0.15, 0.11), ...part(3, wheels([0.3], 0.15, 0.08)),
    rod([-0.05, 0, 0.32], [0.4, 0, 0.32], 0.14, 0.14, "green", 12), rod([0.4, 0, 0.32], [0.46, 0, 0.32], 0.145, 0.145, "ironB", 12),
    rod([0.12, 0, 0.32], [0.16, 0, 0.32], 0.147, 0.147, "brass", 12), rod([0.3, 0, 0.32], [0.33, 0, 0.32], 0.147, 0.147, "brass", 12),
    cyl("ironB", 0.045, 0.2, 0.34, 0, 0.43, 8, 0.07), cyl("brass", 0.055, 0.1, 0.12, 0, 0.44, 8),
    box("green", 0.34, 0.32, 0.36, -0.24, 0, 0.19), box("red", 0.42, 0.38, 0.05, -0.24, 0, 0.55),
    box("dark", 0.14, 0.33, 0.14, -0.22, 0, 0.36), box("red", 0.06, 0.34, 0.09, 0.44, 0, 0.1), box("yellow", 0.03, 0.06, 0.06, 0.47, 0, 0.36),
    ...smoke(0.33, 0, 0.72, 2, rng, 0.07),
  ];
}

/** A railway wagon with a load of coal. */
export function wagon(rng: Rng, load = true): Primitive[] {
  return [
    box("ironB", 0.82, 0.24, 0.06, 0, 0, 0.12), ...wheels([-0.25, 0.25], 0.15, 0.1),
    box("wood", 0.78, 0.36, 0.22, 0, 0, 0.18), box("iron", 0.06, 0.38, 0.23, -0.36, 0, 0.18), box("iron", 0.06, 0.38, 0.23, 0.36, 0, 0.18), box("iron", 0.06, 0.38, 0.23, 0, 0, 0.18),
    box("dark", 0.68, 0.28, 0.01, 0, 0, 0.4), rod([0.41, 0, 0.16], [0.49, 0, 0.16], 0.025, 0.025, "iron", 6),
    ...(load ? lumps(["coal", "coalHi"], 0, 0, 0.26, 0.09, 9, 0.07, rng).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] * 0.5 + 0.39] as [number, number, number] })) : []),
  ];
}

/** A round little robot, carrying a crate when `loaded`. */
export function robot(loaded = true): Primitive[] {
  return [
    ...wheels([-0.09, 0.09], 0.14, 0.065, "dark", "band"),
    box("wall", 0.34, 0.24, 0.18, 0, 0, 0.07), box("band", 0.35, 0.25, 0.04, 0, 0, 0.17),
    box("wallB", 0.2, 0.2, 0.15, 0.08, 0, 0.26), box("panel", 0.02, 0.17, 0.09, 0.185, 0, 0.29),
    box("bulb", 0.012, 0.035, 0.035, 0.2, -0.045, 0.32), box("bulb", 0.012, 0.035, 0.035, 0.2, 0.045, 0.32),
    rod([0.05, 0, 0.4], [0.05, 0, 0.5], 0.008, 0.008, "iron", 4), box("blink", 0.035, 0.035, 0.035, 0.05, 0, 0.5),
    ...(loaded ? [box("plank", 0.16, 0.18, 0.16, -0.11, 0, 0.25), box("band", 0.165, 0.04, 0.165, -0.11, 0, 0.25)] : []),
  ];
}

/** A small white plane with orange wing tips. */
export function plane(z = 0): Primitive[] {
  return [
    rod([-0.3, 0, z + 0.17], [0.28, 0, z + 0.17], 0.07, 0.1, "wall", 10), rod([0.28, 0, z + 0.17], [0.42, 0, z + 0.17], 0.1, 0.035, "wall", 10),
    rod([-0.46, 0, z + 0.2], [-0.3, 0, z + 0.17], 0.02, 0.07, "wall", 10),
    box("glass", 0.1, 0.13, 0.05, 0.26, 0, z + 0.23), box("wallB", 0.17, 0.86, 0.025, 0.03, 0, z + 0.14),
    box("band", 0.17, 0.08, 0.03, 0.03, -0.42, z + 0.139), box("band", 0.17, 0.08, 0.03, 0.03, 0.42, z + 0.139),
    box("wallB", 0.09, 0.34, 0.02, -0.42, 0, z + 0.2), box("band", 0.12, 0.025, 0.18, -0.41, 0, z + 0.22),
    disc("ironB", 0.08, -0.16, z + 0.05, 0.05, 0.03), disc("ironB", 0.08, 0.16, z + 0.05, 0.05, 0.03), disc("ironB", -0.34, 0, z + 0.05, 0.035, 0.03),
    rod([0.08, -0.16, z + 0.05], [0.05, -0.05, z + 0.15], 0.012, 0.012, "iron", 4), rod([0.08, 0.16, z + 0.05], [0.05, 0.05, z + 0.15], 0.012, 0.012, "iron", 4),
    box("dark", 0.02, 0.3, 0.035, 0.43, 0, z + 0.155),
  ];
}

const barge: Piece = (rng) => [
  box("tar", 0.66, 0.42, 0.14, -0.06, 0, 0), { shape: "frustum", r0: 0.21, r1: 0.21, h: 0.14, sides: 3, role: "tar", pos: [0.28, 0, 0] },
  box("red", 0.68, 0.44, 0.035, -0.06, 0, 0.1), box("wood", 0.62, 0.36, 0.02, -0.06, 0, 0.14),
  box("cream", 0.18, 0.24, 0.18, -0.29, 0, 0.16), box("red", 0.22, 0.28, 0.04, -0.29, 0, 0.34), box("dark", 0.012, 0.16, 0.06, -0.19, 0, 0.23),
  box("plankPale", 0.17, 0.17, 0.13, 0.0, -0.06, 0.16), box("plank", 0.14, 0.14, 0.11, 0.17, 0.08, 0.16), cyl("wood", 0.07, 0.14, 0.18, -0.1, 0.16, 8),
  ...lumps(["cream", "plankPale"], 0.02, 0.1, 0.08, 0.06, 3, 0.06, rng),
];

const cart: Piece = (rng) => [
  box("plank", 0.42, 0.34, 0.04, -0.17, 0, 0.2), box("wood", 0.42, 0.035, 0.12, -0.17, -0.17, 0.22), box("wood", 0.42, 0.035, 0.12, -0.17, 0.17, 0.22), box("wood", 0.035, 0.34, 0.12, -0.38, 0, 0.22),
  disc("log", -0.18, -0.21, 0.15, 0.15, 0.04), disc("log", -0.18, 0.21, 0.15, 0.15, 0.04), disc("iron", -0.18, -0.235, 0.15, 0.035, 0.012, 8), disc("iron", -0.18, 0.235, 0.15, 0.035, 0.012, 8),
  ...lumps(["plankPale", "cream"], -0.18, 0, 0.13, 0.1, 5, 0.07, rng).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] * 0.5 + 0.24] as [number, number, number] })),
  rod([0.02, -0.11, 0.23], [0.3, -0.11, 0.27], 0.016, 0.016, "log", 5), rod([0.02, 0.11, 0.23], [0.3, 0.11, 0.27], 0.016, 0.016, "log", 5),
  // the horse
  box("log", 0.24, 0.14, 0.14, 0.24, 0, 0.21), rod([0.33, 0, 0.32], [0.42, 0, 0.47], 0.055, 0.04, "log", 7), rod([0.4, 0, 0.47], [0.465, 0, 0.4], 0.045, 0.03, "log", 7),
  box("tar", 0.09, 0.03, 0.06, 0.37, 0, 0.45), rod([0.13, 0, 0.32], [0.08, 0, 0.2], 0.025, 0.01, "tar", 5),
  ...[[0.15, -0.05], [0.15, 0.05], [0.33, -0.05], [0.33, 0.05]].map(([x, y]) => rod([x, y, 0], [x, y, 0.23], 0.022, 0.028, "tar", 5)),
];

export const VEHICLE_PIECES: Record<string, Piece> = {
  charrette: cart,
  peniche: barge,
  locomotive: (rng) => locomotive(rng),
  wagon: (rng) => wagon(rng),
  robot_porteur: () => robot(),
  avion: () => plane(),
};

export const vehicle = pieceArchetype("vehicle", "Vehicles: the small things that move on the map", VEHICLE_PIECES, false);

/**
 * The halls of the cannery port as cut shapes: brick canneries and painted timber stores under saw-tooth glazed roofs
 * (outpostsCutShell.ts). Fronts to -y. Pure.
 */
import { box, cyl, rod, turned, Q, type Vec3 } from "../../homes/homesTools.ts";
import type { CutBuilding, CutJoined, CutParts } from "../../drawing/cutKit.ts";
import { pipe } from "../outpostsLate.ts";
import { beaconTower } from "../styles/outpostsStyleHarbour.ts";
import { dot, F, face, H, type Look, type P, range, ring, shellOf, type Style } from "./outpostsCutShell.ts";

const window = (mid: number, w: number, frame: string): P => [
  box(frame, w, 0.04, 0.4, mid, F - 0.008, 0.34), box("hbLamp", w - 0.1, 0.03, 0.3, mid, F - 0.024, 0.39), ...[-0.25, 0, 0.25].map((k) => box(frame, 0.03, 0.02, 0.32, mid + k * w, F - 0.044, 0.38)),
  box("hbStone", w + 0.08, 0.1, 0.05, mid, F - 0.04, 0.29),
];
const dress = (frame: string, door: string) => (look: Exclude<Look, "stub">, mid: number, len: number, h: number): P => {
  const w = Math.min(0.68, len - 0.18);
  if (look === "door") return [box("hbStone", 0.62, 0.07, 0.76, mid, F, 0), box(door, 0.48, 0.04, 0.68, mid, F - 0.035, 0), box("hbIron", 0.02, 0.02, 0.66, mid, F - 0.06, 0), ...[0.14, 0.52].map((z) => box("hbIron", 0.46, 0.02, 0.035, mid, F - 0.062, z)),
    ...face("hbTile", [[mid - 0.42, F, h - 0.08], [mid + 0.42, F, h - 0.08], [mid + 0.42, F - 0.26, h - 0.22], [mid - 0.42, F - 0.26, h - 0.22]], 0.04)];
  if (look === "win") return window(mid, w, frame);
  if (look === "tech") return [...pipe([[mid - 0.24, F - 0.07, 0], [mid - 0.24, F - 0.07, h - 0.16], [mid + 0.2, F - 0.07, h - 0.16]], 0.045, "hbCopper"), rod([mid + 0.14, F, 0.34], [mid + 0.14, F - 0.09, 0.34], 0.16, 0.16, "hbIronB", 12), rod([mid + 0.14, F - 0.09, 0.34], [mid + 0.14, F - 0.11, 0.34], 0.1, 0.1, "brass", 10)];
  return [rod([mid, F + 0.02, 0.6], [mid, F - 0.03, 0.6], 0.18, 0.18, frame, 14), rod([mid, F - 0.03, 0.6], [mid, F - 0.045, 0.6], 0.125, 0.125, "hbGlass", 14), ...range(3).map((i) => cyl(i % 2 ? "hbWoodB" : "hbWood", 0.1, 0.24, mid - 0.24 + i * 0.24, F - 0.14, 0, 9))];
};
const base = { h: 1.0, base: "hbStone", profile: "pitch", rise: 0.14 } as const;
const BRICK: Style = {
  ...base, wall: "hbBrick", seam: "hbBrickB", post: "hbIron", roof: ["hbSlate", "hbSlateB"], ridge: "hbIron",
  dress: dress("hbCream", "hbTeal"),
  skin: (mid, len, h) => [...range(5).map((i) => box("hbBrickB", len, 0.012, 0.016, mid, F - 0.002, 0.27 + i * 0.14)), box("hbBrickC", len, 0.03, 0.07, mid, F, h - 0.14)],
  corner: (x, y, h) => [box("hbBrickC", 0.26, 0.26, h + 0.08, x, y, 0), box("hbStone", 0.31, 0.31, 0.07, x, y, h + 0.08)],
  eye: (h) => [box("hbCream", 0.9, 0.04, 0.17, 0, -H - 0.1, h - 0.24)],
};
const TIMBER: Style = {
  ...base, wall: "hbTeal", seam: "hbTealB", post: "hbCream", roof: ["hbTile", "hbTileB"], ridge: "hbWoodB",
  dress: dress("hbCream", "hbWoodB"),
  skin: (mid, len, h) => range(Math.max(1, Math.round(len / 0.19))).map((i, _, all) => box("hbTealB", 0.025, 0.016, h - 0.18, mid - len / 2 + (i + 0.5) * len / all.length, F, 0.14)),
  corner: (x, y, h) => [box("hbCream", 0.22, 0.22, h + 0.06, x, y, 0), box("hbWoodB", 0.27, 0.27, 0.06, x, y, h + 0.06)],
  eye: (h) => [box("hbCream", 0.7, 0.04, 0.16, 0, -H - 0.1, h - 0.24)],
};
const brick = shellOf(BRICK), timber = shellOf(TIMBER);

/** The teeth of a north-light roof, from y to y + d each: a pane standing to -y, its slate falling behind. */
function teeth(st: Style, ys: readonly number[], d: number): P {
  const z = st.h + 0.06, t = z + 0.55, x = 1.2;
  return ys.flatMap((y) => [
    ...face("hbGlass", [[-x, y, z], [x, y, z], [x, y, t], [-x, y, t]], 0.05),
    ...range(7).map((i) => box("hbIron", 0.035, 0.03, t - z, -x + i * x / 3, y - 0.035, z)),
    rod([-x - 0.06, y - 0.02, t + 0.02], [x + 0.06, y - 0.02, t + 0.02], 0.045, 0.045, "hbCream", 5),
    ...face(st.roof[0], [[-x - 0.06, y, t], [x + 0.06, y, t], [x + 0.06, y + d, z], [-x - 0.06, y + d, z]], 0.05),
    ...[-0.6, 0, 0.6].map((u) => rod([u, y, t + 0.035], [u, y + d, z + 0.035], 0.016, 0.016, st.ridge, 4)),
    ...[-x, x].flatMap((u) => face(st.wall, [[u, y, z], [u, y, t - 0.02], [u, y + d, z]], 0.06)),
  ]);
}
const chimney = (x: number, y: number, z: number, h: number): P => [cyl("hbBrickB", 0.19, h, x, y, z, 10, 0.13), ring("hbCream", 0.17, x, y, z + h - 0.3, 0.09, 10), ring("hbIron", 0.16, x, y, z + h - 0.06, 0.1, 10),
  ...range(4).map((i) => dot(i % 2 ? "steam" : "steamB", x + i * 0.13, y + i * 0.05, z + h + 0.14 + i * 0.2, 0.11 + i * 0.04))];
const vent = (x: number, y: number, z: number): P => [box("hbCream", 0.34, 0.5, 0.3, x, y, z), box("hbIron", 0.36, 0.36, 0.1, x, y, z + 0.1), ...face("hbSlate", [[x - 0.26, y - 0.32, z + 0.3], [x, y - 0.32, z + 0.5], [x, y + 0.32, z + 0.5], [x - 0.26, y + 0.32, z + 0.3]], 0.04), ...face("hbSlateB", [[x + 0.26, y - 0.32, z + 0.3], [x, y - 0.32, z + 0.5], [x, y + 0.32, z + 0.5], [x + 0.26, y + 0.32, z + 0.3]], 0.04)];
const tank = (z: number): P => [...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => rod([a * 0.36, b * 0.36, z], [a * 0.36, b * 0.36, z + 0.8], 0.04, 0.04, "hbIron", 5)), cyl("hbWoodC", 0.52, 0.62, 0, 0, z + 0.8, 12),
  ...[0.9, 1.3].map((v) => ring("hbIron", 0.54, 0, 0, z + v, 0.05, 12)), cyl("hbTile", 0.58, 0.34, 0, 0, z + 1.42, 12, 0.03)];
const clock = (x: number, y: number, z: number, side: number): P => turned([rod([0, -0.43, z], [0, -0.47, z], 0.24, 0.24, "hbIron", 16), rod([0, -0.47, z], [0, -0.49, z], 0.2, 0.2, "hbSalt", 16), rod([0, -0.5, z], [0, -0.5, z + 0.15], 0.014, 0.014, "hbIron", 4), rod([0, -0.5, z], [0.11, -0.5, z], 0.016, 0.016, "hbIron", 4)], side * Q).map((p) => ({ ...p, pos: [(p.pos?.[0] ?? 0) + x, (p.pos?.[1] ?? 0) + y, p.pos?.[2] ?? 0] as Vec3 }));
const pyramidCap = (z: number, w: number, h: number, role: string): P => [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]].flatMap(([a, b, c, d], i) => face(i % 2 ? role : `${role}B`, [[a * w, b * w, z], [c * w, d * w, z], [0, 0, z + h]], 0.05));

const rows = [["win", "tech"], ["door", "win"], ["plain", "win"]] as const;
const own = (st: Style, shell: typeof brick, onTop: (z: number) => P[]): CutParts => shell.parts({
  rows,
  row: (at) => [...teeth(st, [-1.5, -0.5, 0.5], 0.98), ...at ? onTop(st.h)[at - 1] : []],
  lone: () => [...teeth(st, [-1.05, 0.05], 1.0), ...chimney(0.7, 0.55, st.h, 1.2)],
  end: () => teeth(st, [-1.05, -0.05], 0.95),
  knot: () => [...teeth(st, [0.5], 0.95), ...vent(0, 0, st.h + 0.08)],
});

/** The end of a wing with the boiler house: two tall stacks and a steam drum. */
const boiler = (): P => {
  const z = BRICK.h;
  return [...brick.wing(), ...teeth(BRICK, [0.45], 1.0), box("hbBrickB", 1.9, 1.15, 0.34, 0, -0.45, z), box("hbStone", 2.0, 1.25, 0.07, 0, -0.45, z + 0.34),
    ...chimney(-0.55, -0.45, z + 0.4, 2.0), ...chimney(0.05, -0.2, z + 0.4, 1.55), rod([0.55, -0.95, z + 0.76], [0.55, 0.1, z + 0.76], 0.3, 0.3, "hbCopper", 14), ...[-0.75, -0.42, -0.1].map((y) => rod([0.55, y, z + 0.76], [0.55, y + 0.06, z + 0.76], 0.32, 0.32, "hbIron", 14)), dot("brass", 0.55, -0.42, z + 1.12, 0.1)];
};
/** The bend with the clock tower of the works. */
const tower = (): P => {
  const z = BRICK.h;
  return [...brick.bend(), box("hbBrick", 0.84, 0.84, 1.5, 0, 0, z), ...[0.35, 1.5].map((v) => box("hbStone", 0.92, 0.92, 0.08, 0, 0, z + v)), ...clock(0, 0, z + 1.05, 0), ...clock(0, 0, z + 1.05, 3),
    box("hbIron", 0.7, 0.7, 0.3, 0, 0, z + 1.58), ...pyramidCap(z + 1.88, 0.56, 0.7, "hbSlate"), rod([0, 0, z + 2.55], [0, 0, z + 2.95], 0.02, 0.012, "hbIron", 4), ...face("hbRed", [[0.03, 0, z + 2.95], [0.42, 0, z + 2.86], [0.03, 0, z + 2.76]], 0.02)];
};
/** The T with the water tank on its iron legs. */
const water = (): P => [...brick.fork(), ...teeth(BRICK, [0.55], 0.9), ...tank(BRICK.h + 0.1), ...pipe([[0.5, 0, BRICK.h + 1.0], [1.3, 0, BRICK.h + 0.3], [1.3, 0, BRICK.h]], 0.06, "hbCopper")];
/** The end of a wing with the smoke house: a tall louvred shaft under a cowl. */
const smoke = (): P => {
  const z = TIMBER.h;
  return [...timber.wing(), ...teeth(TIMBER, [0.5], 0.95), box("hbTeal", 1.2, 1.0, 1.0, 0, -0.45, z), ...range(4).map((i) => box("hbWoodB", 1.24, 1.04, 0.06, 0, -0.45, z + 0.2 + i * 0.2)),
    ...face("hbTile", [[-0.72, -1.05, z + 0.98], [0, -1.05, z + 1.5], [0, 0.15, z + 1.5], [-0.72, 0.15, z + 0.98]], 0.05), ...face("hbTileB", [[0.72, -1.05, z + 0.98], [0, -1.05, z + 1.5], [0, 0.15, z + 1.5], [0.72, 0.15, z + 0.98]], 0.05),
    ...face("hbTeal", [[-0.6, -0.95, z + 0.98], [0.6, -0.95, z + 0.98], [0, -0.95, z + 1.45]], 0.05), box("hbCream", 0.34, 0.34, 0.36, 0, -0.45, z + 1.36), cyl("hbIron", 0.3, 0.2, 0, -0.45, z + 1.72, 8, 0.04), ...range(3).map((i) => dot("steamB", 0.12 + i * 0.14, -0.45, z + 2.02 + i * 0.18, 0.1 + i * 0.035))];
};
/** The bend with the lamp of the port on its roof. */
const light = (): P => [...timber.bend(), cyl("hbStone", 0.46, 0.28, 0, 0, TIMBER.h, 12), ring("hbIron", 0.52, 0, 0, TIMBER.h + 0.28, 0.06, 12), ...beaconTower(0, 0, TIMBER.h + 0.3, 1.35)];
/** The T of the loft: a tall gable to the quay, its hoist beam and a sling of crates. */
const hoist = (): P => {
  const z = TIMBER.h;
  return [...timber.fork(), box("hbTeal", 1.0, 1.1, 0.9, 0, 0, z), box("hbCream", 0.44, 0.04, 0.56, 0, -0.57, z + 0.16), box("hbWoodB", 0.34, 0.03, 0.46, 0, -0.6, z + 0.2),
    ...face("hbTile", [[-0.66, -0.75, z + 0.86], [0, -0.75, z + 1.45], [0, 0.66, z + 1.45], [-0.66, 0.66, z + 0.86]], 0.05), ...face("hbTileB", [[0.66, -0.75, z + 0.86], [0, -0.75, z + 1.45], [0, 0.66, z + 1.45], [0.66, 0.66, z + 0.86]], 0.05),
    ...face("hbTeal", [[-0.5, -0.55, z + 0.9], [0.5, -0.55, z + 0.9], [0, -0.55, z + 1.38]], 0.05), rod([0, -0.55, z + 1.18], [0, -1.35, z + 1.18], 0.06, 0.06, "hbWoodB", 5), rod([0, -1.3, z + 1.15], [0, -1.3, z + 0.62], 0.012, 0.012, "hbRope", 4), box("hbWoodC", 0.36, 0.36, 0.3, 0, -1.3, z + 0.32), box("hbWoodB", 0.38, 0.09, 0.32, 0, -1.3, z + 0.31)];
};

export const HARBOUR_CUT: { ruins: Record<string, CutBuilding>; names: Record<string, string>; own: Record<string, CutParts>; joined: CutJoined } = {
  ruins: {
    hbcannery: { kind: "hbbrick", head: "hbboiler", bend: "hbclock", fork: "hbtank", name: "La conserverie", looks: ["aux sheds", "au lanterneau", "à la cheminée"] },
    hbstore: { kind: "hbtimber", head: "hbsmoke", bend: "hblight", fork: "hbloft", name: "Le hangar peint", looks: ["aux sheds", "à l'aérateur", "à la cheminée"] },
  },
  names: {
    hbbrick: "Conserverie", hbboiler: "Chaufferie", hbclock: "Tour de l'horloge", hbtank: "Réservoir d'eau",
    hbtimber: "Hangar peint", hbsmoke: "Fumoir", hblight: "Feu du port", hbloft: "Grenier à palan",
  },
  own: {
    hbbrick: own(BRICK, brick, (z) => [vent(0, 0.05, z + 0.55), chimney(0.75, 0.2, z, 1.3)]),
    hbtimber: own(TIMBER, timber, (z) => [vent(0, 0.05, z + 0.55), chimney(-0.75, 0.2, z, 1.0)]),
  },
  joined: {
    hbboiler: { Head: boiler }, hbclock: { Turn: tower }, hbtank: { Fork: water },
    hbsmoke: { Head: smoke }, hblight: { Turn: light }, hbloft: { Fork: hoist },
  },
};

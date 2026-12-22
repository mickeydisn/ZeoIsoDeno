/**
 * The "railway" kit (age 7): brick halls with glass roofs, rails on sleepers,
 * a real small locomotive at the works and the station, a stone viaduct.
 */
import { locomotive, wagon } from "./vehicles.ts";
import { box, chimney, crate, cyl, disc, hall, heaped, lumps, type Piece, pieceArchetype, pipe, rod, sized, smoke, tank, windows, yard } from "./works_parts.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";

/** A length of track along x, centred at (x, y), its sleepers on the ground (z0). */
export function track(x: number, y: number, len: number, z0 = 0.035): Primitive[] {
  const n = Math.round(len / 0.19);
  return [
    ...Array.from({ length: n }, (_, i) => box("tar", 0.08, 0.46, 0.035, x - len / 2 + (len * (i + 0.5)) / n, y, z0)),
    box("steel", len, 0.035, 0.035, x, y - 0.14, z0 + 0.035), box("steel", len, 0.035, 0.035, x, y + 0.14, z0 + 0.035),
  ];
}

const sleeperyard: Piece = (rng, _hr, fill) => [
  ...yard(3, "ballast"),
  ...hall(-0.75, -0.95, 1.2, 0.7, 0.55, { windows: 2 }),
  // the tar kettle
  box("brickB", 0.55, 0.55, 0.14, 0.75, -0.8, 0), cyl("fire", 0.2, 0.1, 0.75, -0.8, 0.1, 8, 0.15), cyl("ironB", 0.26, 0.38, 0.75, -0.8, 0.2, 12, 0.32), cyl("tar", 0.3, 0.015, 0.75, -0.8, 0.58, 12), ...smoke(0.8, -0.8, 0.75, 3, rng, 0.1),
  // a track being laid
  ...track(0, 0.05, 2.7),
  // a sawhorse with a beam
  box("wood", 0.08, 0.4, 0.3, -1.0, 0.75, 0), box("wood", 0.08, 0.4, 0.3, -0.4, 0.75, 0), box("log", 1.1, 0.16, 0.14, -0.7, 0.75, 0.3),
  ...heaped(24, fill, (i) => {
    const layer = Math.floor(i / 4), k = (i % 4) - 1.5;
    return [layer % 2 ? box("tar", 0.14, 0.72, 0.085, 0.7 + k * 0.19, 0.9, layer * 0.09) : box("log", 0.76, 0.13, 0.085, 0.7, 0.9 + k * 0.19, layer * 0.09)];
  }),
];

const wagonworks: Piece = (rng, _hr, fill) => [
  ...yard(3, "ballast"),
  ...hall(-0.3, -0.95, 2.1, 0.75, 0.75, { roof: "glass", door: false, windows: 5 }),
  ...track(0, 0.0, 2.8), ...track(0.0, 0.95, 2.8),
  ...sized(wagon(rng, false), 1.55, -0.55, 0.0, 0.03),
  // a wagon still without its sides
  box("ironB", 0.95, 0.36, 0.09, 0.75, 0.0, 0.28), box("plank", 0.95, 0.5, 0.05, 0.75, 0.0, 0.37), disc("ironB", 0.45, -0.22, 0.24, 0.16, 0.07), disc("ironB", 1.05, -0.22, 0.24, 0.16, 0.07), disc("ironB", 0.45, 0.22, 0.24, 0.16, 0.07), disc("ironB", 1.05, 0.22, 0.24, 0.16, 0.07),
  // the finished wheel sets
  ...heaped(6, fill, (i) => {
    const x = -1.05 + i * 0.42;
    return [rod([x, 0.72, 0.24], [x, 1.18, 0.24], 0.03, 0.03, "steel", 6), ...[0.81, 1.09].flatMap((y) => [disc("ironB", x, y, 0.24, 0.17, 0.06), disc("red", x, y + 0.035, 0.24, 0.06, 0.02)])];
  }),
];

const locoworks: Piece = (rng, _hr, fill) => [
  ...yard(3, "ballast"),
  // the great hall, open on the south
  box("brick", 0.2, 1.3, 1.05, -1.28, -0.65, 0), box("brick", 0.2, 1.3, 1.05, 1.28, -0.65, 0), box("brick", 2.6, 0.2, 1.05, 0, -1.3, 0),
  ...hall(0, -1.12, 2.7, 0.5, 1.0, { roof: "glass", door: false, windows: 6, rise: 0.5 }),
  ...chimney(-1.2, -0.45, 1.9, rng, 0.11),
  // the locomotive coming out, big
  ...track(0.05, 0.25, 2.8), ...sized(locomotive(rng), 1.9, 0.1, 0.25, 0.06),
  // boilers and spare wheels waiting
  ...heaped(3, fill, (i) => [rod([-1.3 + i * 0.75, 1.1, 0.2], [-0.75 + i * 0.75, 1.1, 0.2], 0.17, 0.17, "green", 12), rod([-1.2 + i * 0.75, 1.1, 0.2], [-1.14 + i * 0.75, 1.1, 0.2], 0.18, 0.18, "brass", 12)]),
  ...heaped(3, fill, (i) => [disc("red", 1.1, 0.85 + i * 0.18, 0.19, 0.18, 0.06), disc("brass", 1.1, 0.88 + i * 0.18, 0.19, 0.05, 0.02)]),
];

/** A tin can with its label. */
const can = (x: number, y: number, z: number, label: string): Primitive[] =>
  [cyl("rivet", 0.1, 0.19, x, y, z, 9), cyl(label, 0.104, 0.11, x, y, z + 0.04, 9)];

const canworks: Piece = (rng, _hr, fill) => [
  ...yard(3, "ballast"),
  ...hall(-0.65, -0.9, 1.4, 0.8, 0.62),
  ...chimney(0.55, -1.1, 1.4, rng, 0.11),
  // the stamping press and its sheets of iron
  box("ironB", 0.6, 0.55, 0.3, -0.75, 0.35, 0), box("iron", 0.12, 0.2, 0.7, -0.98, 0.35, 0.3), box("iron", 0.12, 0.2, 0.7, -0.52, 0.35, 0.3), box("red", 0.66, 0.3, 0.18, -0.75, 0.35, 0.95),
  cyl("steel", 0.05, 0.3, -0.75, 0.35, 0.68, 8), cyl("rivet", 0.18, 0.07, -0.75, 0.35, 0.55, 10),
  ...[0, 1, 2, 3].map((i) => box(i % 2 ? "rivet" : "steel", 0.6, 0.4, 0.035, -0.8, 1.05, i * 0.04, i * 0.05)),
  // a giant bare can, the sign
  cyl("rivet", 0.38, 0.75, 0.9, -0.3, 0, 16), cyl("steelB", 0.4, 0.05, 0.9, -0.3, 0.12, 16), cyl("steelB", 0.4, 0.05, 0.9, -0.3, 0.6, 16), cyl("steel", 0.3, 0.012, 0.9, -0.3, 0.75, 16),
  // the pyramid of shiny cans
  ...heaped(14, fill, (i) => {
    const level = i < 9 ? 0 : i < 13 ? 1 : 2, k = i - [0, 9, 13][level], side = 3 - level;
    return can(0.45 + (k % side) * 0.23 + level * 0.115, 0.55 + Math.floor(k / side) * 0.23 + level * 0.115, level * 0.2, "steel");
  }),
];

const cannery: Piece = (rng, _hr, fill) => [
  ...yard(3, "ballast"),
  ...hall(-0.45, -0.8, 1.8, 1.0, 0.75, { roof: "glass", windows: 4 }),
  ...chimney(1.05, -1.05, 1.5, rng, 0.12),
  // two copper kettles steaming
  ...[-0.95, -0.2].flatMap((x) => [cyl("brickB", 0.34, 0.18, x, 0.35, 0, 10), cyl("copper", 0.3, 0.42, x, 0.35, 0.18, 14, 0.33), cyl("copperB", 0.35, 0.06, x, 0.35, 0.56, 14), cyl("red", 0.24, 0.03, x, 0.35, 0.62, 12), ...smoke(x, 0.35, 0.82, 3, rng, 0.1)]),
  ...pipe([-0.95, 0.35, 0.95], [-0.95, -0.4, 0.95], 0.045),
  box("wood", 1.0, 0.55, 0.06, 0.75, 0.75, 0),
  ...heaped(18, fill, (i) => can(0.35 + (i % 4) * 0.25, 0.6 + (Math.floor(i / 4) % 2) * 0.25, 0.06 + Math.floor(i / 8) * 0.2, i % 3 ? "red" : "green")),
  ...crate(-1.0, 1.1, 0, 0.3), ...crate(-0.6, 1.15, 0, 0.26),
];

const inkmaker: Piece = (rng, _hr, fill) => [
  ...yard(2, "ballast"),
  ...hall(-0.35, -0.5, 0.95, 0.6, 0.5, { windows: 2 }),
  // a giant ink bottle and its quill
  cyl("ink", 0.3, 0.45, 0.4, 0.2, 0, 8), cyl("ink", 0.3, 0.14, 0.4, 0.2, 0.45, 8, 0.13), cyl("ink", 0.13, 0.13, 0.4, 0.2, 0.59, 8), cyl("brass", 0.16, 0.06, 0.4, 0.2, 0.72, 8),
  box("paper", 0.34, 0.012, 0.2, 0.4, 0.49, 0.14),
  rod([0.4, 0.2, 0.72], [0.82, -0.05, 1.55], 0.018, 0.012, "cream", 5),
  { shape: "box", size: [0.2, 0.03, 0.55], role: "paper", pos: [0.57, 0.1, 1.0], rot: [0, 0.48, -0.5] },
  // the soot vat
  cyl("wood", 0.24, 0.28, -0.6, 0.35, 0, 10, 0.27), cyl("ink", 0.24, 0.012, -0.6, 0.35, 0.28, 10), ...smoke(-0.6, 0.35, 0.45, 2, rng, 0.08),
  ...heaped(8, fill, (i) => {
    const x = -0.45 + (i % 4) * 0.24, y = 0.66 + Math.floor(i / 4) * 0.2;
    return [cyl("ink", 0.08, 0.12, x, y, 0.035, 8), cyl("brass", 0.045, 0.05, x, y, 0.155, 6)];
  }),
];

/** A pole with two crossbars and white insulators. */
export function wirePole(x: number, y: number, h: number): Primitive[] {
  const out: Primitive[] = [cyl("log", 0.055, h, x, y, 0, 7, 0.04)];
  for (const [k, w] of [[0.95, 0.56], [0.82, 0.44]]) {
    out.push(box("wood", w, 0.05, 0.04, x, y, h * k));
    for (const s of [-1, -0.45, 0.45, 1]) out.push(cyl("paper", 0.03, 0.08, x + (s * w) / 2.2, y, h * k + 0.04, 6, 0.02));
  }
  return out;
}

const telegraph: Piece = (_rng, _hr, fill) => [
  ...yard(2, "ballast"),
  ...hall(-0.2, -0.3, 1.3, 0.75, 0.65, { windows: 3 }),
  ...wirePole(0.67, 0.45, 1.85),
  rod([0.45, 0.45, 1.77], [-0.2, -0.3, 1.0], 0.006, 0.006, "dark", 3), rod([0.89, 0.45, 1.77], [0.9, -0.8, 1.6], 0.006, 0.006, "dark", 3),
  // the great envelope on the front
  box("paper", 0.5, 0.04, 0.32, -0.45, 0.42, 0.55), rod([-0.69, 0.45, 0.85], [-0.45, 0.45, 0.69], 0.012, 0.012, "red", 4), rod([-0.45, 0.45, 0.69], [-0.21, 0.45, 0.85], 0.012, 0.012, "red", 4), cyl("red", 0.035, 0.04, -0.45, 0.455, 0.66, 6),
  box("wood", 0.75, 0.26, 0.05, -0.1, 0.72, 0.12),
  ...heaped(9, fill, (i) => [box(i % 3 === 2 ? "yellow" : "paper", 0.18, 0.2, 0.035, -0.38 + (i % 3) * 0.26, 0.72, 0.17 + Math.floor(i / 3) * 0.04, (i % 3) * 0.15)]),
];

const station: Piece = (rng, _hr, fill) => {
  const out: Primitive[] = [...yard(4, "ballast"), ...hall(0, -1.2, 3.0, 1.0, 0.85, { windows: 7 })];
  // the clock tower
  out.push(...hall(0, -1.0, 0.75, 0.75, 1.65, { roof: "none", windows: 2 }), box("slate", 0.85, 0.85, 0.12, 0, -1.0, 1.7), cyl("slate", 0.55, 0.5, 0, -1.0, 1.8, 4, 0.02));
  out.push(disc("frame", 0, -0.6, 1.42, 0.24, 0.05, 16), box("dark", 0.025, 0.02, 0.17, 0, -0.56, 1.42), box("dark", 0.12, 0.02, 0.025, 0.06, -0.56, 1.41));
  // the platform and its glass canopy
  out.push(box("cut", 3.6, 0.65, 0.14, 0, -0.15, 0), box("yellow", 3.6, 0.05, 0.012, 0, 0.14, 0.14));
  for (const x of [-1.6, -0.55, 0.55, 1.6]) out.push(cyl("iron", 0.035, 0.65, x, 0.05, 0.14, 6));
  out.push(box("glass", 3.5, 0.6, 0.04, 0, -0.15, 0.82, 0, -0.12), box("iron", 3.55, 0.05, 0.06, 0, 0.14, 0.77));
  // the train at the platform
  out.push(...track(0, 0.65, 3.8), ...track(0, 1.45, 3.8));
  out.push(...sized(locomotive(rng), 1.25, 1.05, 0.65, 0.06), ...sized(wagon(rng), 1.15, -0.2, 0.65, 0.06), ...sized(wagon(rng, false), 1.15, -1.3, 0.65, 0.06));
  out.push(...heaped(5, fill, (i) => crate(-1.5 + i * 0.28, -0.3, 0.14, 0.2)));
  return out;
};

const steammill: Piece = (rng, _hr, fill) => [
  ...yard(3, "ballast"),
  // the tall round silo of brick
  cyl("brick", 0.55, 1.7, -0.65, -0.65, 0, 14, 0.48), cyl("frame", 0.51, 0.07, -0.65, -0.65, 1.15, 14), cyl("slate", 0.6, 0.55, -0.65, -0.65, 1.7, 14, 0.04),
  ...windows(-0.95, -0.35, -0.11, 0.6, 2, 0.13, 0.2),
  ...hall(0.55, -0.85, 1.1, 0.75, 0.65, { windows: 2 }),
  ...chimney(1.2, -0.25, 1.5, rng, 0.11),
  // the great millstone and its wheat
  cyl("cut", 0.55, 0.22, -0.55, 0.55, 0, 16), cyl("stone", 0.45, 0.2, -0.55, 0.55, 0.22, 16), cyl("dark", 0.08, 0.012, -0.55, 0.55, 0.42, 8), rod([-0.55, 0.55, 0.45], [0.1, 0.35, 0.55], 0.045, 0.045, "wood", 6),
  ...lumps(["yellow", "plankPale"], -1.2, 1.05, 0.18, 0.18, 7, 0.07, rng),
  // the loaves and flour sacks
  box("wood", 1.05, 0.55, 0.08, 0.75, 0.9, 0),
  ...heaped(12, fill, (i) => {
    const x = 0.4 + (i % 4) * 0.23, y = 0.75 + (Math.floor(i / 4) % 2) * 0.27, z = 0.08 + Math.floor(i / 8) * 0.14;
    return i % 3 === 0 ? [cyl("paper", 0.1, 0.18, x, y, z, 7, 0.06), cyl("wood", 0.035, 0.05, x, y, z + 0.18, 6)] : [rod([x, y - 0.09, z + 0.07], [x, y + 0.09, z + 0.07], 0.08, 0.08, "brass", 7)];
  }),
];

/** A stone arch between x0 and x1: voussoirs on a half circle, the wall above them up to z. */
function arch(x0: number, x1: number, width: number, z: number): Primitive[] {
  const c = (x0 + x1) / 2, r = (x1 - x0) / 2, n = 9, out: Primitive[] = [];
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * (i + 0.5)) / n, step = (x1 - x0) / n, x = x0 + step * (i + 0.5);
    out.push({ shape: "box", size: [(Math.PI * r) / n + 0.04, width, 0.13], role: i % 2 ? "frame" : "cutB", pos: [c + Math.cos(a) * r, 0, z - r - 0.06 + Math.sin(a) * r], rot: [0, Math.PI / 2 - a, 0] });
    const top = z - r + Math.sqrt(r * r - (x - c) ** 2);
    out.push(box("cut", step, width * 0.9, Math.max(0.03, z - top), x, 0, Math.min(z - 0.03, top)));
  }
  return out;
}

/** The viaduct (5 x 5): three stone arches over a river, the track and a train on top. */
const viaduct: Piece = (rng) => {
  const out: Primitive[] = [...yard(5, "grass", 0.03), box("ballast", 1.9, 4.9, 0.012, 0, 0, 0.03), box("water", 1.5, 4.9, 0.02, 0, 0, 0.032)];
  const top = 1.75;
  for (const x of [-2.25, -0.75, 0.75, 2.25]) out.push(box("cutB", 0.34, 1.05, 0.2, x, 0, 0), box("cut", 0.24, 0.9, top - 0.62, x, 0, 0.2), box("cutB", 0.3, 0.98, 0.07, x, 0, top - 0.55));
  for (const [a, b] of [[-2.13, -0.87], [-0.63, 0.63], [0.87, 2.13]]) out.push(...arch(a, b, 0.86, top - 0.02));
  out.push(box("cutB", 4.9, 1.0, 0.14, 0, 0, top), ...track(0, 0, 4.9, top + 0.14));
  for (const s of [-1, 1]) {
    out.push(box("cut", 4.9, 0.08, 0.14, 0, s * 0.47, top + 0.14));
    for (const x of [-2.25, -0.75, 0.75, 2.25]) out.push(box("cutB", 0.16, 0.12, 0.3, x, s * 0.47, top + 0.14));
  }
  out.push(...sized(locomotive(rng), 1.15, 0.95, 0, top + 0.17), ...sized(wagon(rng), 1.05, -0.15, 0, top + 0.17), ...sized(wagon(rng), 1.05, -1.2, 0, top + 0.17));
  // the banks
  out.push(...lumps(["stone", "stoneDark"], -1.2, 1.5, 0.3, 0.7, 7, 0.12, rng), ...lumps(["leaf", "grass"], 1.7, -1.6, 0.55, 0.55, 8, 0.2, rng), ...lumps(["leaf", "grass"], -1.8, -1.6, 0.4, 0.4, 5, 0.18, rng));
  out.push(cyl("frame", 0.02, 0.9, 1.9, 1.7, 0, 5), box("red", 0.35, 0.02, 0.22, 2.08, 1.7, 0.66), ...tank(-1.9, 1.7, 0.22, 0.4, "wood", "iron"));
  return out;
};

export const RAILWAY_PIECES: Record<string, Piece> = {
  chantier_traverses: sleeperyard, wagonnerie: wagonworks, atelier_locomotives: locoworks, ferblanterie: canworks, conserverie: cannery,
  fabrique_encre: inkmaker, bureau_depeches: telegraph, gare: station, moulin_vapeur: steammill, viaduc: viaduct,
};

export const railway = pieceArchetype("railway", "Railway: the buildings of the railway age (age 7)", RAILWAY_PIECES);

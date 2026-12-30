/**
 * The high miners (age 3) as cut shapes: three buildings of rough stone and timber under pitched slate. The mine house
 * (planks over stone, terracotta slate), the mason's lodge (pale ashlar, grey stone tiles) and the copper smelter (dark
 * stone, iron, red-brown slate). Each has a house alone, ends, rows, bends and Ts, a wing end and two different annexes
 * (cutKit.ts, the shell in outpostsCutShell.ts). MINE_BLOCKS: their outdoor blocks of two tiles by two, redrawn, under
 * the ids of outposts.ts (an add-on joins its house on +x). Fronts to -y. Pure.
 */
import { box, cyl, flat, moved, type Primitive, rock, rod, type Rng, turned, type Vec3 } from "../../homes/homesTools.ts";
import { dome, dot, F, face, H, type P, pennant, pyramid, range, shellOf, type Style } from "./outpostsCutShell.ts";
import type { CutBuilding, CutJoined, CutParts } from "../../drawing/cutKit.ts";

/** A small steady chance of its own, for the lumps of the annexes. */
export const seeded = (seed: number): Rng => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
export const ORES = ["copper", "copperB", "copper", "verdigris"] as const;
export const STONES = ["rough", "roughB", "roughC"] as const;
/** The living rock, darker than the dressed stone. */
export const CRAG = ["roughB", "stone", "stoneB"] as const;

// ---------- what lies about ----------

export const lump = (role: string, x: number, y: number, z: number, r: number, h: number, seed = 3): Primitive => rock(role, x, y, z, r, r * 0.9, h, seeded(seed), 0.28, 1);
export const ore = (x: number, y: number, z: number, i = 0, k = 1): Primitive => rock(ORES[i % 4], x, y, z, 0.07 * k, 0.065 * k, 0.055 * k, seeded(i * 13 + 5), 0.35, 0);
export const lantern = (x: number, y: number, z: number): P => [box("flameB", 0.08, 0.08, 0.1, x, y, z), box("iron", 0.13, 0.13, 0.03, x, y, z + 0.1), box("iron", 0.1, 0.1, 0.02, x, y, z - 0.02)];
export const barrel = (x: number, y: number, z: number, top = "dark", k = 1): P => [cyl("timber", 0.11 * k, 0.26 * k, x, y, z, 10), cyl("iron", 0.117 * k, 0.025, x, y, z + 0.05 * k, 10), cyl("iron", 0.117 * k, 0.025, x, y, z + 0.19 * k, 10), cyl(top, 0.09 * k, 0.02, x, y, z + 0.26 * k, 10)];
export const sack = (x: number, y: number, z: number, role = "rope"): P => [dot(role, x, y, z + 0.11, 0.12, 0.13), cyl("timberB", 0.05, 0.035, x, y, z + 0.22, 7, 0.03)];
/** A basket of ore. */
export const basket = (x: number, y: number, z: number, k = 1): P => [cyl("rope", 0.1 * k, 0.17 * k, x, y, z, 9, 0.14 * k), cyl("timberB", 0.145 * k, 0.025, x, y, z + 0.15 * k, 9),
  ...range(5).map((i) => ore(x + Math.cos(i * 1.9) * 0.07 * k, y + Math.sin(i * 1.9) * 0.07 * k, z + 0.19 * k + (i === 0 ? 0.04 : 0), i, 0.85 * k))];
/** Squared stones stacked, `n` at the foot, `k` courses. */
export const blocks = (x: number, y: number, z: number, n: number, k: number): P => range(k).flatMap((j) => range(n - j).map((i) => box(STONES[(i + j * 2) % 3], 0.19, 0.16, 0.12, x + (i - (n - j - 1) / 2) * 0.205, y, z + j * 0.125)));
/** A pick or a shovel standing against a wall. */
export const pick = (x: number, y: number, z: number, lean = 0.1): P => [rod([x, y - 0.06, z], [x + lean, y, z + 0.5], 0.018, 0.018, "timber", 5), rod([x + lean - 0.13, y, z + 0.43], [x + lean, y, z + 0.51], 0.012, 0.03, "iron", 5), rod([x + lean, y, z + 0.51], [x + lean + 0.13, y, z + 0.43], 0.03, 0.012, "iron", 5)];
export const shovel = (x: number, y: number, z: number): P => [rod([x, y - 0.06, z + 0.14], [x, y, z + 0.54], 0.016, 0.016, "timber", 5), box("iron", 0.11, 0.025, 0.14, x, y - 0.065, z), box("timberB", 0.09, 0.025, 0.02, x, y, z + 0.53)];
/** Logs lying out from a wall, their pale ends to the front. */
export const logs = (x: number, y0: number, y1: number, z: number, n: number): P => range(n).flatMap((k) => range(n - k).flatMap((i) => {
  const u = x + (i - (n - k - 1) / 2) * 0.14, h = z + 0.07 + k * 0.12;
  return [rod([u, y0, h], [u, y1, h], 0.07, 0.07, (i + k) % 2 ? "timber" : "timberB", 8), rod([u, y1, h], [u, y1 - 0.012, h], 0.052, 0.052, "roughC", 8), rod([u, y1 - 0.012, h], [u, y1 - 0.016, h], 0.02, 0.02, "timber", 6)];
}));
export const rails = (x: number, y0: number, y1: number, z = 0): P => [
  ...range(Math.max(1, Math.round((y1 - y0) / 0.17))).map((i) => box("timberB", 0.4, 0.07, 0.025, x, y0 + 0.08 + i * 0.17, z + 0.005)),
  ...[-0.12, 0.12].map((d) => box("iron", 0.035, y1 - y0, 0.035, x + d, (y0 + y1) / 2, z + 0.028)),
];
/** A mine cart heaped with ore: a tub wider at the top, on four wheels. */
export function cart(x: number, y: number): P {
  const q = (w: number, d: number, z: number): Vec3[] => [[x - w, y - d, z], [x + w, y - d, z], [x + w, y + d, z], [x - w, y + d, z]];
  const a = q(0.14, 0.18, 0.15), b = q(0.19, 0.24, 0.39);
  return [...range(4).flatMap((i) => [...face("timber", [a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]], 0.03), rod(b[i], b[(i + 1) % 4], 0.02, 0.02, "iron", 4), rod(a[i], b[i], 0.016, 0.016, "iron", 4)]),
    box("dark", 0.3, 0.4, 0.05, x, y, 0.28),
    ...[-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [rod([x + i * 0.12, y + j * 0.13, 0.11], [x + i * 0.17, y + j * 0.13, 0.11], 0.075, 0.075, "iron", 10), rod([x + i * 0.17, y + j * 0.13, 0.11], [x + i * 0.18, y + j * 0.13, 0.11], 0.025, 0.025, "copper", 6)])),
    ...range(10).map((i) => ore(x + (i < 9 ? (i % 3 - 1) * 0.1 : 0), y + (i < 9 ? (Math.floor(i / 3) - 1) * 0.13 : 0), 0.37 + (i === 9 ? 0.09 : i === 4 ? 0.04 : 0), i, 1.05))];
}
export const smoke = (x: number, y: number, z: number, k = 1): P => range(3).map((i) => rock(i % 2 ? "steam" : "steamB", x + 0.09 * i, y + 0.05 * i, z + i * 0.2, (0.09 + i * 0.04) * k, (0.09 + i * 0.04) * k, (0.07 + i * 0.03) * k, seeded(i + 2), 0.1, 1));
/** A stone chimney from z. */
export const chimney = (x: number, y: number, z: number, h: number, fume = true): P => [box("roughB", 0.25, 0.25, h, x, y, z), ...range(Math.floor(h / 0.2)).map((i) => box(i % 2 ? "rough" : "roughC", 0.27, 0.27, 0.09, x, y, z + 0.05 + i * 0.2)),
  box("slateD", 0.34, 0.34, 0.06, x, y, z + h), cyl("iron", 0.07, 0.11, x, y, z + h + 0.06, 8), ...fume ? smoke(x, y, z + h + 0.3) : []];

// ---------- the walls ----------

/** A course of stones along a wall, its face proud. */
function course(mid: number, len: number, z: number, h: number, size: number, shift: number, roles: readonly string[]): P {
  const out: P = [], s0 = mid - len / 2, s1 = mid + len / 2;
  for (let s = s0 - (shift % 2 ? size / 2 : 0), i = 0; s < s1 - 0.02; s += size, i++) {
    const a = Math.max(s0, s), b = Math.min(s1, s + size - 0.022);
    if (b - a > 0.03) out.push(box(roles[(i * 2 + shift) % roles.length], b - a, 0.04, h - 0.018, (a + b) / 2, F - 0.014, z));
  }
  return out;
}
const hood = (x: number, z: number, w: number, roof: string, out = 0.24): P => [...face(roof, [[x - w, F, z + 0.13], [x + w, F, z + 0.13], [x + w, F - out, z], [x - w, F - out, z]], 0.045),
  rod([x - w, F - out, z], [x + w, F - out, z], 0.022, 0.022, "timberB", 4),
  ...[-1, 1].map((k) => rod([x + k * (w - 0.04), F, z - 0.17], [x + k * (w - 0.04), F - out + 0.05, z], 0.022, 0.022, "timberB", 4))];
/** A window: heavy frame, lit glass with a cross, stone sill and lintel, shutters. */
function window(x: number, z: number, w: number, h: number, shutter?: string): P {
  return [box("timberB", w + 0.09, 0.06, h + 0.09, x, F - 0.014, z - 0.045), box("flameB", w, 0.03, h, x, F - 0.038, z), box("timberB", 0.026, 0.02, h, x, F - 0.056, z), box("timberB", w, 0.02, 0.026, x, F - 0.056, z + h / 2),
    box("roughC", w + 0.17, 0.13, 0.05, x, F - 0.055, z - 0.095), box("roughC", w + 0.17, 0.09, 0.07, x, F - 0.04, z + h + 0.04),
    ...shutter ? [-1, 1].flatMap((k) => [box(shutter, 0.11, 0.03, h + 0.03, x + k * (w / 2 + 0.11), F - 0.038, z - 0.015), box("iron", 0.11, 0.012, 0.022, x + k * (w / 2 + 0.11), F - 0.058, z + h * 0.72), box("iron", 0.11, 0.012, 0.022, x + k * (w / 2 + 0.11), F - 0.058, z + h * 0.2)]) : []];
}
/** A heavy door in a timber frame under its own little slate roof, a step and a lantern. */
function door(x: number, w: number, h: number, leaf: string, roof: string): P {
  return [box("dark", w + 0.02, 0.05, h, x, F - 0.008, 0), box(leaf, w - 0.06, 0.05, h - 0.03, x, F - 0.028, 0), ...range(3).map((i) => box("dark", 0.012, 0.012, h - 0.07, x - w / 4 + i * w / 4, F - 0.056, 0.02)),
    ...[0.13, h - 0.17].map((z) => box("iron", w - 0.1, 0.014, 0.035, x, F - 0.062, z)), dot("copperB", x + w / 4, F - 0.075, h / 2, 0.028),
    ...[-1, 1].map((k) => box("timber", 0.09, 0.12, h + 0.04, x + k * (w / 2 + 0.03), F - 0.04, 0)), box("timberB", w + 0.24, 0.14, 0.09, x, F - 0.045, h + 0.01),
    box("roughC", w + 0.22, 0.24, 0.06, x, F - 0.11, 0), ...hood(x, h + 0.16, w / 2 + 0.17, roof), ...lantern(x + w / 2 + 0.17, F - 0.08, h - 0.22)];
}
/** A round porthole of the gable. */
const oculus = (ring: string, h: number): P => [rod([0, -H - 0.04, h + 0.24], [0, -H - 0.1, h + 0.24], 0.17, 0.17, ring, 10), rod([0, -H - 0.1, h + 0.24], [0, -H - 0.11, h + 0.24], 0.11, 0.11, "flameB", 10), box("timberB", 0.22, 0.015, 0.025, 0, -H - 0.118, h + 0.228), box("timberB", 0.025, 0.015, 0.22, 0, -H - 0.118, h + 0.13)];
/** Two picks crossed. */
export const crossed = (y: number, z: number, k = 1): P => [-1, 1].flatMap((i) => [rod([-i * 0.13 * k, y, z - 0.13 * k], [i * 0.11 * k, y, z + 0.11 * k], 0.018 * k, 0.018 * k, "timber", 5), rod([i * 0.02 * k, y - 0.012, z + 0.14 * k], [i * 0.14 * k, y - 0.012, z + 0.02 * k], 0.022 * k, 0.022 * k, "iron", 4)]);

// ---------- the three shells ----------

const HOUSE: Style = {
  h: 0.98, wall: "timber", seam: "timberB", base: "roughB", post: "timberB", roof: ["slate", "slate", "slateB", "slateC"], ridge: "slateD", rise: 0.74, profile: "pitch",
  // rough stone below, planks above a heavy sill
  skin: (mid, len, h) => [...course(mid, len, 0.02, 0.13, 0.24, 0, STONES), ...course(mid, len, 0.15, 0.13, 0.24, 1, STONES), box("timberB", len, 0.08, 0.07, mid, F - 0.02, 0.28),
    ...range(Math.max(1, Math.round(len / 0.13))).map((i, _, all) => box(i % 3 ? "timber" : "timberB", len / all.length - 0.02, 0.02, h - 0.42, mid - len / 2 + (i + 0.5) * len / all.length, F - 0.008, 0.35))],
  corner: (x, y, h) => [box("roughB", 0.34, 0.34, 0.14, x, y, 0), box("rough", 0.3, 0.3, 0.16, x, y, 0.14), box("timberB", 0.2, 0.2, h - 0.2, x, y, 0.28), box("iron", 0.215, 0.215, 0.04, x, y, 0.5), box("iron", 0.215, 0.215, 0.04, x, y, h - 0.2), box("timber", 0.3, 0.3, 0.07, x, y, h + 0.04)],
  eye: (h) => [...oculus("timberB", h), ...crossed(-H - 0.08, h + 0.58, 0.8)],
  dress: (look, mid, len, h) => {
    if (look === "door") return door(mid, 0.44, 0.66, "verdigris", "slateB");
    if (look === "win") return [...window(mid, 0.46, Math.min(0.3, len - 0.44), 0.27, "verdigris"), ...len > 0.8 ? logs(mid, F, F - 0.2, 0, 3) : []];
    // the rack of tools
    if (look === "tech") return [box("timberB", 0.74, 0.07, 0.06, mid, F - 0.035, 0.64), ...pick(mid - 0.26, F - 0.08, 0.04, 0.02), ...shovel(mid - 0.02, F - 0.06, 0.04), ...pick(mid + 0.22, F - 0.08, 0.04, 0.05), ...lantern(mid + 0.02, F - 0.09, h - 0.24)];
    return [...barrel(mid - 0.27, F - 0.13, 0), ...basket(mid + 0.02, F - 0.15, 0), ...sack(mid + 0.3, F - 0.13, 0), ...window(mid, 0.55, Math.min(0.3, len - 0.44), Math.min(0.22, h - 0.72))];
  },
};

const LODGE: Style = {
  h: 1.04, wall: "rough", seam: "roughB", base: "stoneB", post: "roughC", roof: ["stone", "stoneB", "stone", "stone"], ridge: "iron", rise: 0.82, profile: "pitch",
  // ashlar, a band under the eaves
  skin: (mid, len, h) => [...range(5).flatMap((i) => course(mid, len, 0.15 + i * (h - 0.29) / 5, (h - 0.29) / 5, 0.3, i, ["rough", "roughC", "rough", "roughB"])), box("roughC", len, 0.09, 0.07, mid, F - 0.02, h - 0.13)],
  corner: (x, y, h) => [box("stoneB", 0.36, 0.36, 0.16, x, y, 0), ...range(6).map((i) => box(i % 2 ? "roughC" : "roughB", i % 2 ? 0.26 : 0.32, i % 2 ? 0.32 : 0.26, (h - 0.11) / 6, x, y, 0.15 + i * (h - 0.11) / 6)), box("roughC", 0.36, 0.36, 0.07, x, y, h + 0.04)],
  eye: (h) => [rod([0, -H - 0.04, h + 0.25], [0, -H - 0.1, h + 0.25], 0.22, 0.22, "roughC", 12), rod([0, -H - 0.1, h + 0.25], [0, -H - 0.11, h + 0.25], 0.15, 0.15, "flameB", 12), ...range(4).map((i) => rod([Math.cos(i * 0.785) * 0.16, -H - 0.12, h + 0.25 + Math.sin(i * 0.785) * 0.16], [-Math.cos(i * 0.785) * 0.16, -H - 0.12, h + 0.25 - Math.sin(i * 0.785) * 0.16], 0.014, 0.014, "roughC", 4))],
  dress: (look, mid, len, h) => {
    const arch = (x: number, r: number, z: number, y: number): P => range(7).map((i) => {
      const at = (j: number): Vec3 => [x - Math.cos(j / 7 * Math.PI) * r, y, z + Math.sin(j / 7 * Math.PI) * r];
      return rod(at(i), at(i + 1), 0.05, 0.05, i % 2 ? "roughC" : "roughB", 4);
    });
    const lancet = (x: number, w: number, z: number, tall: number): P => [box("dark", w, 0.04, tall, x, F - 0.025, z), box("flameB", w - 0.07, 0.03, tall - 0.04, x, F - 0.038, z), rod([x, F - 0.03, z + tall], [x, F - 0.06, z + tall], w / 2, w / 2, "flameB", 10), box("roughB", 0.028, 0.02, tall + w / 2 - 0.02, x, F - 0.07, z), ...arch(x, w / 2 + 0.02, z + tall, F - 0.05), box("roughC", w + 0.12, 0.13, 0.055, x, F - 0.055, z - 0.05), ...[-1, 1].map((k) => box("roughC", 0.06, 0.07, tall, x + k * (w / 2 + 0.02), F - 0.045, z))];
    if (look === "door") return [box("dark", 0.46, 0.05, 0.56, mid, F - 0.022, 0), rod([mid, F - 0.02, 0.56], [mid, F - 0.05, 0.56], 0.23, 0.23, "dark", 12), box("timber", 0.38, 0.05, 0.54, mid, F - 0.042, 0), rod([mid, F - 0.042, 0.53], [mid, F - 0.068, 0.53], 0.19, 0.19, "timber", 12), box("dark", 0.014, 0.012, 0.68, mid, F - 0.075, 0.02), ...[0.14, 0.44].map((z) => box("iron", 0.34, 0.012, 0.035, mid, F - 0.074, z)),
      ...arch(mid, 0.26, 0.55, F - 0.06), ...[-1, 1].flatMap((k) => range(3).map((i) => box(i % 2 ? "roughC" : "roughB", 0.11, 0.13, 0.18, mid + k * 0.27, F - 0.04, i * 0.185))), box("roughC", 0.66, 0.24, 0.05, mid, F - 0.11, 0), ...lantern(mid + 0.42, F - 0.08, 0.5)];
    if (look === "win") return len > 0.8 ? [...lancet(mid - 0.19, 0.2, 0.36, 0.3), ...lancet(mid + 0.19, 0.2, 0.36, 0.3)] : lancet(mid, Math.min(0.2, len - 0.4), 0.36, 0.3);
    // dressed stones waiting, the mason's mallet
    if (look === "tech") return [...blocks(mid - 0.12, F - 0.13, 0, 3, 3), box("timber", 0.13, 0.09, 0.08, mid + 0.29, F - 0.13, 0.13), rod([mid + 0.29, F - 0.13, 0], [mid + 0.29, F - 0.13, 0.14], 0.02, 0.02, "timberB", 5), ...lancet(mid + 0.02, 0.2, 0.55, Math.min(0.2, h - 0.82))];
    // a carved stone under its hood, a bench below
    return [box("roughC", 0.4, 0.05, 0.34, mid, F - 0.025, 0.46), box("roughB", 0.3, 0.03, 0.25, mid, F - 0.05, 0.505), ...crossed(F - 0.075, 0.63, 0.7), ...hood(mid, 0.83, 0.26, "stoneB", 0.14), box("roughC", 0.66, 0.2, 0.06, mid, F - 0.12, 0.17), ...[-1, 1].map((k) => box("roughB", 0.09, 0.16, 0.17, mid + k * 0.24, F - 0.12, 0))];
  },
};

const SMELTER: Style = {
  h: 0.96, wall: "roughB", seam: "stoneB", base: "stoneB", post: "iron", roof: ["slateD", "slateB", "slateD", "slateD"], ridge: "copper", rise: 0.68, profile: "pitch",
  // great stones below, iron straps and their studs
  skin: (mid, len, h) => [...course(mid, len, 0.02, 0.17, 0.34, 0, ["stoneB", "roughB", "stone"]), ...course(mid, len, 0.19, 0.17, 0.34, 1, ["stoneB", "roughB", "stone"]), ...course(mid, len, 0.36, 0.17, 0.34, 0, ["roughB", "rough", "roughB"]),
    box("iron", len, 0.03, 0.04, mid, F - 0.014, h - 0.2), ...range(Math.max(1, Math.round(len / 0.24))).map((i, _, all) => dot("copper", mid - len / 2 + (i + 0.5) * len / all.length, F - 0.035, h - 0.18, 0.022))],
  corner: (x, y, h) => [box("stoneB", 0.38, 0.38, 0.3, x, y, 0), box("roughB", 0.29, 0.29, h - 0.26, x, y, 0.3), ...[0.42, h - 0.18].map((z) => box("iron", 0.31, 0.31, 0.05, x, y, z)), box("stone", 0.34, 0.34, 0.08, x, y, h + 0.03), pyramidCap(x, y, h + 0.11)],
  eye: (h) => [...oculus("copper", h), ...[-1, 1].map((k) => rod([k * 0.58, -H - 0.07, h + 0.03], [k * 0.08, -H - 0.07, h + 0.56], 0.02, 0.02, "copper", 5))],
  dress: (look, mid, len, h) => {
    if (look === "door") return door(mid, 0.5, 0.62, "iron", "slateD");
    if (look === "win") return [...window(mid, 0.42, Math.min(0.28, len - 0.44), 0.24), ...range(3).map((i) => box("iron", 0.016, 0.016, 0.24, mid - 0.08 + i * 0.08, F - 0.068, 0.42)), ...hood(mid, 0.78, Math.min(0.26, len / 2 - 0.08), "copper", 0.15)];
    // the mouth of a furnace and its copper pipe
    if (look === "tech") return [box("stone", 0.58, 0.2, 0.5, mid, F - 0.09, 0), box("dark", 0.3, 0.02, 0.24, mid, F - 0.192, 0.07), rod([mid, F - 0.19, 0.31], [mid, F - 0.21, 0.31], 0.15, 0.15, "dark", 10), box("flame", 0.23, 0.02, 0.17, mid, F - 0.204, 0.08), box("flameB", 0.12, 0.02, 0.1, mid, F - 0.215, 0.08), ...range(4).map((i) => box("iron", 0.02, 0.02, 0.24, mid - 0.09 + i * 0.06, F - 0.228, 0.07)),
      ...face("stoneB", [[mid - 0.29, F - 0.19, 0.5], [mid + 0.29, F - 0.19, 0.5], [mid + 0.11, F - 0.09, 0.72], [mid - 0.11, F - 0.09, 0.72]]), rod([mid, F - 0.07, 0.68], [mid, F - 0.07, h - 0.02], 0.075, 0.075, "copper", 9), cyl("copperB", 0.09, 0.035, mid, F - 0.07, 0.76, 9)];
    // ingots in stacks and a vat of washed ore
    return [...range(3).flatMap((j) => range(3 - j).map((i) => box((i + j) % 2 ? "copper" : "copperB", 0.15, 0.2, 0.065, mid - 0.2 + (i - (2 - j) / 2) * 0.17, F - 0.13, j * 0.068))), ...barrel(mid + 0.24, F - 0.14, 0, "verdigris", 1.15), box("dark", 0.34, 0.03, 0.14, mid, F - 0.012, 0.62), ...range(4).map((i) => box("iron", 0.028, 0.02, 0.14, mid - 0.11 + i * 0.075, F - 0.036, 0.62))];
  },
};
function pyramidCap(x: number, y: number, z: number): Primitive {
  return cyl("copper", 0.19, 0.14, x, y, z, 4, 0.02);
}

const house = shellOf(HOUSE), lodge = shellOf(LODGE), smelter = shellOf(SMELTER);

// ---------- what the roofs bear ----------

/** A dormer on a slope facing side `k` (-1 west, 1 east), its own little pitched roof. */
function dormer(k: number, y: number, z: number, wall: string, roof: string, trim = "timberB"): P {
  const x0 = k * 0.54, x1 = k * 0.96, t = z + 0.3;
  return [box(wall, 0.42, 0.38, 0.36, k * 0.75, y, z - 0.06), box(trim, 0.03, 0.25, 0.22, k * 0.955, y, z + 0.04), box("flameB", 0.03, 0.17, 0.15, k * 0.968, y, z + 0.07), box(trim, 0.02, 0.022, 0.17, k * 0.985, y, z + 0.06),
    ...[-1, 1].flatMap((j) => face(roof, [[x0, y + j * 0.28, t - 0.04], [x1 + k * 0.05, y + j * 0.28, t - 0.04], [x1 + k * 0.05, y, t + 0.19], [x0, y, t + 0.19]], 0.045)), ...face(wall, [[x1, y - 0.19, t - 0.02], [x1, y + 0.19, t - 0.02], [x1, y, t + 0.14]]), rod([x0, y, t + 0.2], [x1 + k * 0.1, y, t + 0.2], 0.03, 0.03, "iron", 5)];
}
/** A louvred vent astride the ridge under its own roof. */
function louvre(y: number, z: number, wall: string, roof: string, len = 0.6): P {
  return [box(wall, 0.44, len, 0.34, 0, y, z - 0.08), ...[-1, 1].flatMap((k) => range(3).map((i) => box("dark", 0.02, len - 0.12, 0.035, k * 0.225, y, z + 0.04 + i * 0.065))),
    ...[-1, 1].flatMap((k) => face(roof, [[k * 0.34, y - len / 2 - 0.08, z + 0.24], [k * 0.34, y + len / 2 + 0.08, z + 0.24], [0, y + len / 2 + 0.08, z + 0.52], [0, y - len / 2 - 0.08, z + 0.52]], 0.04)),
    ...[-1, 1].flatMap((j) => face(wall, [[-0.22, y + j * len / 2, z + 0.25], [0.22, y + j * len / 2, z + 0.25], [0, y + j * len / 2, z + 0.47]])), rod([0, y - len / 2 - 0.1, z + 0.53], [0, y + len / 2 + 0.1, z + 0.53], 0.035, 0.035, "iron", 5)];
}
const vane = (x: number, y: number, z: number): P => [rod([x, y, z], [x, y, z + 0.4], 0.018, 0.012, "iron", 5), dot("copper", x, y, z + 0.14, 0.045), ...face("copperB", [[x + 0.02, y, z + 0.4], [x + 0.26, y, z + 0.34], [x + 0.02, y, z + 0.27]]), ore(x, y, z + 0.43, 3, 0.8)];

const houseParts: CutParts = house.parts({
  rows: [["win", "tech"], ["door", "win"], ["plain", "win"]],
  row: (at) => at === 0 ? [...dormer(-1, 0, house.zr(0.75), "timber", "slateB"), ...dormer(1, 0, house.zr(0.75), "timber", "slateB")] : at === 1 ? chimney(0.72, 0, house.zr(0.72) - 0.14, 0.66) : louvre(0, house.top, "timber", "slateB"),
  lone: () => [...chimney(0.72, 0.72, house.zr(0.72) - 0.12, 0.66), ...dormer(-1, 0, house.zr(0.75), "timber", "slateB")],
  end: () => [...chimney(0.72, 0.3, house.zr(0.72) - 0.12, 0.6), ...vane(0, -1.3, house.top + 0.05)],
  knot: () => [...box4("timber", 0.52, 0.38, house.top - 0.16), ...pyramid(["slate", "slateB"], 0, 0, house.top + 0.2, 0.44, 0.42, "slateD"), ...vane(0, 0, house.top + 0.6)],
});
/** A square lantern of the ridge with a lit slit on each side. */
function box4(role: string, w: number, h: number, z: number): P {
  return [box(role, w, w, h, 0, 0, z), box("timberB", w + 0.06, w + 0.06, 0.05, 0, 0, z + h - 0.04), ...[-1, 1].flatMap((k) => [box("flameB", 0.24, 0.025, 0.11, 0, k * w / 2, z + h - 0.18), box("flameB", 0.025, 0.24, 0.11, k * w / 2, 0, z + h - 0.18), box("timberB", 0.028, 0.035, 0.11, 0, k * w / 2, z + h - 0.18), box("timberB", 0.035, 0.028, 0.11, k * w / 2, 0, z + h - 0.18)])];
}
const lodgeParts: CutParts = lodge.parts({
  rows: [["win", "tech"], ["door", "plain"], ["tech", "win"]],
  row: (at) => at === 0 ? [...dormer(-1, 0, lodge.zr(0.74), "rough", "stoneB", "roughC"), ...dormer(1, 0, lodge.zr(0.74), "rough", "stoneB", "roughC")] : at === 1 ? chimney(-0.72, 0, lodge.zr(0.72) - 0.14, 0.68, false) : [...dormer(1, 0, lodge.zr(0.74), "rough", "stoneB", "roughC"), ...vane(0, 0, lodge.top + 0.05)],
  lone: () => [...chimney(0.72, 0.72, lodge.zr(0.72) - 0.12, 0.66), ...dormer(-1, 0, lodge.zr(0.74), "rough", "stoneB", "roughC"), ...vane(0, 0, lodge.top + 0.05)],
  end: () => [box("roughC", 0.18, 0.18, 0.14, 0, -1.3, lodge.top + 0.02), cyl("roughC", 0.11, 0.3, 0, -1.3, lodge.top + 0.16, 4, 0.01), dot("copper", 0, -1.3, lodge.top + 0.48, 0.045)],
  knot: () => [box("rough", 0.5, 0.5, 0.4, 0, 0, lodge.top - 0.18), box("roughC", 0.6, 0.6, 0.07, 0, 0, lodge.top + 0.2), cyl("stoneB", 0.34, 0.55, 0, 0, lodge.top + 0.27, 4, 0.02), dot("copper", 0, 0, lodge.top + 0.86, 0.06)],
});
const smeltParts: CutParts = smelter.parts({
  rows: [["win", "tech"], ["door", "plain"], ["plain", "win"]],
  row: (at) => at === 0 ? louvre(0, smelter.top, "roughB", "slateD", 0.6) : at === 1 ? [...chimney(-0.72, 0, smelter.zr(0.72) - 0.12, 0.7), ...chimney(0.72, 0, smelter.zr(0.72) - 0.12, 0.7, false)] : chimney(0.72, 0, smelter.zr(0.72) - 0.14, 0.76),
  lone: () => [...chimney(0.72, 0.72, smelter.zr(0.72) - 0.12, 0.9), ...louvre(-0.1, smelter.top, "roughB", "slateD", 0.45)],
  end: () => [...chimney(-0.72, 0.3, smelter.zr(0.72) - 0.12, 0.7), ...vane(0, -1.3, smelter.top + 0.05)],
  knot: () => [cyl("roughB", 0.36, 0.34, 0, 0, smelter.top - 0.16, 8), cyl("iron", 0.38, 0.05, 0, 0, smelter.top + 0.16, 8), dome("copper", 0, 0, smelter.top + 0.2, 0.36, 0.3, 8), cyl("iron", 0.08, 0.14, 0, 0, smelter.top + 0.46, 8), ...smoke(0, 0, smelter.top + 0.72)],
});

// ---------- the mine house: the gallery, the headframe, the bell tower ----------

/** The end of a wing: the mouth of the gallery, a shoulder of rock against the gable, the cart coming out. */
function adit(): P {
  const out: P = [...house.wing("plain")];
  for (const [i, [x, y, z, r, h]] of [[-0.86, -1.22, 0.24, 0.4, 0.46], [0.86, -1.22, 0.22, 0.4, 0.42], [-0.62, -1.18, 0.66, 0.34, 0.36], [0.64, -1.18, 0.62, 0.32, 0.34], [-0.26, -1.18, 1.02, 0.36, 0.26], [0.28, -1.18, 1.0, 0.36, 0.28], [0, -1.12, 1.18, 0.28, 0.2], [-1.12, -1.36, 0.08, 0.22, 0.2], [1.12, -1.34, 0.07, 0.2, 0.18]].entries()) out.push(lump(CRAG[i % 3], x, y, z, r, h, i * 7 + 11));
  out.push(box("dark", 0.66, 0.5, 0.82, 0, -1.32, 0));
  for (const y of [-1.6, -1.4]) out.push(...[-0.39, 0.39].map((x) => box("timber", 0.12, 0.12, 0.84, x, y, 0)), box("timberB", 1.04, 0.14, 0.13, 0, y, 0.82), ...[-1, 1].map((k) => rod([k * 0.38, y, 0.58], [k * 0.18, y, 0.86], 0.035, 0.035, "timber", 5)));
  out.push(...range(5).map((i) => box(i % 2 ? "timber" : "timberB", 0.17, 0.42, 0.035, -0.36 + i * 0.18, -1.5, 0.95)), box("timber", 0.56, 0.04, 0.2, 0, -1.7, 0.99), ...crossed(-1.735, 1.09, 0.55),
    ...lantern(0.26, -1.66, 0.62), ...rails(0, -2.15, -1.5), ...cart(0, -1.9), ...basket(-0.78, -1.62, 0), ore(0.62, -1.66, 0.05, 1, 1.5), ore(0.8, -1.56, 0.05, 3), ore(0.56, -1.82, 0.04, 2));
  return out;
}
/** A spoked wheel in the plane y = c. */
export function wheel(x: number, y: number, z: number, r: number, role = "iron", k = 0.033): P {
  const at = (i: number): Vec3 => [x + Math.cos(i / 12 * Math.PI * 2) * r, y, z + Math.sin(i / 12 * Math.PI * 2) * r];
  return [...range(12).map((i) => rod(at(i), at(i + 1), k, k, role, 6)), ...range(6).map((i) => rod(at(i), at(i + 6), k / 2, k / 2, role, 4)), rod([x, y - 0.05, z], [x, y + 0.05, z], 0.05, 0.05, "copper", 8)];
}
/** A square stone shaft of side 0.94 about (c, c), coursed on the two faces the camera sees, its door to the front. */
function shaft(c: number, h: number): P {
  const n = Math.round((h - 0.2) / 0.27), k = (h - 0.2) / n;
  return [box("roughB", 0.94, 0.94, 0.22, c, c, 0), box("rough", 0.84, 0.84, h - 0.2, c, c, 0.2), box("timberB", 0.94, 0.94, 0.1, c, c, h),
    ...moved(range(n).flatMap((i) => course(0, 0.84, 0.22 + i * k, k, 0.29, i, STONES)), c, c - 0.42 - F),
    ...moved(turned(range(n).flatMap((i) => course(0, 0.84, 0.22 + i * k, k, 0.29, i + 1, STONES)), -Math.PI / 2), c - 0.42 - F, c),
    box("dark", 0.34, 0.04, 0.56, c, c - 0.44, 0.2), box("timber", 0.09, 0.05, 0.62, c - 0.21, c - 0.45, 0.2), box("timber", 0.09, 0.05, 0.62, c + 0.21, c - 0.45, 0.2), box("timberB", 0.56, 0.07, 0.1, c, c - 0.45, 0.8), ...lantern(c + 0.33, c - 0.46, 0.62),
    ...[-1, 1].flatMap((i) => [box("flameB", 0.13, 0.02, 0.2, c + i * 0.17, c - 0.45, h - 0.42), box("timberB", 0.17, 0.02, 0.04, c + i * 0.17, c - 0.455, h - 0.22)])];
}
/** The bend: the headframe over its shaft house at the outer corner, two wheels under a little roof. */
function headframe(): P {
  const c = -1, out: P = [...house.bend(), ...shaft(c, 1.5)], foot = 1.6, h = 3.1;
  const leg = (i: number, j: number, z: number): Vec3 => { const w = 0.4 - (z - foot) / (h - foot) * 0.14; return [c + i * w, c + j * w, z]; };
  for (const i of [-1, 1]) for (const j of [-1, 1]) out.push(rod(leg(i, j, foot), leg(i, j, h), 0.06, 0.05, "timber", 4));
  for (const [z0, z1] of [[foot + 0.04, 2.34], [2.34, h - 0.06]]) for (const k of [-1, 1]) {
    out.push(rod(leg(-1, k, z0), leg(1, k, z1), 0.026, 0.026, "timberB", 4), rod(leg(1, k, z0), leg(-1, k, z1), 0.026, 0.026, "timberB", 4), rod(leg(-1, k, z1), leg(1, k, z1), 0.04, 0.04, "timberB", 4));
    out.push(rod(leg(k, -1, z0), leg(k, 1, z1), 0.026, 0.026, "timberB", 4), rod(leg(k, 1, z0), leg(k, -1, z1), 0.026, 0.026, "timberB", 4), rod(leg(k, -1, z1), leg(k, 1, z1), 0.04, 0.04, "timberB", 4));
  }
  out.push(box("timberB", 0.68, 0.68, 0.08, c, c, h), ...[-0.12, 0.12].flatMap((d) => wheel(c, c + d, h + 0.34, 0.3)), ...[-1, 1].map((k) => box("timber", 0.06, 0.34, 0.36, c + k * 0.35, c, h + 0.06)),
    ...pyramid(["slate", "slateB"], c, c, h + 0.72, 0.44, 0.46, "slateD"), ...[-1, 1].flatMap((i) => [-1, 1].map((j) => rod([c + i * 0.3, c + j * 0.3, h], [c + i * 0.34, c + j * 0.34, h + 0.76], 0.03, 0.03, "timber", 4))),
    rod([c - 0.3, c - 0.12, h + 0.34], [c - 0.3, c - 0.12, 2.05], 0.009, 0.009, "rope", 4), cyl("timberB", 0.1, 0.18, c - 0.3, c - 0.12, 1.87, 9, 0.12), cyl("iron", 0.123, 0.025, c - 0.3, c - 0.12, 2.0, 9), ...range(4).map((i) => ore(c - 0.33 + i * 0.025, c - 0.12, 2.06, i, 0.6)),
    ...vane(c, c, h + 1.12));
  return out;
}
/** The T: the bell tower of the miners, stone below, a timber gallery, the great bell. */
function belfry(): P {
  const z = house.top - 0.35, out: P = [...house.fork()];
  out.push(box("rough", 0.86, 0.86, 1.05, 0, 0, z - 0.4), ...[0, 1, 2, 3].flatMap((s) => turned([...range(4).flatMap((i) => [-1, 1].map((k) => box(i % 2 ? "roughC" : "roughB", i % 2 ? 0.12 : 0.17, 0.03, 0.14, k * (i % 2 ? 0.37 : 0.345), -0.435, z + 0.06 + i * 0.15))), box("timberB", 0.24, 0.03, 0.34, 0, -0.44, z + 0.22), box("flameB", 0.15, 0.02, 0.25, 0, -0.46, z + 0.26), box("timberB", 0.02, 0.015, 0.25, 0, -0.473, z + 0.26)], s * Math.PI / 2)),
    box("timberB", 0.94, 0.94, 0.09, 0, 0, z + 0.65), ...[0, 1, 2, 3].flatMap((s) => turned([rod([-0.44, -0.44, z + 0.94], [0.44, -0.44, z + 0.94], 0.026, 0.026, "timber", 4), ...range(6).map((i) => rod([-0.44 + i * 0.176, -0.44, z + 0.72], [-0.44 + i * 0.176, -0.44, z + 0.94], 0.018, 0.018, "timber", 4))], s * Math.PI / 2)),
    ...[-1, 1].flatMap((i) => [-1, 1].map((j) => box("timber", 0.11, 0.11, 0.72, i * 0.33, j * 0.33, z + 0.72))),
    rod([-0.33, 0, z + 1.38], [0.33, 0, z + 1.38], 0.035, 0.035, "timberB", 5), { shape: "lathe", sides: 12, role: "copper", pos: [0, 0, z + 0.9], profile: [[0.22, 0], [0.17, 0.08], [0.13, 0.28], [0.08, 0.38], [0, 0.41]] } as Primitive, cyl("copperB", 0.225, 0.04, 0, 0, z + 0.9, 12), rod([0, 0, z + 0.9], [0, 0, z + 0.8], 0.028, 0.035, "iron", 6),
    box("timberB", 0.88, 0.88, 0.08, 0, 0, z + 1.43), ...pyramid(["slate", "slateB"], 0, 0, z + 1.5, 0.45, 1.05, "slateD"), ...pennant(0, 0, z + 2.54, 0.38, "timberB", "copperB"));
  return out;
}

// ---------- the mason's lodge: the saw yard, the treadwheel crane, the stone tower ----------

/** The end of a wing: the cutting porch, a stone saw and the dressed blocks under the gable. */
function sawyard(): P {
  const z = LODGE.h, out: P = [...lodge.wing()];
  // the porch: two stone piers and a pitched roof before the door
  out.push(...[-0.82, 0.82].flatMap((x) => [box("stoneB", 0.3, 0.3, 0.14, x, -1.72, 0), box("rough", 0.2, 0.2, 0.74, x, -1.72, 0.12), box("roughC", 0.28, 0.28, 0.08, x, -1.72, 0.84)]),
    ...[-1, 1].flatMap((k) => range(4).flatMap((i) => face(i % 2 ? "stoneB" : "stone", [[k * (1.0 - i * 0.25), -1.92, 0.88 + i * 0.145], [k * (1.0 - i * 0.25), -1.14, 0.88 + i * 0.145], [k * (0.75 - i * 0.25), -1.14, 1.04 + i * 0.145], [k * (0.75 - i * 0.25), -1.92, 1.04 + i * 0.145]], 0.05))),
    ...face("rough", [[-0.86, -1.82, 0.91], [0.86, -1.82, 0.91], [0, -1.82, 1.42]], 0.07), box("timberB", 1.86, 0.11, 0.09, 0, -1.79, 0.84), rod([0, -1.97, 1.5], [0, -1.12, 1.5], 0.045, 0.045, "iron", 6), ...crossed(-1.88, 1.12, 0.8));
  // the block on the saw bench
  out.push(box("timber", 0.62, 0.3, 0.07, -0.32, -1.56, 0.16), ...[-0.56, -0.08].map((x) => box("timberB", 0.07, 0.28, 0.16, x, -1.56, 0)), box("roughC", 0.44, 0.24, 0.24, -0.32, -1.56, 0.23),
    box("iron", 0.012, 0.3, 0.1, -0.3, -1.6, 0.4), rod([-0.3, -1.76, 0.5], [-0.3, -1.44, 0.5], 0.02, 0.02, "timber", 5), ...blocks(0.4, -1.55, 0, 3, 3), ...blocks(1.08, -1.4, 0, 2, 2), lump("roughC", -1.08, -1.42, 0.08, 0.2, 0.16, 9), lump("rough", -1.2, -1.2, 0.06, 0.14, 0.12, 4));
  out.push(...louvre(0.45, lodge.top, "rough", "stoneB", 0.7), box("roughC", 0.2, 0.2, 0.3, 0, -1.3, z + 0.82), dot("copper", 0, -1.3, z + 1.2, 0.06));
  return out;
}
/** The bend: the treadwheel crane on its round stone tower, a block in the air. */
function crane(): P {
  const c = -1, h = 1.7, out: P = [...lodge.bend()];
  out.push(cyl("stoneB", 0.47, 0.26, c, c, 0, 12), cyl("rough", 0.43, h, c, c, 0, 12, 0.39), ...[0.55, 1.1].map((z) => cyl("roughB", 0.445 - z * 0.022, 0.07, c, c, z, 12)), cyl("roughC", 0.47, 0.11, c, c, h, 12),
    box("dark", 0.24, 0.05, 0.46, c, c - 0.42, 0.24), box("roughC", 0.34, 0.07, 0.08, c, c - 0.42, 0.7), box("flameB", 0.11, 0.04, 0.18, c, c - 0.4, 1.3), ...range(8).map((i) => box("roughC", 0.11, 0.11, 0.12, c + Math.cos(i * 0.785) * 0.39, c + Math.sin(i * 0.785) * 0.39, h + 0.11)));
  const z = h + 0.11, tip: Vec3 = [c + 0.4, c - 0.4, z + 1.7];
  out.push(...wheel(c - 0.02, c + 0.08, z + 0.46, 0.4, "timber", 0.042), ...wheel(c - 0.02, c + 0.32, z + 0.46, 0.4, "timber", 0.042), ...range(12).map((i) => { const a = i / 12 * Math.PI * 2; return rod([c - 0.02 + Math.cos(a) * 0.4, c + 0.08, z + 0.46 + Math.sin(a) * 0.4], [c - 0.02 + Math.cos(a) * 0.4, c + 0.32, z + 0.46 + Math.sin(a) * 0.4], 0.02, 0.02, "timberB", 4); }),
    rod([c - 0.02, c - 0.1, z + 0.46], [c - 0.02, c + 0.42, z + 0.46], 0.05, 0.05, "iron", 8),
    rod([c, c - 0.12, z], [c, c - 0.12, z + 1.7], 0.085, 0.065, "timberB", 4), rod([c, c - 0.12, z + 0.9], tip, 0.065, 0.05, "timber", 4), rod([c, c - 0.12, z + 1.7], tip, 0.02, 0.02, "rope", 4), rod([c, c - 0.12, z + 1.7], [c, c + 0.2, z + 0.86], 0.02, 0.02, "rope", 4),
    dot("iron", tip[0], tip[1], tip[2], 0.07), rod(tip, [tip[0], tip[1], 1.4], 0.01, 0.01, "rope", 4), ...[-1, 1].map((k) => rod([tip[0], tip[1], 1.42], [tip[0] + k * 0.07, tip[1], 1.2], 0.009, 0.009, "rope", 4)), box("roughC", 0.14, 0.14, 0.22, tip[0], tip[1], 0.98),
    ...pennant(c, c - 0.12, z + 1.7, 0.3, "timberB", "copperB"));
  return out;
}
/** The T: the stone tower of the lodge, buttressed, its pinnacles and tall roof. */
function tower(): P {
  const z = LODGE.h, h = 1.95, out: P = [...lodge.fork()];
  out.push(box("rough", 0.8, 0.8, h, 0, 0, z - 0.05), box("roughC", 0.9, 0.9, 0.08, 0, 0, z + 0.78), box("roughC", 0.94, 0.94, 0.11, 0, 0, z + h - 0.09),
    ...[-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [box("roughB", 0.18, 0.18, h, i * 0.37, j * 0.37, z - 0.05), box("roughC", 0.16, 0.16, 0.22, i * 0.37, j * 0.37, z + h), cyl("stoneB", 0.1, 0.36, i * 0.37, j * 0.37, z + h + 0.22, 4, 0.01), dot("copper", i * 0.37, j * 0.37, z + h + 0.61, 0.035)])),
    ...[0, 1, 2, 3].flatMap((s) => turned([...[-0.13, 0.13].flatMap((x) => [box("dark", 0.17, 0.03, 0.42, x, -0.41, z + 1.05), rod([x, -0.41, z + 1.47], [x, -0.425, z + 1.47], 0.085, 0.085, "dark", 10), box("flameB", 0.09, 0.02, 0.4, x, -0.428, z + 1.06)]), box("roughC", 0.52, 0.07, 0.06, 0, -0.43, z + 0.99), box("roughC", 0.04, 0.05, 0.54, 0, -0.43, z + 1.05),
      rod([0, -0.4, z + 0.48], [0, -0.43, z + 0.48], 0.17, 0.17, "roughC", 12), rod([0, -0.43, z + 0.48], [0, -0.44, z + 0.48], 0.11, 0.11, "flameB", 12)], s * Math.PI / 2)),
    ...pyramid(["stoneB", "stone"], 0, 0, z + h + 0.02, 0.4, 1.3, "iron"), ...vane(0, 0, z + h + 1.3));
  return out;
}

// ---------- the copper smelter: the furnaces, the great stack, the trip hammer ----------

/** The end of a wing: two kilns of copper at the gable, their stacks, the ingots between. */
function furnaces(): P {
  const out: P = [...smelter.wing()];
  for (const x of [-0.72, 0.72]) {
    out.push(cyl("stoneB", 0.42, 0.2, x, -1.42, 0, 10), cyl("roughB", 0.37, 0.4, x, -1.42, 0.2, 10, 0.34), dome("rough", x, -1.42, 0.6, 0.34, 0.3, 10), cyl("iron", 0.385, 0.045, x, -1.42, 0.3, 10, 0.37), cyl("iron", 0.355, 0.045, x, -1.42, 0.55, 10, 0.345),
      box("dark", 0.22, 0.05, 0.22, x, -1.78, 0.08), box("flame", 0.17, 0.04, 0.17, x, -1.79, 0.09), box("flameB", 0.09, 0.03, 0.09, x, -1.805, 0.09), box("stone", 0.32, 0.12, 0.07, x, -1.79, 0.3), ...chimney(x, -1.4, 0.78, 1.0 + (x < 0 ? 0.25 : 0), true));
  }
  out.push(...range(3).flatMap((j) => range(3 - j).map((i) => box((i + j) % 2 ? "copper" : "copperB", 0.16, 0.24, 0.07, (i - (2 - j) / 2) * 0.18, -1.62, j * 0.073))), box("stoneB", 0.3, 0.14, 0.06, 0, -1.92, 0), box("flame", 0.22, 0.08, 0.02, 0, -1.92, 0.055),
    ...louvre(0.35, smelter.top, "roughB", "slateD", 1.0), ...crossed(-H - 0.09, SMELTER.h + 0.62, 0.7));
  return out;
}
/** The bend: the great round stack of the smelter, banded in iron and copper, on its square hearth. */
function stack(): P {
  const c = -1, out: P = [...smelter.bend()], r = (z: number) => 0.38 - (z - 1.1) * 0.055;
  out.push(box("stoneB", 0.94, 0.94, 0.26, c, c, 0), box("roughB", 0.84, 0.84, 0.86, c, c, 0.24), box("stone", 0.94, 0.94, 0.1, c, c, 1.08),
    ...[0, -Math.PI / 2].flatMap((a) => moved(turned([box("stone", 0.5, 0.05, 0.42, 0, -0.42, 0.26), rod([0, -0.4, 0.66], [0, -0.45, 0.66], 0.25, 0.25, "stone", 10), box("dark", 0.36, 0.03, 0.32, 0, -0.445, 0.3), box("flame", 0.28, 0.02, 0.22, 0, -0.458, 0.32), box("flameB", 0.14, 0.02, 0.13, 0, -0.468, 0.32), ...range(4).map((i) => box("iron", 0.022, 0.015, 0.34, -0.12 + i * 0.08, -0.48, 0.3))], a), c, c)),
    cyl("roughB", r(1.18), 2.3, c, c, 1.18, 12, r(3.48)), ...[1.45, 2.1, 2.75].map((z) => cyl("iron", r(z) + 0.02, 0.06, c, c, z, 12, r(z + 0.06) + 0.02)), cyl("copper", r(3.25) + 0.035, 0.15, c, c, 3.22, 12), cyl("stoneB", 0.3, 0.12, c, c, 3.48, 12), cyl("dark", 0.19, 0.04, c, c, 3.59, 12), ...smoke(c - 0.05, c - 0.02, 3.82, 1.3));
  return out;
}
/** The T: the hopper tower, ore tipped down to the hammers, a copper roof. */
function hopper(): P {
  const z = smelter.top - 0.35, out: P = [...smelter.fork()];
  out.push(box("roughB", 0.84, 0.84, 0.95, 0, 0, z - 0.25), box("iron", 0.92, 0.92, 0.07, 0, 0, z + 0.68),
    ...[0, 1, 2, 3].flatMap((s) => turned([box("iron", 0.3, 0.03, 0.26, 0, -0.43, z + 0.3), box("flame", 0.22, 0.02, 0.18, 0, -0.45, z + 0.34), box("iron", 0.024, 0.015, 0.18, 0, -0.465, z + 0.34)], s * Math.PI / 2)),
    ...[-1, 1].flatMap((i) => [-1, 1].map((j) => box("timberB", 0.11, 0.11, 0.7, i * 0.37, j * 0.37, z + 0.75))),
    cyl("timber", 0.2, 0.36, 0, 0, z + 0.81, 4, 0.46), cyl("iron", 0.47, 0.05, 0, 0, z + 1.15, 4), ...range(9).map((i) => ore(Math.cos(i * 2.4) * 0.028 * i, Math.sin(i * 2.4) * 0.028 * i, z + 1.22, i, 1.3)),
    box("timberB", 0.9, 0.9, 0.08, 0, 0, z + 1.45), dome("copper", 0, 0, z + 1.53, 0.45, 0.52, 8), cyl("copperB", 0.47, 0.05, 0, 0, z + 1.51, 8), cyl("iron", 0.09, 0.2, 0, 0, z + 2.0, 8, 0.07), dot("verdigris", 0, 0, z + 2.27, 0.07));
  return out;
}

export const MINE_CUT: { ruins: Record<string, CutBuilding>; names: Record<string, string>; own: Record<string, CutParts>; joined: CutJoined } = {
  ruins: {
    minehouse: { kind: "mhall", head: "madit", bend: "mframe", fork: "mbell", name: "Le carreau de la mine", looks: ["aux lucarnes", "à la cheminée", "au lanterneau"] },
    masonlodge: { kind: "mlodge", head: "msaw", bend: "mcrane", fork: "mtower", name: "La loge des tailleurs", looks: ["aux lucarnes", "à la cheminée", "à la girouette"] },
    coppersmelt: { kind: "msmelt", head: "mkiln", bend: "mstack", fork: "mhopper", name: "La fonderie de cuivre", looks: ["au lanterneau", "aux deux cheminées", "à la cheminée"] },
  },
  names: {
    mhall: "Maison des mineurs", madit: "Entrée de galerie", mframe: "Chevalement", mbell: "Beffroi à cloche",
    mlodge: "Loge des tailleurs", msaw: "Auvent de taille", mcrane: "Grue à roue", mtower: "Tour de pierre",
    msmelt: "Fonderie", mkiln: "Fours à cuivre", mstack: "Grande cheminée", mhopper: "Tour à minerai",
  },
  own: { mhall: houseParts, mlodge: lodgeParts, msmelt: smeltParts },
  joined: {
    madit: { Head: adit }, mframe: { Turn: headframe }, mbell: { Fork: belfry },
    msaw: { Head: sawyard }, mcrane: { Turn: crane }, mtower: { Fork: tower },
    mkiln: { Head: furnaces }, mstack: { Turn: stack }, mhopper: { Fork: hopper },
  },
};

// ---------- the blocks of two tiles by two ----------

type Draw = (rng: Rng) => Primitive[];

/** Gravel, mottled, with a few pebbles. */
function ground(rng: Rng): P {
  const spot = () => (rng() - 0.5) * 1.7, out: P = [box("gravel", 2, 2, 0.02, 0, 0, -0.012)];
  for (let i = 0; i < 22; i++) out.push(flat(["gravelB", "gravelB", "gravel", "roughB"][i % 4], 0.07 + rng() * 0.14, 0.009 + i * 0.0001, 0.004, 8, spot(), spot()));
  for (let i = 0; i < 7; i++) out.push(rock(STONES[i % 3], (rng() - 0.5) * 1.85, (rng() - 0.5) * 1.85, 0.02, 0.04, 0.035, 0.03, rng, 0.3, 0));
  return out;
}
/**
 * The shed of an add-on: a pitched slate roof, ridge along x from x0 past the edge (x = 1.3), its gable of planks to
 * the west, on stone-shod posts, a back of boards over a low wall.
 */
function shed(x0: number, cy: number, w: number): P {
  const out: P = [], x1 = 1.3, z = 0.76, h = 0.36, e = w + 0.14;
  for (const k of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const a = e * (1 - i / 4), b = e * (1 - (i + 1) / 4), z0 = z + h * i / 4 + 0.035, z1 = z + h * (i + 1) / 4;
      for (let x = x0 - 0.12, j = 0; x < x1 - 0.02; x += 0.24, j++) out.push(...face(["slate", "slate", "slateB", "slateC"][(j * 3 + i) % 4], [[x, cy + k * a, z0], [Math.min(x1, x + 0.235), cy + k * a, z0], [Math.min(x1, x + 0.235), cy + k * b, z1], [x, cy + k * b, z1]], 0.04));
    }
    out.push(rod([x0 - 0.13, cy + k * e, z + 0.03], [x0 - 0.13, cy, z + h + 0.04], 0.035, 0.035, "timberB", 4), rod([x0 - 0.1, cy + k * w, z - 0.02], [x1, cy + k * w, z - 0.02], 0.045, 0.045, "timberB", 4));
    for (const x of [x0, 0.56]) out.push(box("rough", 0.17, 0.17, 0.13, x, cy + k * w, 0), box("timber", 0.1, 0.1, z - 0.13, x, cy + k * w, 0.11), rod([x, cy + k * w, z - 0.28], [x + (x < 0 ? 0.2 : -0.2), cy + k * w, z - 0.02], 0.028, 0.028, "timberB", 4));
  }
  out.push(rod([x0 - 0.16, cy, z + h + 0.04], [x1, cy, z + h + 0.04], 0.05, 0.05, "slateD", 6),
    ...face("timber", [[x0, cy - w, z - 0.02], [x0, cy + w, z - 0.02], [x0, cy, z + h - 0.06]], 0.05), ...[-0.5, 0, 0.5].map((k) => box("timberB", 0.015, 0.035, h * (1 - Math.abs(k)) - 0.08, x0 - 0.035, cy + k * w, z - 0.02)), box("timberB", 0.08, w * 2 + 0.1, 0.07, x0, cy, z - 0.07));
  const back = cy + w + 0.01, len = x1 - x0 - 0.3;
  out.push(...range(Math.round(len / 0.14)).map((i, _, all) => box(i % 3 ? "timber" : "timberB", len / all.length - 0.018, 0.04, z - 0.32, x0 + (i + 0.5) * len / all.length, back, 0.28)),
    ...range(Math.round(len / 0.23)).flatMap((i, _, all) => [0, 1].map((j) => box(STONES[(i + j) % 3], len / all.length - 0.02, 0.11, 0.135, x0 + (i + 0.5) * len / all.length, back, j * 0.14))));
  return out;
}

const mineTimber: Draw = (rng) => {
  const out: P = [...ground(rng), ...shed(-0.72, 0.34, 0.46)];
  // the stack under the shed, its ends to the front
  out.push(...logs(-0.34, 0.68, 0.06, 0, 4), ...logs(0.3, 0.68, 0.14, 0, 3), ...logs(0.76, 0.68, 0.2, 0, 2));
  // sawn planks crossed on their bearers
  for (let j = 0; j < 3; j++) out.push(...range(4).map((i) => box((i + j) % 2 ? "timber" : "roughC", 0.82, 0.085, 0.045, 0.36, -0.72 + i * 0.1 + j * 0.01, 0.05 + j * 0.052)));
  out.push(...[0.06, 0.66].map((x) => box("timberB", 0.08, 0.46, 0.05, x, -0.57, 0)));
  // the sawhorse, a log on it, the bow saw and the chopping block
  for (const x of [-0.66, -0.26]) out.push(rod([x - 0.02, -0.66, 0], [x, -0.42, 0.34], 0.028, 0.028, "timberB", 5), rod([x - 0.02, -0.42, 0], [x, -0.66, 0.34], 0.028, 0.028, "timberB", 5));
  out.push(rod([-0.82, -0.54, 0.33], [-0.1, -0.54, 0.33], 0.085, 0.085, "timber", 9), rod([-0.82, -0.54, 0.33], [-0.835, -0.54, 0.33], 0.065, 0.065, "roughC", 9), box("iron", 0.012, 0.3, 0.05, -0.46, -0.56, 0.41), rod([-0.46, -0.71, 0.42], [-0.46, -0.69, 0.56], 0.016, 0.016, "timber", 4), rod([-0.46, -0.41, 0.42], [-0.46, -0.43, 0.56], 0.016, 0.016, "timber", 4), rod([-0.46, -0.69, 0.55], [-0.46, -0.43, 0.55], 0.016, 0.016, "timber", 4),
    cyl("timberB", 0.12, 0.2, -0.72, -0.12, 0, 9), cyl("roughC", 0.1, 0.012, -0.72, -0.12, 0.2, 9), rod([-0.72, -0.12, 0.23], [-0.52, -0.2, 0.44], 0.018, 0.018, "timber", 5), box("iron", 0.11, 0.035, 0.09, -0.72, -0.12, 0.2),
    ...range(6).map((i) => box(i % 2 ? "roughC" : "timber", 0.11, 0.04, 0.03, -0.55 + rng() * 0.3, -0.85 + rng() * 0.15, 0, rng() * 3)));
  return out;
};

const mineMason: Draw = (rng) => [...ground(rng), ...shed(-0.72, 0.34, 0.46),
  ...blocks(-0.3, 0.5, 0, 4, 4), ...blocks(0.55, 0.5, 0, 3, 3),
  // the banker: a block being dressed, mallet and chisels
  box("stoneB", 0.34, 0.28, 0.2, -0.45, -0.42, 0), box("roughC", 0.4, 0.3, 0.22, -0.45, -0.42, 0.2), box("rough", 0.14, 0.31, 0.012, -0.32, -0.42, 0.42),
  rod([-0.62, -0.46, 0.45], [-0.4, -0.5, 0.45], 0.018, 0.018, "timber", 5), box("timberB", 0.09, 0.14, 0.09, -0.64, -0.46, 0.42), rod([-0.36, -0.36, 0.43], [-0.2, -0.34, 0.43], 0.014, 0.01, "iron", 4),
  ...range(14).map(() => rock(STONES[Math.floor(rng() * 3)], -0.45 + (rng() - 0.5) * 0.75, -0.68 + (rng() - 0.5) * 0.3, 0.02, 0.04, 0.035, 0.028, rng, 0.35, 0)),
  // the sled with its great stone
  ...[0.24, 0.62].map((x) => rod([x, -0.84, 0.04], [x, -0.2, 0.04], 0.035, 0.035, "timberB", 5)), box("timber", 0.48, 0.44, 0.05, 0.43, -0.52, 0.07), box("roughC", 0.38, 0.32, 0.26, 0.43, -0.52, 0.12), box("rope", 0.4, 0.03, 0.27, 0.43, -0.52, 0.125), rod([0.43, -0.7, 0.2], [0.2, -0.94, 0.02], 0.012, 0.012, "rope", 4),
  ...pick(0.82, -0.1, 0, -0.06)];

const mineCopper: Draw = (rng) => {
  const out: P = [...ground(rng), ...shed(-0.72, 0.34, 0.46)];
  // the two bins of ore
  for (const x of [-0.36, 0.24]) {
    out.push(box("timberB", 0.54, 0.06, 0.22, x, 0.06, 0), box("timber", 0.54, 0.07, 0.04, x, 0.055, 0.22), box("timberB", 0.06, 0.54, 0.3, x - 0.27, 0.32, 0), box("timberB", 0.06, 0.54, 0.3, x + 0.27, 0.32, 0));
    for (let i = 0; i < 20; i++) out.push(ore(x - 0.17 + (i % 4) * 0.11, 0.15 + Math.floor(i / 5) * 0.11, 0.16 + Math.floor(i / 5) * 0.035 + rng() * 0.05, i + (x > 0 ? 3 : 0), 1.25));
  }
  // the little furnace and its bellows, the pot, the ingots
  out.push(cyl("stoneB", 0.26, 0.12, -0.5, -0.48, 0, 9), cyl("roughB", 0.23, 0.2, -0.5, -0.48, 0.12, 9, 0.2), dome("rough", -0.5, -0.48, 0.32, 0.2, 0.18, 9), cyl("stone", 0.07, 0.22, -0.5, -0.48, 0.46, 8, 0.055), box("dark", 0.15, 0.04, 0.15, -0.5, -0.71, 0.06), box("flame", 0.11, 0.03, 0.11, -0.5, -0.72, 0.07), box("flameB", 0.06, 0.02, 0.06, -0.5, -0.737, 0.07), ...smoke(-0.5, -0.48, 0.82, 0.7),
    ...face("hide", [[-0.9, -0.62, 0.1], [-0.9, -0.34, 0.1], [-0.72, -0.48, 0.16]], 0.09), rod([-0.74, -0.48, 0.14], [-0.66, -0.48, 0.14], 0.025, 0.025, "iron", 5), rod([-0.9, -0.62, 0.15], [-0.99, -0.68, 0.22], 0.018, 0.018, "timber", 4),
    cyl("iron", 0.09, 0.14, -0.08, -0.68, 0, 9, 0.13), cyl("flameB", 0.11, 0.012, -0.08, -0.68, 0.14, 9),
    ...range(3).flatMap((j) => range(3 - j).map((i) => box((i + j) % 2 ? "copper" : "copperB", 0.14, 0.24, 0.06, 0.47 + (i - (2 - j) / 2) * 0.16, -0.55, j * 0.063))), ...basket(0.3, -0.24, 0, 0.9));
  return out;
};

/** The adit: a shoulder of rock, a timbered mouth under its little roof, a cart coming out on its rails. */
const mineAdit: Draw = (rng) => {
  const out: P = ground(rng);
  for (const [i, [x, y, z, r, h]] of [[-0.64, 0.5, 0.26, 0.4, 0.52], [0.64, 0.5, 0.24, 0.42, 0.48], [-0.42, 0.66, 0.66, 0.38, 0.4], [0.42, 0.68, 0.6, 0.4, 0.38], [0, 0.66, 0.92, 0.46, 0.34], [-0.1, 0.78, 1.14, 0.28, 0.24], [0, 0.5, 0.86, 0.34, 0.14], [-0.86, 0.14, 0.08, 0.18, 0.18], [0.86, 0.12, 0.06, 0.16, 0.15], [0, 0.82, 0.2, 0.5, 0.45]].entries()) out.push(lump(CRAG[i % 3], x, y, z, r, h, i * 11 + 7));
  out.push(box("dark", 0.56, 0.5, 0.68, 0, 0.3, 0));
  for (const y of [0.06, 0.24]) out.push(...[-0.34, 0.34].map((x) => box("timber", 0.12, 0.12, 0.7, x, y, 0)), box("timberB", 0.92, 0.14, 0.12, 0, y, 0.68), ...[-1, 1].map((k) => rod([k * 0.33, y, 0.48], [k * 0.16, y, 0.72], 0.03, 0.03, "timber", 5)));
  out.push(...[-1, 1].flatMap((k) => face("slateB", [[k * 0.54, -0.12, 0.82], [k * 0.54, 0.44, 0.82], [0, 0.44, 1.06], [0, -0.12, 1.06]], 0.045)), ...face("timber", [[-0.44, -0.04, 0.8], [0.44, -0.04, 0.8], [0, -0.04, 1.0]]), rod([0, -0.15, 1.08], [0, 0.46, 1.08], 0.035, 0.035, "slateD", 5), ...crossed(-0.08, 0.88, 0.5),
    ...lantern(0.24, -0.02, 0.52), ...rails(0, -0.99, 0.08), ...cart(0, -0.46), ...basket(-0.58, -0.3, 0), ...pick(0.5, -0.02, 0, 0.04), ore(0.55, -0.42, 0.05, 1, 1.4), ore(0.7, -0.6, 0.05, 2), ore(0.5, -0.66, 0.05, 3), ...barrel(-0.66, -0.66, 0, "verdigris"));
  return out;
};

/** A heap of broken stuff: a dark core and its lumps, the foot wide, the crown narrow. */
export const spoil = (x: number, y: number, r: number, h: number, bits: readonly string[], rng: Rng, core = "stoneB"): P => [cyl(core, r * 0.86, h * 0.45, x, y, 0, 9, r * 0.45), cyl(core, r * 0.46, h * 0.4, x, y, h * 0.42, 9, 0.04),
  ...range(Math.round(r * 80)).map((i, _, all) => { const t = i / all.length, a = i * 2.4, d = r * (1 - t) * (0.85 + rng() * 0.2), k = 0.075 + rng() * 0.045; return rock(bits[i % bits.length], x + Math.cos(a) * d, y + Math.sin(a) * d, t * h * 0.85 + 0.035, k, k * 0.9, k * 0.75, rng, 0.45, 0); })];
/** The spoil heaps, the sorted ore and the plank runway the barrow climbs. */
const mineHeap: Draw = (rng) => {
  const out: P = ground(rng);
  out.push(...spoil(-0.4, 0.42, 0.54, 0.8, ["roughB", "stone", "stoneB", "rough"], rng), ...spoil(0.48, 0.46, 0.42, 0.52, ["stone", "stoneB", "roughB"], rng, "roughB"), ...spoil(0.52, -0.4, 0.4, 0.42, ["copper", "copperB", "copper", "verdigris"], rng, "timberB"));
  // the runway on its trestles up the great heap
  out.push(...face("timber", [[-0.86, -0.92, 0.04], [-0.54, -0.92, 0.04], [-0.3, 0.14, 0.82], [-0.62, 0.14, 0.82]], 0.05), ...range(6).map((i) => rod([-0.84 + i * 0.037, -0.82 + i * 0.166, 0.11 + i * 0.122], [-0.53 + i * 0.037, -0.82 + i * 0.166, 0.11 + i * 0.122], 0.016, 0.016, "timberB", 4)),
    ...[-0.72, -0.42].flatMap((x) => [rod([x, -0.3, 0], [x + 0.04, -0.3, 0.46], 0.032, 0.032, "timberB", 5)]), rod([-0.72, -0.3, 0.05], [-0.38, -0.3, 0.42], 0.022, 0.022, "timberB", 4));
  out.push(box("timber", 0.24, 0.28, 0.14, -0.6, -0.36, 0.5), rod([-0.66, -0.2, 0.5], [-0.54, -0.2, 0.5], 0.075, 0.075, "iron", 9), ...[-0.1, 0.1].map((d) => rod([-0.6 + d, -0.32, 0.53], [-0.62 + d, -0.66, 0.44], 0.018, 0.018, "timberB", 4)), ...range(5).map((i) => ore(-0.66 + i * 0.03, -0.38 + (i % 2) * 0.08, 0.66, i, 0.9)),
    // the sieve for the ore and the sorted baskets
    ...[-0.14, 0.34].map((x) => rod([x, -0.56, 0], [x + 0.02, -0.5, 0.38], 0.028, 0.028, "timberB", 5)), ...face("rope", [[-0.16, -0.78, 0.14], [0.36, -0.78, 0.14], [0.36, -0.46, 0.4], [-0.16, -0.46, 0.4]], 0.03), ...[[-0.16, 0.36]].flatMap(([a, b]) => [rod([a, -0.78, 0.15], [a, -0.46, 0.41], 0.024, 0.024, "timber", 4), rod([b, -0.78, 0.15], [b, -0.46, 0.41], 0.024, 0.024, "timber", 4), rod([a, -0.78, 0.15], [b, -0.78, 0.15], 0.024, 0.024, "timber", 4)]),
    ...range(4).map((i) => ore(-0.02 + i * 0.09, -0.62 + (i % 2) * 0.07, 0.3, i, 0.8)), ...basket(0.62, -0.84, 0, 0.95), ...basket(0.86, -0.72, 0, 0.8), ...shovel(0.1, -0.16, 0), ...pick(-0.08, -0.22, 0, 0.14), ...lantern(-0.86, -0.02, 0.02));
  return out;
};

/** The way of the carts: two lines, a turning plate, the lamp and the ore bay. */
const mineRails: Draw = (rng) => [...ground(rng), ...rails(0, -0.99, 0.99),
  ...moved(turned(rails(0, -0.66, -0.16), Math.PI / 2), 0, -0.3),
  cyl("timberB", 0.25, 0.035, 0, -0.3, 0.005, 12), cyl("iron", 0.05, 0.02, 0, -0.3, 0.07, 8), ...[-0.12, 0.12].map((d) => box("iron", 0.035, 0.46, 0.035, d, -0.3, 0.04)),
  ...cart(0, 0.45),
  // the lamp on its bracket
  box("rough", 0.18, 0.18, 0.12, -0.58, 0.45, 0), rod([-0.58, 0.45, 0.1], [-0.58, 0.45, 0.98], 0.045, 0.035, "timberB", 6), rod([-0.58, 0.45, 0.94], [-0.32, 0.45, 0.94], 0.028, 0.028, "timber", 5), rod([-0.58, 0.45, 0.74], [-0.4, 0.45, 0.93], 0.018, 0.018, "timber", 4), ...lantern(-0.34, 0.45, 0.76),
  // a bay of boards for the ore
  box("timberB", 0.54, 0.06, 0.26, 0.64, 0.82, 0), box("timberB", 0.06, 0.48, 0.2, 0.92, 0.57, 0), ...[0.38, 0.9].map((x) => box("timber", 0.08, 0.08, 0.34, x, 0.82, 0)), ...range(16).map((i) => ore(0.48 + (i % 4) * 0.11, 0.42 + Math.floor(i / 4) * 0.11, 0.05 + (i === 5 || i === 10 ? 0.07 : 0) + rng() * 0.03, i, 1.2)),
  ...blocks(0.62, -0.62, 0, 3, 3), ...barrel(-0.7, -0.62, 0), ...barrel(-0.46, -0.72, 0, "verdigris"), ...sack(-0.66, -0.34, 0), ...logs(-0.66, -0.12, 0.2, 0, 2)];

/** The fire of the courtyard: a ring of benches, the copper pot on its tripod, mugs and a keg. */
const mineFire: Draw = (rng) => {
  const out: P = [...ground(rng), cyl("roughB", 0.8, 0.03, 0, 0, 0, 14), ...range(14).map((i) => { const a = i / 14 * Math.PI * 2; return box(i % 2 ? "rough" : "roughC", 0.2, 0.2, 0.02, Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.025, a); })];
  out.push(...range(10).map((i) => { const a = i / 10 * Math.PI * 2; return rock(i % 2 ? "stone" : "stoneB", Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0.07, 0.075, 0.075, 0.06, rng, 0.2, 0); }),
    flat("dark", 0.22, 0.035, 0.01, 10, 0, 0), ...[0, 1, 2].map((i) => rod([Math.cos(i * 2.1) * 0.18, Math.sin(i * 2.1) * 0.18, 0.06], [-Math.cos(i * 2.1) * 0.1, -Math.sin(i * 2.1) * 0.1, 0.13], 0.032, 0.032, "timberB", 6)),
    cyl("flame", 0.12, 0.26, 0, 0, 0.07, 6, 0.005), cyl("flameB", 0.07, 0.2, 0.04, -0.03, 0.08, 5, 0.004));
  for (const a of [0.5, 2.6, 4.7]) out.push(rod([Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0], [0, 0, 0.84], 0.022, 0.018, "iron", 5));
  out.push(rod([0, 0, 0.82], [0, 0, 0.52], 0.008, 0.008, "iron", 4), cyl("copper", 0.09, 0.14, 0, 0, 0.36, 10, 0.13), cyl("copperB", 0.14, 0.025, 0, 0, 0.5, 10), cyl("amber", 0.11, 0.012, 0, 0, 0.515, 10));
  // the benches: a plank on two stones
  for (const [x, y, w, d] of [[-0.64, 0, 0.2, 0.66], [0.64, 0, 0.2, 0.66], [0, 0.64, 0.66, 0.2]]) {
    const along = w > d ? 1 : 0;
    out.push(...[-1, 1].map((k) => box("rough", 0.15, 0.15, 0.13, x + k * 0.23 * along, y + k * 0.23 * (1 - along), 0)), box("timber", w, d, 0.055, x, y, 0.13));
  }
  out.push(cyl("timberB", 0.04, 0.09, -0.64, 0.14, 0.185, 8), cyl("timberB", 0.04, 0.09, 0.18, 0.64, 0.185, 8), box("roughC", 0.12, 0.1, 0.07, 0.64, -0.16, 0.185),
    ...barrel(-0.72, 0.7, 0, "amber", 1.15), ...basket(0.72, 0.72, 0), ...pick(0.74, -0.62, 0, 0.08), ...shovel(0.56, -0.66, 0), ...lantern(-0.62, -0.62, 0.02));
  return out;
};

/** Their outdoor blocks, redrawn: the same ids as in outposts.ts. */
export const MINE_BLOCKS: Readonly<Record<string, Draw>> = { mineTimber, mineMason, mineCopper, mineAdit, mineHeap, mineRails, mineFire };

/**
 * The dune nomads (age 4) as cut shapes: three buildings of mud brick, striped cloth and sand. The hall of the caravans
 * (walls of brick under a sagging striped tent), the sand store (rendered walls under brick vaults and domes) and the
 * stone yard (squared blocks under pitched ochre tiles). Each has a house alone, ends, rows, bends and Ts, a wing end and
 * two different annexes (cutKit.ts, the shell in outpostsCutShell.ts). Fronts to -y. Pure.
 */
import { box, cyl, rock, rod, turned, type Vec3 } from "./homesTools.ts";
import { cone, dome, dot, F, face, H, type P, pennant, pyramid, range, ribs, shellOf, type Style } from "./outpostsCutShell.ts";
import type { CutBuilding, CutJoined, CutParts } from "./cutKit.ts";

const rng = () => 0.5;
const jar = (x: number, y: number, z: number, k = 1, role = "brickB"): P => [
  { shape: "lathe", sides: 10, role, pos: [x, y, z], profile: [[0.09 * k, 0], [0.16 * k, 0.12 * k], [0.15 * k, 0.24 * k], [0.08 * k, 0.31 * k], [0.1 * k, 0.36 * k], [0, 0.34 * k]] }, cyl("indigo", 0.166 * k, 0.035 * k, x, y, z + 0.13 * k, 10),
];
const sack = (x: number, y: number, z: number, role = "hide"): P => [dot(role, x, y, z + 0.11, 0.12, 0.13), cyl("rope", 0.05, 0.05, x, y, z + 0.22, 7, 0.02)];
const bale = (x: number, y: number, z: number, role: string): P => [box(role, 0.3, 0.22, 0.2, x, y, z), box("rope", 0.03, 0.235, 0.215, x - 0.07, y, z), box("rope", 0.03, 0.235, 0.215, x + 0.07, y, z)];
/** An arched opening in the wall at y = F: its surround, what fills it. */
function arch(x: number, z: number, w: number, h: number, ring: string, fill: string, y = F): P {
  const r = w / 2, spring = z + h - r, at = (i: number, k: number): [number, number] => [x - Math.cos(i / 8 * Math.PI) * r * k, spring + Math.sin(i / 8 * Math.PI) * r * k];
  const inside: Vec3[] = [[x - r, y - 0.02, z], [x + r, y - 0.02, z], ...range(9).map((i): Vec3 => [at(8 - i, 1)[0], y - 0.02, at(8 - i, 1)[1]])];
  return [...face(fill, inside, 0.02), ...range(8).map((i) => rod([at(i, 1.1)[0], y - 0.035, at(i, 1.1)[1]], [at(i + 1, 1.1)[0], y - 0.035, at(i + 1, 1.1)[1]], 0.035, 0.035, i % 2 ? ring : "clothB", 5)), ...[-1, 1].map((k) => box(ring, 0.07, 0.06, spring - z, x + k * r * 1.1, y - 0.02, z))];
}
const lantern = (x: number, y: number, z: number): P => [rod([x, y + 0.1, z + 0.18], [x, y, z + 0.14], 0.012, 0.012, "hide", 4), box("flameB", 0.07, 0.07, 0.1, x, y, z), cyl("copper", 0.06, 0.05, x, y, z + 0.1, 8, 0.01)];
const door = (x: number, w: number, h: number, ring: string): P => [...arch(x, 0, w, h, ring, "hide"), box("dark", 0.018, 0.012, h - w / 2, x, F - 0.038, 0), ...[0.14, 0.34].flatMap((z) => [-1, 1].map((k) => box("copper", w * 0.34, 0.012, 0.025, x + k * w * 0.24, F - 0.038, z))),
  box("block", w + 0.24, 0.22, 0.045, x, F - 0.1, 0), ...lantern(x + w / 2 + 0.16, F - 0.09, h - 0.26)];
/** A cloth hood on two poles. */
const hood = (x: number, z: number, w: number, a: string, b: string): P => [...range(6).flatMap((i) => {
  const u = x - w / 2 + i * w / 6, v = u + w / 6;
  return [...face(i % 2 ? a : b, [[u, F, z + 0.16], [v, F, z + 0.16], [v, F - 0.3, z], [u, F - 0.3, z]], 0.025), ...face(i % 2 ? a : b, [[u, F - 0.3, z], [v, F - 0.3, z], [(u + v) / 2, F - 0.31, z - 0.08]], 0.015)];
}), ...[-1, 1].map((k) => rod([x + k * w / 2, F, z - 0.12], [x + k * w / 2, F - 0.3, z], 0.016, 0.016, "hide", 4))];
/** The ends of the roof beams out of the wall. */
const vigas = (mid: number, len: number, z: number): P => range(Math.max(1, Math.round(len / 0.26))).flatMap((i, _, all) => {
  const x = mid - len / 2 + (i + 0.5) * len / all.length;
  return [rod([x, F + 0.02, z], [x, F - 0.13, z], 0.038, 0.035, "hide", 7), rod([x, F - 0.13, z], [x, F - 0.14, z], 0.026, 0.026, "block", 7)];
});
/** Courses of blocks on a wall face. */
const courses = (roles: readonly string[], mid: number, len: number, z0: number, z1: number, high: number, wide: number): P => range(Math.floor((z1 - z0) / high)).flatMap((k) => {
  const n = Math.max(1, Math.round(len / wide)), w = len / n;
  return range(n).map((i) => box(roles[(i * 2 + k) % roles.length], w - 0.025, 0.016, high - 0.02, mid - len / 2 + (i + 0.5) * w + (k % 2 && i < n - 1 ? w * 0.18 : 0), F - 0.004, z0 + k * high));
});

// ---------- the three shells ----------

const CARA: Style = {
  h: 0.94, wall: "brick", seam: "brickB", base: "brickB", post: "brickC", roof: ["cloth", "clothB", "clothC", "clothB"], stripes: true, ridge: "indigo", rise: 0.82, profile: "sag",
  skin: (mid, len, h) => [...courses(["brickB", "brick", "brickC", "brick"], mid, len, 0.18, h - 0.14, 0.13, 0.27), ...vigas(mid, len, h - 0.1)],
  corner: (x, y, h) => [cyl("brickB", 0.22, h + 0.14, x, y, 0, 10, 0.16), cyl("brickC", 0.2, 0.07, x, y, h + 0.14, 10), dome("brickC", x, y, h + 0.21, 0.15, 0.15, 10), rod([x, y, h + 0.33], [x, y, h + 0.55], 0.014, 0.01, "hide", 4), dot("clothC", x, y, h + 0.55, 0.035)],
  eye: (h) => [...face("indigo", [[-0.45, -H - 0.07, h + 0.04], [0.45, -H - 0.07, h + 0.04], [0, -H - 0.07, h + 0.4]], 0.015), ...face("clothC", [[-0.2, -H - 0.085, h + 0.07], [0.2, -H - 0.085, h + 0.07], [0, -H - 0.085, h + 0.22]], 0.012), ...[-0.3, 0, 0.3].map((x) => rod([x, -H - 0.09, h + 0.02], [x, -H - 0.09, h - 0.1], 0.008, 0.026, x ? "cloth" : "indigo", 5))],
  dress: (look, mid, len, h) => {
    if (look === "door") return [...door(mid, 0.46, 0.68, "brickC"), ...hood(mid, h - 0.18, 0.74, "indigo", "clothB")];
    if (look === "win") return [...arch(mid, 0.34, Math.min(0.28, len - 0.3), 0.4, "brickC", "flameB"), box("hide", 0.018, 0.012, 0.36, mid, F - 0.042, 0.35), box("block", 0.42, 0.1, 0.035, mid, F - 0.05, 0.31), ...jar(mid + 0.02, F - 0.07, 0.345, 0.4, "clothC")];
    // carpets hung out on a pole
    if (look === "tech") return [rod([mid - 0.42, F - 0.16, 0.74], [mid + 0.42, F - 0.16, 0.74], 0.018, 0.018, "hide", 5), ...[-1, 1].flatMap((k) => [rod([mid + k * 0.42, F - 0.16, 0], [mid + k * 0.42, F - 0.16, 0.76], 0.022, 0.022, "hide", 5)]),
      ...[[-0.2, "cloth", "clothC"], [0.19, "indigo", "clothB"]].flatMap(([x, a, b]) => [box(a as string, 0.33, 0.03, 0.56, mid + (x as number), F - 0.165, 0.19), box(b as string, 0.23, 0.012, 0.4, mid + (x as number), F - 0.185, 0.27), box(a as string, 0.1, 0.008, 0.2, mid + (x as number), F - 0.194, 0.37)])];
    return [...bale(mid - 0.2, F - 0.14, 0, "hide"), ...bale(mid + 0.13, F - 0.14, 0, "clothC"), ...bale(mid - 0.04, F - 0.14, 0.2, "cloth"), ...jar(mid + 0.37, F - 0.13, 0, 0.85)];
  },
};

const SAND: Style = {
  h: 0.9, wall: "block", seam: "blockB", base: "brickB", post: "brickC", roof: ["brickC", "brick", "brickC", "brickB"], ridge: "block", rise: 0.8, profile: "vault",
  skin: (mid, len, h) => [box("indigo", len, 0.012, 0.035, mid, F - 0.004, h - 0.15), ...range(Math.max(1, Math.round(len / 0.19))).map((i, _, all) => box(i % 2 ? "clothB" : "clothC", 0.07, 0.01, 0.045, mid - len / 2 + (i + 0.5) * len / all.length, F - 0.006, h - 0.1))],
  corner: (x, y, h) => [box("brickB", 0.36, 0.36, 0.2, x, y, 0), box("block", 0.28, 0.28, h + 0.08, x, y, 0), box("brickC", 0.34, 0.34, 0.07, x, y, h + 0.08), dome("sandC", x, y, h + 0.15, 0.16, 0.18, 10), dot("indigo", x, y, h + 0.36, 0.04)],
  eye: (h) => [...arch(0, h + 0.07, 0.3, 0.3, "brickC", "indigo", -H - 0.04), ...[-0.4, 0.4].map((x) => rod([x, -H - 0.04, h + 0.12], [x, -H - 0.08, h + 0.12], 0.07, 0.07, "indigo", 10))],
  dress: (look, mid, len, h) => {
    if (look === "door") return [...door(mid, 0.5, 0.72, "brickC"), box("brickC", 0.7, 0.05, 0.055, mid, F - 0.02, h - 0.16)];
    if (look === "win") return [...[-0.17, 0.17].flatMap((x) => arch(mid + x * Math.min(1, len), 0.32, 0.18, 0.38, "brickC", "indigo")), box("brickC", 0.56, 0.08, 0.035, mid, F - 0.04, 0.28)];
    // the sieve and the heap of sifted sand
    if (look === "tech") return [...[-0.18, 0.18].map((x) => rod([mid + x, F - 0.32, 0], [mid + x, F - 0.02, 0.62], 0.025, 0.025, "hide", 5)), ...range(5).map((i) => rod([mid - 0.18, F - 0.29 + i * 0.055, 0.06 + i * 0.115], [mid + 0.18, F - 0.29 + i * 0.055, 0.06 + i * 0.115], 0.012, 0.012, "rope", 4)), cyl("sandC", 0.2, 0.25, mid + 0.34, F - 0.2, 0, 11, 0.01), cyl("sandB", 0.14, 0.16, mid - 0.34, F - 0.18, 0, 11, 0.01)];
    return [...sack(mid - 0.3, F - 0.13, 0), ...sack(mid - 0.05, F - 0.13, 0, "clothB"), ...sack(mid - 0.17, F - 0.12, 0.2), ...jar(mid + 0.25, F - 0.16, 0, 1.15), ...arch(mid + 0.06, 0.46, 0.18, 0.26, "brickC", "dark")];
  },
};

const STONE: Style = {
  h: 1.02, wall: "blockB", seam: "stoneB", base: "stone", post: "block", roof: ["clothC", "brickB", "brickC", "brickB"], ridge: "cloth", rise: 0.62, profile: "pitch",
  skin: (mid, len, h) => courses(["block", "blockB", "block", "sandB"], mid, len, 0.18, h - 0.05, 0.16, 0.33),
  corner: (x, y, h) => [box("stoneB", 0.38, 0.38, 0.2, x, y, 0), ...range(6).map((i) => box(i % 2 ? "block" : "sandC", i % 2 ? 0.27 : 0.34, i % 2 ? 0.34 : 0.27, (h - 0.12) / 6, x, y, 0.18 + i * (h - 0.12) / 6)), box("stone", 0.34, 0.34, 0.07, x, y, h + 0.06), ...pyramid(["brickC"], x, y, h + 0.13, 0.15, 0.17, "cloth")],
  eye: (h) => [rod([0, -H - 0.04, h + 0.22], [0, -H - 0.1, h + 0.22], 0.17, 0.17, "block", 10), rod([0, -H - 0.1, h + 0.22], [0, -H - 0.11, h + 0.22], 0.11, 0.11, "indigo", 6), ...range(6).map((i) => box(i % 2 ? "block" : "sandC", 0.16, 0.05, 0.09, -0.45 + i * 0.18, -H - 0.07, h - 0.06))],
  dress: (look, mid, len, h) => {
    if (look === "door") return [...door(mid, 0.48, 0.7, "stone"), box("stone", 0.72, 0.08, 0.1, mid, F - 0.02, 0.74), box("indigo", 0.18, 0.02, 0.07, mid, F - 0.07, 0.755)];
    if (look === "win") return [box("stone", Math.min(0.48, len - 0.2), 0.05, 0.4, mid, F - 0.01, 0.34), box("indigo", Math.min(0.38, len - 0.3), 0.03, 0.3, mid, F - 0.032, 0.39), box("flameB", Math.min(0.3, len - 0.38), 0.02, 0.22, mid, F - 0.046, 0.43), ...[-0.07, 0.07].map((x) => box("indigo", 0.022, 0.012, 0.22, mid + x, F - 0.06, 0.43)), box("stone", 0.58, 0.11, 0.05, mid, F - 0.04, 0.29), box("stone", 0.56, 0.08, 0.06, mid, F - 0.03, 0.74), ...hood(mid, h - 0.14, 0.6, "cloth", "clothB")];
    // the bench of the cutter: a block half worked, his mallet and chisel
    if (look === "tech") return [...[-0.2, 0.2].map((x) => box("hide", 0.09, 0.22, 0.22, mid + x, F - 0.16, 0)), box("hide", 0.6, 0.28, 0.05, mid, F - 0.16, 0.22), box("sandC", 0.24, 0.2, 0.17, mid - 0.1, F - 0.17, 0.27), rod([mid + 0.14, F - 0.18, 0.31], [mid + 0.3, F - 0.14, 0.31], 0.012, 0.012, "iron", 4), box("hide", 0.1, 0.08, 0.08, mid + 0.14, F - 0.22, 0.27), rod([mid - 0.3, F - 0.02, 0.72], [mid + 0.3, F - 0.02, 0.72], 0.014, 0.014, "hide", 4), ...[-0.2, 0, 0.2].map((x) => box("iron", 0.025, 0.02, 0.18, mid + x, F - 0.035, 0.54))];
    return range(9).map((i) => {
      const row = i < 4 ? 0 : i < 7 ? 1 : 2, n = i - [0, 4, 7][row];
      return box(i % 3 ? "block" : "sandC", 0.19, 0.2, 0.135, mid - 0.31 + n * 0.205 + row * 0.1, F - 0.13, row * 0.14);
    });
  },
};

const cara = shellOf(CARA), sand = shellOf(SAND), stone = shellOf(STONE);

// ---------- what the roofs bear ----------

/** A pole through the ridge of the tent, its pennant. */
const mastAt = (y: number, z: number, cloth = "indigo"): P => [...pennant(0, y, z - 0.05, 0.55, "hide", cloth), cyl("copper", 0.07, 0.07, 0, y, z + 0.03, 8, 0.02)];
/** A round opening raised on the slope of a tent, under a small cone. */
const flap = (x: number, y: number, z: number): P => [cyl("brickC", 0.19, 0.3, x, y, z - 0.12, 10), ...cone(["indigo", "clothB"], x, y, z + 0.18, 0.26, 0.26, 10, "hide")];
/** A small dome on a drum of windows. */
function cupola(x: number, y: number, z: number, r: number, drum: string, cap: string, rib = "block"): P {
  const h = r * 0.62;
  return [cyl(drum, r * 1.04, h, x, y, z, 12), ...range(6).map((i) => box("indigo", 0.09, 0.03, h * 0.5, x + Math.cos(i * 1.047 + 0.5) * r * 1.02, y + Math.sin(i * 1.047 + 0.5) * r * 1.02, z + h * 0.35, i * 1.047 + 0.5 + Math.PI / 2)),
    cyl(rib, r * 1.14, 0.06, x, y, z + h, 12), dome(cap, x, y, z + h + 0.05, r * 1.06, r * 0.95, 12), ...ribs(rib, x, y, z + h + 0.05, r * 1.06, r * 0.95, 8), cyl("copper", r * 0.12, r * 0.22, x, y, z + h + r * 0.95, 8, r * 0.02), dot("flameB", x, y, z + h + r * 1.25, r * 0.09)];
}

const caraParts: CutParts = cara.parts({
  rows: [["win", "tech"], ["door", "plain"], ["plain", "win"]],
  row: (at) => at === 0 ? mastAt(0, cara.top + 0.05) : at === 1 ? [...flap(0.8, 0, cara.zr(0.8)), ...flap(-0.8, 0, cara.zr(0.8))] : mastAt(0, cara.top + 0.05, "cloth"),
  lone: () => [...mastAt(0.35, cara.top), ...mastAt(-0.45, cara.top, "cloth")],
  end: () => mastAt(-1.1, cara.top),
  knot: () => flap(0, 0, cara.top + 0.02),
});
const sandParts: CutParts = sand.parts({
  rows: [["win", "tech"], ["door", "plain"], ["plain", "win"]],
  row: (at) => at === 1 ? cupola(0, 0, sand.top - 0.2, 0.34, "block", "sandC", "brickC") : [-0.22, 0.22].flatMap((y) => [cyl("brickC", 0.14, 0.2, 0, y, sand.top - 0.06, 10), dome(at ? "indigo" : "sandC", 0, y, sand.top + 0.14, 0.17, 0.15, 10)]),
  lone: () => cupola(0, 0.05, sand.top - 0.22, 0.4, "block", "sandC", "brickC"),
  end: () => cupola(0, -0.1, sand.top - 0.2, 0.36, "block", "sandC", "brickC"),
  knot: () => cupola(0, 0, sand.top - 0.22, 0.4, "block", "sandC", "brickC"),
});
/** A dormer of blocks on the slope facing side `k`. */
function dormer(k: number, y: number, z: number): P {
  const t = z + 0.28;
  return [box("block", 0.38, 0.38, 0.32, k * 0.71, y, z - 0.04), box("indigo", 0.03, 0.2, 0.18, k * 0.905, y, z + 0.05), box("flameB", 0.03, 0.13, 0.11, k * 0.918, y, z + 0.08),
    ...[-1, 1].flatMap((j) => face("cloth", [[k * 0.52, y + j * 0.27, t - 0.02], [k * 0.98, y + j * 0.27, t - 0.02], [k * 0.98, y, t + 0.18], [k * 0.52, y, t + 0.18]], 0.04)), ...face("block", [[k * 0.9, y - 0.19, t], [k * 0.9, y + 0.19, t], [k * 0.9, y, t + 0.14]]), rod([k * 0.52, y, t + 0.19], [k * 1.0, y, t + 0.19], 0.03, 0.03, "block", 5)];
}
const flue = (x: number, y: number, z: number): P => [box("block", 0.26, 0.26, 0.5, x, y, z), box("stone", 0.34, 0.34, 0.06, x, y, z + 0.5), ...pyramid(["brickB"], x, y, z + 0.56, 0.16, 0.16, "cloth")];
const stoneParts: CutParts = stone.parts({
  rows: [["win", "tech"], ["door", "plain"], ["plain", "win"]],
  row: (at) => at === 0 ? [...dormer(-1, 0, stone.zr(0.72)), ...dormer(1, 0, stone.zr(0.72))] : at === 1 ? flue(0.72, 0, stone.zr(0.72) - 0.1) : [box("block", 0.3, 0.3, 0.2, 0, 0, stone.top - 0.06), ...pyramid(["brickC", "clothC"], 0, 0, stone.top + 0.14, 0.24, 0.28, "cloth")],
  lone: () => [...flue(0.72, 0.3, stone.zr(0.72) - 0.1), ...dormer(-1, 0, stone.zr(0.72))],
  end: () => [...flue(0.72, 0, stone.zr(0.72) - 0.1), dot("block", 0, -1.3, stone.top + 0.2, 0.09)],
  knot: () => [box("block", 0.56, 0.56, 0.3, 0, 0, stone.top - 0.12), ...[0, 1, 2, 3].flatMap((s) => turned([box("indigo", 0.26, 0.02, 0.12, 0, -0.29, stone.top)], s * Math.PI / 2)), ...pyramid(["brickC", "clothC"], 0, 0, stone.top + 0.18, 0.4, 0.4, "cloth")],
});

// ---------- the hall of the caravans: the great tent, the watch tower, the market dome ----------

/** The end of a wing: the great tent of the chiefs, two tiers of striped cloth high on a drum of brick. */
function greatTent(): P {
  const z = cara.top - 0.35, up = 0.55, out: P = [...cara.wing()];
  const lit = (r: number, v: number, n: number): P => range(n).map((i) => { const a = Math.PI + i * Math.PI / (n - 1); return box("flameB", 0.11, 0.04, 0.2, Math.cos(a) * r, Math.sin(a) * r, v, a + Math.PI / 2); });
  const fringe = (r: number, v: number): P => range(12).map((i) => { const a = i * Math.PI / 6 + 0.26; return rod([Math.cos(a) * r, Math.sin(a) * r, v], [Math.cos(a) * r, Math.sin(a) * r, v - 0.13], 0.008, 0.032, i % 2 ? "clothC" : "indigo", 5); });
  out.push(cyl("brick", 0.45, up, 0, 0, z, 12), cyl("indigo", 0.465, 0.07, 0, 0, z + up - 0.1, 12), ...lit(0.445, z + 0.12, 5));
  const z1 = z + up;
  out.push(cyl("brick", 0.43, 1.0, 0, 0, z1, 12), cyl("indigo", 0.45, 0.08, 0, 0, z1 + 0.82, 12), ...lit(0.425, z1 + 0.4, 5),
    ...cone(["cloth", "clothB"], 0, 0, z1 + 1.0, 0.45, 0.5, 12, "indigo"), ...fringe(0.43, z1 + 1.0), cyl("brickC", 0.27, 0.55, 0, 0, z1 + 1.25, 10), ...lit(0.265, z1 + 1.5, 3),
    ...cone(["indigo", "clothB"], 0, 0, z1 + 1.8, 0.4, 0.62, 10, "clothC"), ...fringe(0.38, z1 + 1.8), ...pennant(0, 0, z1 + 2.42, 0.5, "hide", "cloth"));
  for (const x of [-0.95, 0.95]) out.push(...jar(x, -1.38, 0, 1.2), ...pennant(x * 1.15, -1.34, 0, 1.35, "hide", x < 0 ? "cloth" : "clothC"));
  return out;
}
/** The bend: the tall watch tower of brick on the outer corner, its beams, its open lookout under an onion dome. */
function watch(): P {
  const c = -1, h = 2.7, out: P = [...cara.bend()];
  out.push(box("brickB", 0.94, 0.94, 0.24, c, c, 0), box("brick", 0.86, 0.86, 1.6, c, c, 0), box("brick", 0.74, 0.74, h - 1.6, c, c, 1.6), box("brickC", 0.9, 0.9, 0.07, c, c, 1.58));
  for (const [z, f] of [[1.5, 0.42], [2.1, 0.36], [h - 0.14, 0.36]]) out.push(...[-0.22, 0, 0.22].flatMap((u) => [rod([c + u, c - f, z], [c + u, c - 0.49, z], 0.036, 0.033, "hide", 6), rod([c - f, c + u, z], [c - 0.49, c + u, z], 0.036, 0.033, "hide", 6)]));
  out.push(...[1.75, 2.28].flatMap((z) => arch(c, z, 0.17, 0.27, "brickC", "flameB", c - 0.375)), box("brickC", 0.92, 0.92, 0.09, c, c, h), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => box("brickB", 0.14, 0.14, 0.5, c + i * 0.34, c + j * 0.34, h + 0.09)), cyl("dark", 0.2, 0.5, c, c, h + 0.09, 8), box("brickC", 0.92, 0.92, 0.1, c, c, h + 0.59),
    cyl("brickB", 0.36, 0.12, c, c, h + 0.69, 12), { shape: "lathe", sides: 12, role: "indigo", pos: [c, c, h + 0.81], profile: [[0.34, 0], [0.45, 0.17], [0.42, 0.36], [0.25, 0.53], [0.08, 0.66], [0, 0.78]] }, ...pennant(c, c, h + 1.55, 0.4, "hide", "cloth"));
  return out;
}
/** The T: the market under its tall dome, over the meeting of the ways. */
function market(): P {
  const z = cara.top - 0.38, h = 1.25, out: P = [...cara.fork()];
  out.push(cyl("brick", 0.4, h, 0, 0, z, 8), cyl("brickC", 0.47, 0.09, 0, 0, z + h, 8), cyl("indigo", 0.415, 0.08, 0, 0, z + h - 0.22, 8), ...range(8).map((i) => { const a = i * Math.PI / 4 + Math.PI / 8; return box("flameB", 0.14, 0.04, 0.36, Math.cos(a) * 0.37, Math.sin(a) * 0.37, z + 0.5, a + Math.PI / 2); }),
    ...range(8).flatMap((i) => { const a = i * Math.PI / 4, x = Math.cos(a) * 0.4, y = Math.sin(a) * 0.4; return [cyl("brickB", 0.06, h + 0.16, x, y, z, 8, 0.05), dome("indigo", x, y, z + h + 0.16, 0.065, 0.13, 8)]; }),
    { shape: "lathe", sides: 16, role: "sandC", pos: [0, 0, z + h + 0.08], profile: [[0.36, 0], [0.46, 0.18], [0.45, 0.38], [0.33, 0.58], [0.15, 0.72], [0, 0.82]] }, ...ribs("indigo", 0, 0, z + h + 0.3, 0.45, 0.55, 8, 0.02), cyl("brickC", 0.13, 0.22, 0, 0, z + h + 0.84, 8), dome("indigo", 0, 0, z + h + 1.06, 0.17, 0.2, 10), ...pennant(0, 0, z + h + 1.22, 0.45, "hide", "cloth"));
  return out;
}

// ---------- the sand store: the great dome, the wind tower, the three domes ----------

/** The end of a wing: the great sand dome raised high on its drum, its porch in a tall arch. */
function greatDome(): P {
  const z = sand.top - 0.3, out: P = [...sand.wing()];
  out.push(box("brickB", 0.94, 0.94, 0.34, 0, 0, z - 0.18), box("block", 0.82, 0.82, 1.05, 0, 0, z + 0.16), box("brickC", 0.93, 0.93, 0.07, 0, 0, z + 0.68), box("brickC", 0.93, 0.93, 0.07, 0, 0, z + 1.18), ...[0, 1, 2, 3].flatMap((s) => turned([box("indigo", 0.14, 0.03, 0.3, -0.18, -0.42, z + 0.8), box("indigo", 0.14, 0.03, 0.3, 0.18, -0.42, z + 0.8)], s * Math.PI / 2)),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([i, j]) => [cyl("block", 0.08, 0.32, i * 0.38, j * 0.38, z + 1.25, 8), dome("indigo", i * 0.38, j * 0.38, z + 1.57, 0.085, 0.13, 8)]),
    cyl("block", 0.36, 0.3, 0, 0, z + 1.25, 12), ...cupola(0, 0, z + 1.55, 0.41, "block", "sandC", "brickC"));
  out.push(box("block", 0.94, 0.34, 1.34, 0, -1.3, 0), box("brickC", 1.0, 0.4, 0.09, 0, -1.3, 1.34), ...[-0.36, 0.36].flatMap((x) => [dome("sandC", x, -1.3, 1.43, 0.12, 0.17, 10)]), ...arch(0, 0, 0.6, 1.12, "indigo", "brickB", -1.45), ...arch(0, 0, 0.4, 0.78, "brickC", "hide", -1.48), ...jar(-0.8, -1.36, 0, 1.2), ...jar(0.82, -1.36, 0, 1.1), ...sack(0.62, -1.38, 0, "clothB"));
  return out;
}
/** The bend: the wind catcher on the outer corner, its tall slots to the four winds. */
function windTower(): P {
  const c = -1, h = 2.95, out: P = [...sand.bend()];
  out.push(box("brickB", 0.94, 0.94, 0.24, c, c, 0), box("block", 0.8, 0.8, h, c, c, 0), ...[1.4, 1.85].map((z) => box("brickC", 0.9, 0.9, 0.07, c, c, z)));
  out.push(...[-0.22, 0, 0.22].flatMap((u) => [box("dark", 0.12, 0.025, 0.72, c + u, c - 0.405, 2.04), box("dark", 0.025, 0.12, 0.72, c - 0.405, c + u, 2.04)]), ...[-0.33, -0.11, 0.11, 0.33].flatMap((u) => [box("brickB", 0.065, 0.065, 0.82, c + u, c - 0.42, 2.0), box("brickB", 0.065, 0.065, 0.82, c - 0.42, c + u, 2.0)]),
    box("brickC", 0.93, 0.93, 0.1, c, c, 2.84), box("block", 0.72, 0.72, 0.14, c, c, h - 0.02), dome("sandC", c, c, h + 0.1, 0.42, 0.46, 12), ...ribs("indigo", c, c, h + 0.1, 0.42, 0.46, 8), ...[-0.22, 0, 0.22].map((u) => rod([c + u, c - 0.4, 1.7], [c + u, c - 0.49, 1.7], 0.03, 0.03, "hide", 6)), ...pennant(c, c, h + 0.5, 0.45, "hide", "clothC"));
  return out;
}
/** The T: a tall dome over the meeting of the ways, three lower ones on the corners about it. */
function threeDomes(): P {
  const z = sand.top - 0.36, out: P = [...sand.fork()];
  out.push(cyl("block", 0.38, 0.8, 0, 0, z, 12), cyl("indigo", 0.4, 0.07, 0, 0, z + 0.6, 12), ...cupola(0, 0, z + 0.8, 0.4, "block", "sandC", "brickC"));
  for (const [x, y, r, v, cap, rib] of [[-1, -1, 0.38, 0.55, "indigo", "clothB"], [1, -1, 0.3, 0.3, "clothC", "brickC"], [-1, 1, 0.3, 0.3, "sandB", "brickC"]] as const) out.push(box("block", r * 2.1, r * 2.1, v, x, y, z - 0.25), box("brickC", r * 2.2, r * 2.2, 0.07, x, y, z - 0.25 + v), ...cupola(x, y, z - 0.19 + v, r, "block", cap, rib));
  return out;
}

// ---------- the stone yard: the crane lodge, the obelisk, the master's pavilion ----------

/** The end of a wing: the tall lodge of the crane, the derrick on its terrace, the blocks before the door. */
function crane(): P {
  const z = STONE.h, h = 1.75, t = z + h, out: P = [...stone.wing()];
  out.push(box("block", 0.84, 0.84, h, 0, 0, z - 0.05), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => box("sandC", 0.12, 0.12, h, i * 0.4, j * 0.4, z - 0.05)), box("stone", 0.93, 0.93, 0.07, 0, 0, z + 0.62), box("stone", 0.93, 0.93, 0.07, 0, 0, z + 1.32), box("stone", 0.94, 0.94, 0.1, 0, 0, t - 0.08),
    ...[0, 1, 2, 3].flatMap((s) => turned([box("indigo", 0.3, 0.03, 0.38, 0, -0.425, z + 0.8), box("flameB", 0.2, 0.02, 0.28, 0, -0.44, z + 0.85), box("indigo", 0.022, 0.012, 0.28, 0, -0.455, z + 0.85)], s * Math.PI / 2)),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([i, j]) => pyramid(["brickC"], i * 0.36, j * 0.36, t + 0.02, 0.09, 0.2, "cloth")));
  // the derrick, its jib, the block on the hook
  out.push(...[-0.26, 0.26].map((x) => rod([x, 0.3, t], [0, 0.12, t + 1.25], 0.045, 0.035, "hide", 6)), rod([0, 0.12, t + 0.15], [0, 0.12, t + 1.28], 0.055, 0.05, "hide", 7), rod([0, 0.3, t + 0.5], [0, -0.44, t + 1.45], 0.05, 0.04, "hide", 6), rod([0, 0.12, t + 1.28], [0, -0.42, t + 1.43], 0.01, 0.01, "rope", 4),
    rod([-0.06, -0.4, t + 1.42], [0.06, -0.4, t + 1.42], 0.08, 0.08, "brickB", 10), rod([0, -0.43, t + 1.4], [0, -0.43, t + 0.62], 0.01, 0.01, "rope", 4), box("sandC", 0.3, 0.1, 0.24, 0, -0.43, t + 0.38), box("rope", 0.035, 0.11, 0.25, 0, -0.43, t + 0.38), rod([0.14, 0.12, t + 0.3], [0.3, 0.12, t + 0.3], 0.24, 0.24, "brickB", 12), rod([0.3, 0.12, t + 0.3], [0.31, 0.12, t + 0.3], 0.14, 0.14, "hide", 12), ...pennant(0, 0.12, t + 1.28, 0.4, "hide", "indigo"));
  out.push(box("block", 0.3, 0.26, 0.18, 0.62, -1.34, 0), box("sandC", 0.24, 0.22, 0.16, 0.64, -1.34, 0.18), box("block", 0.26, 0.24, 0.17, 0.95, -1.34, 0, 0.3), box("sandC", 0.34, 0.24, 0.24, -0.8, -1.34, 0));
  return out;
}
/** The bend: the tower of the carvers on the outer corner, stepped, and the tall obelisk on it. */
function obelisk(): P {
  const c = -1, out: P = [...stone.bend()];
  for (const [w, z0, z1] of [[0.94, 0, 0.3], [0.88, 0.3, 1.6], [0.74, 1.6, 2.4]]) out.push(box("block", w, w, z1 - z0, c, c, z0), box("sandC", w + 0.07, w + 0.07, 0.08, c, c, z1 - 0.04), ...courses(["blockB", "block", "sandB"], 0, w - 0.1, z0 + 0.04, z1 - 0.06, 0.16, 0.3).map((p) => ({ ...p, pos: [p.pos![0] + c, c - w / 2 - 0.004, p.pos![2]] as Vec3 })));
  out.push(...arch(c, 0.95, 0.24, 0.42, "stone", "flameB", c - 0.445), ...arch(c, 1.85, 0.18, 0.32, "stone", "indigo", c - 0.375), box("stone", 0.5, 0.5, 0.18, c, c, 2.44), cyl("sandC", 0.27, 1.35, c, c, 2.62, 4, 0.17), ...[2.85, 3.15, 3.45].map((z) => box("indigo", 0.11, 0.012, 0.08, c, c - 0.19 + (z - 2.62) * 0.052, z)), cyl("copper", 0.17, 0.28, c, c, 3.97, 4, 0.005), dot("flameB", c, c, 4.27, 0.045));
  for (const [x, y] of [[c - 0.32, c - 0.32], [c + 0.32, c - 0.32], [c - 0.32, c + 0.32]]) out.push(...pyramid(["brickC"], x, y, 2.44, 0.11, 0.3, "cloth"));
  return out;
}
/** The T: the pavilion of the master mason, two floors of columns under a tiled dome of blue. */
function pavilion(): P {
  const z = stone.top - 0.32, out: P = [...stone.fork()];
  const ring = (r: number, v: number, h: number, k: number): P => range(8).flatMap((i) => { const a = i * Math.PI / 4 + Math.PI / 8; return [cyl("sandC", k, h, Math.cos(a) * r, Math.sin(a) * r, v, 8), box("stone", k * 2.4, k * 2.4, 0.06, Math.cos(a) * r, Math.sin(a) * r, v + h - 0.06, a)]; });
  out.push(box("stone", 0.94, 0.94, 0.14, 0, 0, z), box("block", 0.86, 0.86, 0.24, 0, 0, z + 0.14), cyl("indigo", 0.25, 0.8, 0, 0, z + 0.38, 8), ...ring(0.4, z + 0.38, 0.8, 0.055),
    cyl("block", 0.47, 0.12, 0, 0, z + 1.18, 8), cyl("cloth", 0.47, 0.05, 0, 0, z + 1.3, 8), cyl("flameB", 0.19, 0.45, 0, 0, z + 1.35, 8), ...ring(0.3, z + 1.35, 0.45, 0.04),
    cyl("block", 0.4, 0.09, 0, 0, z + 1.8, 8), dome("indigo", 0, 0, z + 1.89, 0.42, 0.56, 16), ...ribs("sandC", 0, 0, z + 1.89, 0.42, 0.56, 8, 0.022), cyl("block", 0.1, 0.18, 0, 0, z + 2.43, 8), cyl("copper", 0.07, 0.32, 0, 0, z + 2.6, 8, 0.008), dot("flameB", 0, 0, z + 2.95, 0.05));
  return out;
}

export const DUNE_CUT: { ruins: Record<string, CutBuilding>; names: Record<string, string>; own: Record<string, CutParts>; joined: CutJoined } = {
  ruins: {
    dunehall: { kind: "ncara", head: "ntent", bend: "nwatch", fork: "nmarket", name: "La halle des caravanes", looks: ["au mât", "aux évents", "au fanion"] },
    dunestore: { kind: "nsand", head: "nbig", bend: "nwind", fork: "ndomes", name: "Le magasin au sable", looks: ["aux coupoles", "à la lanterne", "aux dômes bleus"] },
    dunestone: { kind: "nstone", head: "ncrane", bend: "nobelisk", fork: "nlodge", name: "La taille des pierres", looks: ["aux lucarnes", "à la souche", "au lanternon"] },
  },
  names: {
    ncara: "Halle des caravanes", ntent: "Grande tente des chefs", nwatch: "Tour de guet", nmarket: "Marché sous coupole",
    nsand: "Magasin au sable", nbig: "Grand dôme au porche", nwind: "Tour à vent", ndomes: "Les quatre coupoles",
    nstone: "Atelier de taille", ncrane: "Loge à la grue", nobelisk: "Tour à l’obélisque", nlodge: "Pavillon du maître",
  },
  own: { ncara: caraParts, nsand: sandParts, nstone: stoneParts },
  joined: {
    ntent: { Head: greatTent }, nwatch: { Turn: watch }, nmarket: { Fork: market },
    nbig: { Head: greatDome }, nwind: { Turn: windTower }, ndomes: { Fork: threeDomes },
    ncrane: { Head: crane }, nobelisk: { Turn: obelisk }, nlodge: { Fork: pavilion },
  },
};

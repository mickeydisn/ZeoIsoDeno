/**
 * What the outposts of the other peoples (building/grow/outposts/) have besides their cut buildings (outpostsCut.ts) and
 * their ornaments (outpostsDecor.ts): the palette roles, the blocks of two tiles by two (front to -y, x and y from -1 to
 * 1) and the `OutpostStyle` of each: turret, ground, fence and gate. Reed people (marsh): reed on stilts, grey wood, red
 * clay, teal cloth. Forest folk: dark logs, pale cut wood, amber resin. High miners (mountain): rough stone and timber,
 * slate, copper ore. Coast salters: bleached planks, sea blue roofs, white salt. Dune nomads (desert): mud brick, striped
 * cloth, sand. Pure.
 */
import { subRng } from "../../../asset/voxelEnv/params.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { cone, dot, pennant, pyramid } from "./outpostsCutShell.ts";
import { beam, box, cyl, flat, moved, type Primitive, rock, rod, type Rng, sheet, turned, type Vec3 } from "./homesTools.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import type { OutpostPeople } from "../../building/grow/outposts/outpostConfig.ts";
import { LATE_BLOCKS, LATE_PALETTE, LATE_STYLES } from "./outpostsLate.ts";
import { MINE_BLOCKS } from "./outpostsCutMine.ts";
import { cellPrims, polysOf } from "./researchTools.ts";

export const OUTPOST_PALETTE: Record<string, string> = {
  ...LATE_PALETTE,
  // reed people
  reed: "#d2b56a", reedB: "#bd9c55", reedC: "#e4cd88", reedD: "#8d7440", reedG: "#8fa050", reedGB: "#72863d",
  grey: "#a69c8a", greyB: "#8d8373", greyD: "#655d51", water: "#4f8a8c", waterB: "#7db4ae", mud: "#8e7456", mudB: "#7d654a",
  clay: "#c4643c", clayB: "#a94f2e", clayC: "#d98255", teal: "#2f7f86", tealB: "#e9dfc0", flax: "#e7d79a",
  // forest folk
  log: "#7d5332", logB: "#6b4529", logD: "#46301f", cut: "#e6bd7c", cutB: "#c99a58", shake: "#5d7a45", shakeB: "#4c683a", shakeC: "#74904f", shakeD: "#38492c",
  moss: "#6f8a43", mossB: "#5b7637", earth: "#9a7650", earthB: "#866443", amber: "#f2a21e", amberB: "#ffc94a", pine: "#2f5b3c", pineB: "#3d6f47", pineC: "#4d8252",
  red: "#b5432f",
  // high miners
  slate: "#bd5b38", slateB: "#a24a2d", slateC: "#d4744a", slateD: "#5e2a1c", rough: "#dccba6", roughB: "#bfa67c", roughC: "#f1e4c4",
  gravel: "#c6ad83", gravelB: "#b29770", timber: "#a56a37", timberB: "#77451f", copper: "#c9733a", copperB: "#e0954f", verdigris: "#4fae92",
  // coast salters
  plank: "#b9b2a2", plankB: "#9c968a", plankC: "#d0c9b6", tar: "#4d4740", sea: "#3f7fa6", seaB: "#336a8e", seaC: "#5a98bb", seaD: "#24506e",
  salt: "#f4f3ee", saltB: "#dbe2e2", brine: "#8fc4c6", strand: "#d9cfae", strandB: "#c6ba98", drift: "#c9bba0", driftB: "#a8987e", marram: "#a9b06a",
  // dune nomads
  brick: "#c98e58", brickB: "#b47a48", brickC: "#d9a46c", sand: "#e8c57c", sandB: "#d9b066", sandC: "#f2d696",
  cloth: "#b8452f", clothB: "#eadbb4", clothC: "#d8902f", indigo: "#3b4a8c", block: "#e0cba0", blockB: "#c9b186", palm: "#5c8a3e", hide: "#8a5f3c",
  // both
  dark: "#231a14", stone: "#9d9a90", stoneB: "#827f77", flame: "#f59a2f", flameB: "#ffd45e", iron: "#4a4a4e", rope: "#c9ab74", fish: "#c3cdd0",
};

type Draw = (rng: Rng) => Primitive[];

/** A stack of squared stones. */
const blocksOf = (x: number, y: number, nx: number, nk: number, roles: readonly string[], rng: Rng, z = 0): Primitive[] =>
  Array.from({ length: nk }, (_, k) => Array.from({ length: nx - k }, (_, i) => box(pick(rng, roles), 0.2, 0.17, 0.13, x + (i - (nx - k - 1) / 2) * 0.22, y, z + k * 0.135, (rng() - 0.5) * 0.15))).flat();

// ---------- shared ----------

const face = (role: string, pts: Vec3[], thick = 0.04): Primitive[] => { const s = sheet(role, pts, thick); return s ? [s] : []; };
const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];
/** The ground of a block, mottled. */
function ground(rng: Rng, base: string, spots: string[], n = 22): Primitive[] {
  const out: Primitive[] = [box(base, 2, 2, 0.02, 0, 0, -0.012)];
  for (let i = 0; i < n; i++) out.push(flat(pick(rng, spots), 0.07 + rng() * 0.14, 0.009 + i * 0.0001, 0.004, 8, (rng() - 0.5) * 1.7, (rng() - 0.5) * 1.7));
  return out;
}
/** A log lying from a to b, its cut ends pale. */
function log(a: Vec3, b: Vec3, r: number, role = "log"): Primitive[] {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), u = d.map((v) => v / l);
  const end = (p: Vec3, s: number): Primitive => rod(p, [p[0] + u[0] * 0.014 * s, p[1] + u[1] * 0.014 * s, p[2] + u[2] * 0.014 * s], r * 0.78, r * 0.78, "cut", 8);
  return [rod(a, b, r, r, role, 8), end(a, -1), end(b, 1)];
}
/** Logs stacked in a heap: along x or y, `n` at the foot. */
function pile(x: number, y: number, len: number, along: "x" | "y", n: number, r = 0.085, z = 0): Primitive[] {
  const out: Primitive[] = [];
  for (let k = 0; k < n; k++) for (let i = 0; i < n - k; i++) {
    const o = (i - (n - k - 1) / 2) * r * 2, h = z + r + k * r * 1.72, a: Vec3 = along === "x" ? [x - len / 2, y + o, h] : [x + o, y - len / 2, h], b: Vec3 = along === "x" ? [x + len / 2, y + o, h] : [x + o, y + len / 2, h];
    out.push(...log(a, b, r, (i + k) % 2 ? "log" : "logB"));
  }
  return out;
}
/** A bundle of reeds, standing or leaning. */
function sheaf(x: number, y: number, z: number, h: number, rng: Rng, lean = 0): Primitive[] {
  const top: Vec3 = [x + lean, y, z + h], mid: Vec3 = [x + lean * 0.55, y, z + h * 0.55], role = pick(rng, ["reed", "reedB", "reedC"]);
  return [rod([x, y, z], mid, 0.11, 0.06, role, 7), rod(mid, top, 0.06, 0.12, role, 7), rod([mid[0], mid[1], mid[2] - 0.035], [mid[0] + lean * 0.05, mid[1], mid[2] + 0.035], 0.072, 0.072, "reedD", 7), rock("reedC", top[0], y, top[2], 0.1, 0.1, 0.06, rng, 0.3, 0)];
}
/** Living reeds with their brown heads. */
function reeds(x: number, y: number, rng: Rng, n = 8, h = 0.5): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < n; i++) {
    const px = x + (rng() - 0.5) * 0.22, py = y + (rng() - 0.5) * 0.22, z = h * (0.6 + rng() * 0.6), top: Vec3 = [px + (rng() - 0.5) * 0.12, py + (rng() - 0.5) * 0.12, z];
    out.push(rod([px, py, 0], top, 0.018, 0.008, i % 2 ? "reedG" : "reedGB", 4));
    if (i % 3 === 0) out.push(rod(top, [top[0], top[1], top[2] + 0.11], 0.028, 0.026, "logD", 6));
  }
  return out;
}
const jar = (x: number, y: number, z: number, k: number, role = "clay"): Primitive[] => [
  { shape: "lathe", sides: 10, role, pos: [x, y, z], profile: [[0.09 * k, 0], [0.16 * k, 0.12 * k], [0.15 * k, 0.24 * k], [0.08 * k, 0.31 * k], [0.1 * k, 0.36 * k], [0, 0.34 * k]] }, cyl("clayB", 0.166 * k, 0.04 * k, x, y, z + 0.13 * k, 10),
];
const bucket = (x: number, y: number, z: number, k = 1, full = "amber"): Primitive[] => [cyl("log", 0.085 * k, 0.16 * k, x, y, z, 10, 0.11 * k), cyl("iron", 0.112 * k, 0.022, x, y, z + 0.12 * k, 10), cyl(full, 0.095 * k, 0.02, x, y, z + 0.155 * k, 10)];
function fire(x: number, y: number, z: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; out.push(rock(i % 2 ? "stone" : "stoneB", x + Math.cos(a) * 0.23, y + Math.sin(a) * 0.23, z + 0.04, 0.07, 0.07, 0.055, rng, 0.2, 0)); }
  out.push(flat("dark", 0.2, z + 0.012, 0.01, 10, x, y), ...log([x - 0.15, y - 0.08, z + 0.04], [x + 0.15, y + 0.08, z + 0.09], 0.035, "logD"), ...log([x - 0.1, y + 0.12, z + 0.04], [x + 0.08, y - 0.14, z + 0.1], 0.035, "logD"));
  out.push(cyl("flame", 0.1, 0.24, x, y, z + 0.05, 6, 0.005), cyl("flameB", 0.06, 0.18, x + 0.03, y - 0.03, z + 0.06, 5, 0.004));
  return out;
}

/** A lantern on its post. */
const lamp = (x: number, y: number, post = "logD"): Primitive[] => [rod([x, y, 0], [x, y, 0.78], 0.05, 0.04, post, 7), box("flameB", 0.12, 0.12, 0.14, x, y, 0.72), box(post, 0.18, 0.18, 0.05, x, y, 0.86)];

// ---------- reed people ----------

const FL = 0.24;
/** A deck of grey planks on stilts, the planks along y. */
function deck(x0: number, x1: number, y0: number, y1: number, rng: Rng, z = FL): Primitive[] {
  const out: Primitive[] = [], n = Math.max(1, Math.round((x1 - x0) / 0.17)), w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) out.push(box(pick(rng, ["grey", "grey", "greyB"]), w - 0.014, y1 - y0, 0.055, x0 + (i + 0.5) * w, (y0 + y1) / 2, z - 0.055));
  for (const x of [x0 + 0.07, (x0 + x1) / 2, x1 - 0.07]) for (const y of [y0 + 0.07, y1 - 0.07]) out.push(cyl("greyD", 0.05, z - 0.03, x, y, 0, 7));
  return out;
}
/** A marsh floor: mud and pools of open water. */
function marsh(rng: Rng, pools: [number, number, number][] = []): Primitive[] {
  const out = ground(rng, "mud", ["mud", "mudB", "mudB", "reedGB"]);
  for (const [x, y, r] of pools) out.push(flat("water", r, 0.016, 0.008, 11, x, y, rng() * 3), flat("waterB", r * 0.4, 0.026, 0.004, 9, x - r * 0.2, y + r * 0.1));
  return out;
}
/**
 * A vault of reeds, its ridge along y from y0 to y1, about x = cx: half width `w`, its springing at z, rising `h`;
 * thick bundled ribs over it.
 */
function vault(cx: number, y0: number, y1: number, w: number, z: number, h: number, ribs: number): Primitive[] {
  const N = 8, at = (i: number, y: number, k = 1): Vec3 => { const a = (i / N) * Math.PI; return [cx - Math.cos(a) * w * k, y, z + Math.sin(a) ** 0.82 * h * k]; };
  const out: Primitive[] = [];
  const M = Math.max(3, Math.round((y1 - y0) / 0.16));
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
    const a = y0 + ((y1 - y0) * j) / M, b = y0 + ((y1 - y0) * (j + 1)) / M;
    out.push(...face(["reed", "reedC", "reed", "reedB"][(i * 3 + j) % 4], [at(i, a), at(i + 1, a), at(i + 1, b), at(i, b)], 0.05));
  }
  for (let r = 0; r <= ribs; r++) {
    const y = y0 + ((y1 - y0) * r) / ribs;
    for (let i = 0; i < N; i++) out.push(rod(at(i, y, 1.04), at(i + 1, y, 1.04), 0.042, 0.042, "reedD", 6));
  }
  for (const i of [2, 4, 6]) out.push(rod(at(i, y0 - 0.02, 1.05), at(i, y1 + 0.02, 1.05), 0.026, 0.026, "reedD", 5));
  return out;
}
/** A great standing column of bound reeds, tufted. */
const column = (x: number, y: number, z: number, h: number, rng: Rng): Primitive[] => [
  rod([x, y, z], [x, y, z + h], 0.095, 0.065, "reed", 8), ...[0.18, 0.45, 0.72, 0.96].map((k) => cyl("reedD", 0.098 - k * 0.028, 0.04, x, y, z + h * k, 8)), rock("reedC", x, y, z + h + 0.09, 0.075, 0.075, 0.14, rng, 0.3, 1),
];

/** The roof of an annex: a low vault lying along x, from x0 to past the edge. */
const lying = (x0: number, x1: number, cy: number, w: number, z: number, h: number): Primitive[] =>
  // drawn along y about 0, then turned a quarter: y becomes -x
  moved(turned(vault(0, -x1, -x0, w, z, h, 3), Math.PI / 2), 0, cy);
const posts = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, role = "greyD"): Primitive[] => [x0, x1].flatMap((x) => [y0, y1].map((y) => rod([x, y, z0], [x, y, z1], 0.045, 0.038, role, 7)));

/** Where clay is shaped: bricks drying, jars, under a reed vault. */
const reedClay: Draw = (rng) => {
  const out = [...marsh(rng, [[-0.8, -0.8, 0.16]]), ...deck(-0.88, 1, -0.62, 0.72, rng), ...posts(-0.7, 0.5, -0.3, 0.5, FL, FL + 0.48), ...lying(-0.8, 1.32, 0.1, 0.52, FL + 0.44, 0.36)];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) out.push(box((i + j) % 2 ? "clay" : "clayC", 0.14, 0.09, 0.07, -0.66 + i * 0.2, -0.5 + j * 0.13 - 0.04, FL));
  out.push(...jar(0.42, -0.45, FL, 0.95), ...jar(0.68, -0.42, FL, 0.7, "clayC"), ...jar(-0.45, 0.18, FL, 1), ...jar(-0.12, 0.3, FL, 0.8, "clayB"), rock("clayB", 0.3, 0.15, FL + 0.1, 0.24, 0.2, 0.14, rng, 0.2, 1));
  return out;
};
/** The reed store: sheaves stooked in great tepees, a long rail loaded with flax running to the house. */
const reedSheaves: Draw = (rng) => {
  const out = marsh(rng, [[0.6, -0.82, 0.15]]);
  for (const [x, y, h] of [[-0.45, 0.35, 1.25], [0.35, 0.5, 0.95], [-0.5, -0.55, 0.8]]) {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; out.push(rod([x + Math.cos(a) * h * 0.3, y + Math.sin(a) * h * 0.3, 0], [x - Math.cos(a) * 0.05, y - Math.sin(a) * 0.05, h], 0.075, 0.035, pick(rng, ["reed", "reedB", "reedC"]), 6)); }
    out.push(cyl("reedD", h * 0.11, 0.08, x, y, h * 0.66, 9), rock("reedC", x, y, h + 0.06, 0.13, 0.13, 0.11, rng, 0.3, 1));
  }
  for (const x of [0.15, 0.75, 1.3]) out.push(rod([x, -0.2, 0], [x, -0.2, 0.86], 0.035, 0.03, "greyD", 6));
  out.push(rod([0.1, -0.2, 0.82], [1.32, -0.2, 0.82], 0.03, 0.03, "grey", 6));
  for (let i = 0; i < 9; i++) out.push(box("flax", 0.09, 0.05, 0.36 + rng() * 0.14, 0.24 + i * 0.12, -0.2, 0.36));
  return out;
};
/** The wood shelter: driftwood and alder logs under a low flat roof of planks sloping from the house. */
const reedWood: Draw = (rng) => {
  const out = [...marsh(rng, [[-0.78, 0.8, 0.18]]), ...deck(-0.88, 1, -0.6, 0.7, rng)];
  for (const [x, z] of [[-0.7, 0.36], [0.55, 0.5]]) out.push(...posts(x, x, -0.4, 0.52, FL, FL + z));
  for (let i = 0; i < 9; i++) out.push(...face(i % 3 ? "grey" : "greyB", [[-0.85, -0.55 + i * 0.13, FL + 0.34], [1.32, -0.55 + i * 0.13, FL + 0.6], [1.32, -0.43 + i * 0.13, FL + 0.6], [-0.85, -0.43 + i * 0.13, FL + 0.34]], 0.035));
  for (const x of [-0.55, 0.2, 0.95]) out.push(rock("stone", x, 0.05, FL + 0.46 + x * 0.12, 0.1, 0.09, 0.06, rng, 0.25, 0));
  out.push(...pile(-0.35, 0.1, 0.7, "y", 3, 0.075, FL), ...pile(0.3, 0.1, 0.7, "y", 4, 0.075, FL), ...log([-0.8, -0.76, 0.08], [0.5, -0.8, 0.08], 0.07), ...log([-0.6, -0.9, 0.06], [0.7, -0.66, 0.2], 0.05, "logB"));
  return out;
};
/** The clay pit: cut terraces about a pool, blocks of clay, a spade, a barrow. */
const reedPit: Draw = (rng) => {
  const out = marsh(rng);
  out.push(flat("clayB", 0.82, 0.016, 0.01, 12, 0, 0.02), flat("clay", 0.66, 0.03, 0.01, 11, 0.05, 0.05), flat("clayB", 0.46, 0.044, 0.008, 10, 0.1, 0.1), flat("water", 0.28, 0.055, 0.008, 9, 0.14, 0.12));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; if (i % 4 !== 3) out.push(rock(i % 2 ? "clay" : "clayC", Math.cos(a) * 0.8, 0.02 + Math.sin(a) * 0.8, 0.07, 0.15, 0.13, 0.1, rng, 0.25, 0)); }
  for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) out.push(box(i % 2 ? "clayC" : "clay", 0.17, 0.14, 0.11, -0.62 + i * 0.19, -0.78, 0.02 + k * 0.115));
  out.push(rod([0.5, -0.45, 0.03], [0.68, -0.5, 0.66], 0.022, 0.022, "greyD", 5), box("iron", 0.12, 0.03, 0.16, 0.5, -0.45, 0.02, 0, 0, 0.27), ...reeds(-0.82, 0.78, rng, 10, 0.6), ...reeds(0.84, 0.82, rng, 8, 0.5));
  // the planks down into the pit, the basket of dug clay, the moulds drying
  for (let i = 0; i < 4; i++) out.push(box(i % 2 ? "grey" : "greyB", 0.3, 0.11, 0.035, 0.05, -0.62 + i * 0.13, 0.11 - i * 0.012));
  out.push(cyl("reedB", 0.12, 0.18, 0.2, -0.82, 0, 10, 0.16), cyl("reedD", 0.165, 0.028, 0.2, -0.82, 0.17, 10), rock("clay", 0.2, -0.82, 0.2, 0.13, 0.12, 0.08, rng, 0.25, 1), ...jar(0.82, -0.72, 0.02, 0.8));
  for (let i = 0; i < 4; i++) out.push(box("greyD", 0.2, 0.14, 0.02, 0.86, -0.16 + i * 0.18, 0.02), box(i % 2 ? "clayC" : "clay", 0.15, 0.09, 0.06, 0.86, -0.16 + i * 0.18, 0.04));
  return out;
};
/** A pool with a jetty, a punt loaded with clay, fish traps. */
const reedJetty: Draw = (rng) => {
  const out = [...ground(rng, "mud", ["mud", "mudB"]), flat("water", 0.95, 0.018, 0.01, 14, 0.02, 0), flat("water", 0.62, 0.02, 0.01, 10, 0.4, 0.34), flat("waterB", 0.24, 0.032, 0.004, 9, -0.4, 0.45), flat("waterB", 0.15, 0.032, 0.004, 9, 0.5, -0.5)];
  out.push(...deck(-0.98, 0.1, -0.2, 0.2, rng, 0.17));
  // the punt
  out.push(box("logB", 0.82, 0.3, 0.07, 0.2, -0.52, 0.04), box("log", 0.88, 0.045, 0.14, 0.2, -0.675, 0.05), box("log", 0.88, 0.045, 0.14, 0.2, -0.365, 0.05), rod([-0.24, -0.52, 0.12], [-0.42, -0.52, 0.22], 0.11, 0.03, "log", 6), rod([0.64, -0.52, 0.12], [0.82, -0.52, 0.22], 0.11, 0.03, "log", 6));
  for (let i = 0; i < 3; i++) out.push(box(i % 2 ? "clay" : "clayC", 0.16, 0.2, 0.12, -0.02 + i * 0.2, -0.52, 0.11));
  for (const [x, y] of [[0.35, 0.35], [0.62, 0.12]]) {
    for (let i = 0; i < 3; i++) out.push(cyl("reedD", 0.14 - i * 0.03, 0.03, x, y, 0.03 + i * 0.09, 9));
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; out.push(rod([x + Math.cos(a) * 0.14, y + Math.sin(a) * 0.14, 0.02], [x, y, 0.32], 0.012, 0.012, "reedB", 4)); }
  }
  out.push(...reeds(-0.72, 0.72, rng, 12, 0.7), ...reeds(0.78, 0.68, rng, 9, 0.55), ...reeds(-0.82, -0.72, rng, 7, 0.45));
  return out;
};
/** The boardwalk from the gate, a frame of drying fish, baskets. */
const reedWalk: Draw = (rng) => {
  const out = marsh(rng, [[-0.66, 0.5, 0.24], [0.68, -0.55, 0.2]]);
  for (let i = 0; i < 12; i++) out.push(box(pick(rng, ["grey", "greyB"]), 0.56, 0.15, 0.06, (rng() - 0.5) * 0.04, -0.92 + i * 0.167, 0.02));
  for (const x of [-0.82, -0.42]) out.push(rod([x, -0.3, 0], [x, -0.3, 0.68], 0.028, 0.024, "greyD", 6));
  out.push(rod([-0.86, -0.3, 0.64], [-0.38, -0.3, 0.64], 0.018, 0.018, "greyD", 5));
  for (let i = 0; i < 4; i++) out.push(rock("fish", -0.77 + i * 0.11, -0.3, 0.5, 0.035, 0.025, 0.1, rng, 0.1, 1));
  out.push(cyl("reedB", 0.11, 0.2, 0.55, 0.38, 0.02, 10, 0.16), cyl("flax", 0.14, 0.03, 0.55, 0.38, 0.21, 10), cyl("reedB", 0.09, 0.16, 0.76, 0.16, 0.02, 10, 0.13), cyl("clay", 0.11, 0.03, 0.76, 0.16, 0.17, 10), ...reeds(0.78, 0.76, rng, 9, 0.5), ...lamp(-0.6, 0.45, "greyD"));
  // mooring posts with their rope along the planks, fish on the frame, sheaves and jars
  for (const x of [-0.34, 0.34]) for (const y of [-0.8, -0.2, 0.4, 0.86]) out.push(cyl("greyD", 0.035, 0.2, x, y, 0, 7), cyl("rope", 0.042, 0.03, x, y, 0.14, 7));
  for (const x of [-0.34, 0.34]) for (const [a, b] of [[-0.8, -0.2], [0.4, 0.86]]) out.push(rod([x, a, 0.16], [x, b, 0.16], 0.01, 0.01, "rope", 4));
  for (const x of [-0.82, -0.42]) out.push(rod([x, -0.62, 0], [x, -0.62, 0.5], 0.024, 0.022, "greyD", 6));
  out.push(rod([-0.86, -0.62, 0.46], [-0.38, -0.62, 0.46], 0.015, 0.015, "greyD", 5));
  for (let i = 0; i < 5; i++) out.push(box("flax", 0.055, 0.035, 0.2 + (i % 2) * 0.05, -0.78 + i * 0.08, -0.62, 0.25 - (i % 2) * 0.05));
  out.push(...sheaf(0.72, -0.14, 0, 0.5, rng, 0.05), ...sheaf(0.56, -0.02, 0, 0.42, rng, -0.04), ...jar(-0.62, 0.02, 0, 0.8), ...jar(-0.8, 0.14, 0, 0.6, "clayC"));
  return out;
};
/** The hearth: a round of planks, a pot, bundles to sit on. */
const reedFire: Draw = (rng) => {
  const out = marsh(rng, [[0.74, 0.74, 0.18]]);
  for (let i = 0; i < 11; i++) { const x = -0.75 + i * 0.15, h = Math.sqrt(Math.max(0.05, 0.8 ** 2 - x * x)); out.push(box(pick(rng, ["grey", "greyB"]), 0.14, h * 2, 0.06, x, 0, 0.02)); }
  out.push(...fire(0, 0, 0.08, rng));
  for (const [x, y, a] of [[-0.52, 0, 0], [0.1, 0.52, 1], [0.52, -0.06, 0]]) out.push(rod(a ? [x - 0.2, y, 0.17] : [x, y - 0.2, 0.17], a ? [x + 0.2, y, 0.17] : [x, y + 0.2, 0.17], 0.09, 0.09, "reed", 9));
  out.push(...jar(-0.4, -0.45, 0.08, 0.7), ...reeds(-0.8, 0.8, rng, 8, 0.55));
  // the pot on its crane, fish smoking, a mat, the stakes of the platform
  for (const s of [-1, 1]) out.push(rod([s * 0.3, -0.04, 0.08], [s * 0.27, 0, 0.66], 0.022, 0.02, "greyD", 5));
  out.push(rod([-0.32, 0, 0.64], [0.32, 0, 0.64], 0.016, 0.016, "greyD", 5), rod([0, 0, 0.64], [0, 0, 0.46], 0.006, 0.006, "rope", 4), ...jar(0, 0, 0.3, 0.45, "clayB"));
  for (const x of [-0.18, 0.18]) out.push(rock("fish", x, 0, 0.52, 0.03, 0.022, 0.09, rng, 0.05, 1));
  for (let i = 0; i < 6; i++) out.push(box(i % 2 ? "reed" : "reedB", 0.07, 0.34, 0.018, 0.18 + i * 0.072, -0.48, 0.08));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.26; out.push(cyl("greyD", 0.036, 0.15, Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0, 7)); }
  out.push(cyl("reedB", 0.09, 0.16, 0.6, 0.42, 0.08, 10, 0.13), cyl("flax", 0.11, 0.03, 0.6, 0.42, 0.23, 10), ...sheaf(0.82, -0.62, 0, 0.55, rng, 0.06));
  // the windbreak of bound reeds round the back
  const arc = (i: number, z: number): Vec3 => [Math.cos((0.14 + i * 0.03) * Math.PI) * 0.9, Math.sin((0.14 + i * 0.03) * Math.PI) * 0.9, z];
  for (let i = 0; i <= 24; i++) out.push(rod(arc(i, 0), arc(i, 0.5 + Math.sin((i / 24) * Math.PI) * 0.22 + (i % 2) * 0.05), 0.04, 0.034, i % 2 ? "reed" : "reedC", 6));
  for (let i = 0; i < 24; i++) for (const z of [0.16, 0.4]) out.push(rod(arc(i, z), arc(i + 1, z), 0.05, 0.05, "reedD", 5));
  for (const i of [0, 12, 24]) out.push(...column(arc(i, 0)[0], arc(i, 0)[1], 0, i === 12 ? 0.86 : 0.62, rng));
  return out;
};

// ---------- forest folk ----------

const forestGround = (rng: Rng): Primitive[] => ground(rng, "moss", ["mossB", "mossB", "moss", "earth"]);
/** Beaten earth where they work. */
const beaten = (rng: Rng, rx: number, ry: number): Primitive[] => Array.from({ length: 14 }, (_, i) => flat(i % 4 ? "earth" : "earthB", 0.22 + rng() * 0.1, 0.014 + i * 0.0002, 0.004, 9, (rng() - 0.5) * 2 * (rx - 0.25), (rng() - 0.5) * 2 * (ry - 0.25)));
/** A steep roof of mossy shakes, ridge along y from y0 to y1: half width `w`, eaves at z, ridge at z + h. */
function steep(rng: Rng, y0: number, y1: number, w: number, z: number, h: number, nk = 6, tones: readonly string[] = ["shake", "shake", "shakeB", "shakeC"], barge = "logD"): Primitive[] {
  const out: Primitive[] = [], nu = Math.max(3, Math.round((y1 - y0) / 0.2));
  for (const s of [-1, 1]) {
    const at = (y: number, v: number, lift: number): Vec3 => [s * (w * (1 - v) + lift * 0.8), y, z + h * v + lift * 0.45];
    for (let k = 0; k < nk; k++) for (let i = 0; i < nu; i++) {
      const a = y0 + ((y1 - y0) * i) / nu, b = y0 + ((y1 - y0) * (i + 1)) / nu;
      out.push(...face(pick(rng, tones), [at(a + 0.006, k / nk, 0.06), at(b - 0.006, k / nk, 0.06), at(b - 0.006, (k + 1) / nk, 0.015), at(a + 0.006, (k + 1) / nk, 0.015)], 0.05));
    }
    for (const y of [y0, y1]) out.push(rod([s * (w + 0.07), y, z - 0.05], [-s * 0.14, y, z + h + 0.19], 0.042, 0.038, barge, 6));
  }
  out.push(rod([0, y0 - 0.06, z + h + 0.02], [0, y1 + 0.06, z + h + 0.02], 0.06, 0.06, barge, 8));
  return out;
}
/** A lean roof of shakes on posts, ridge along x from x0 past the edge. */
function shelter(rng: Rng, x0: number, x1: number, cy: number, w: number, z: number, h: number): Primitive[] {
  const out = moved(turned(steep(rng, -x1, -x0, w, z, h, 4), Math.PI / 2), 0, cy);
  for (const x of [x0 + 0.1, 0.55]) for (const s of [-1, 1]) out.push(rod([x, cy + s * (w - 0.09), 0], [x, cy + s * (w - 0.09), z + 0.1], 0.06, 0.052, "logD", 7));
  return out;
}

const forestLogs: Draw = (rng) => {
  const out = [...forestGround(rng), ...beaten(rng, 0.95, 0.75), ...shelter(rng, -0.82, 1.3, 0.14, 0.56, 0.62, 0.34)];
  out.push(...pile(-0.36, 0.14, 0.7, "y", 4, 0.09), ...pile(0.36, 0.14, 0.7, "y", 4, 0.09), ...pile(-0.1, -0.66, 0.9, "x", 2, 0.095));
  return out;
};
const forestResin: Draw = (rng) => {
  const out = [...forestGround(rng), ...beaten(rng, 0.95, 0.85), ...shelter(rng, -0.6, 1.3, 0.32, 0.48, 0.64, 0.32)];
  for (const [x, y] of [[-0.3, 0.3], [0.05, 0.4], [0.4, 0.28]]) out.push(cyl("log", 0.14, 0.3, x, y, 0, 11, 0.13), cyl("iron", 0.148, 0.025, x, y, 0.07, 11), cyl("iron", 0.142, 0.025, x, y, 0.22, 11), cyl("amber", 0.11, 0.015, x, y, 0.3, 11));
  // the kettle on its fire
  out.push(...fire(-0.45, -0.48, 0.02, rng));
  for (const a of [0, 2.1, 4.2]) out.push(rod([-0.45 + Math.cos(a) * 0.32, -0.48 + Math.sin(a) * 0.32, 0], [-0.45, -0.48, 0.74], 0.024, 0.02, "logD", 5));
  out.push(cyl("iron", 0.11, 0.17, -0.45, -0.48, 0.3, 11, 0.16), cyl("amberB", 0.14, 0.02, -0.45, -0.48, 0.46, 11), ...bucket(0.2, -0.45, 0, 1.1), ...bucket(0.45, -0.55, 0, 1), ...bucket(0.38, -0.3, 0, 0.9, "amberB"));
  return out;
};
/** The splitting place: a trestle with a trunk and its saw, split wood, tools. */
const forestSaw: Draw = (rng) => {
  const out = [...forestGround(rng), ...beaten(rng, 0.95, 0.85), ...shelter(rng, -0.55, 1.3, 0.34, 0.44, 0.62, 0.3)];
  for (const x of [-0.55, 0.3]) for (const s of [-1, 1]) out.push(beam("logD", [x, -0.42 + s * 0.2, 0], [x, -0.42 - s * 0.06, 0.36], 0.06));
  out.push(...log([-0.8, -0.42, 0.43], [0.55, -0.42, 0.43], 0.12), box("iron", 0.04, 0.5, 0.11, -0.12, -0.42, 0.52), rod([-0.12, -0.68, 0.52], [-0.12, -0.68, 0.7], 0.024, 0.024, "cut", 6), rod([-0.12, -0.16, 0.52], [-0.12, -0.16, 0.7], 0.024, 0.024, "cut", 6));
  for (let i = 0; i < 14; i++) out.push(box(i % 2 ? "cut" : "cutB", 0.28, 0.09, 0.08, -0.14 + (rng() - 0.5) * 0.1 + (i % 4) * 0.17 - 0.2, 0.34 + (rng() - 0.5) * 0.12, Math.floor(i / 5) * 0.085, (rng() - 0.5) * 0.3));
  return out;
};
/** A pine; `tap`: its bark cut in chevrons, a bucket under them. */
export function pine(x: number, y: number, s: number, rng: Rng, tap = false): Primitive[] {
  const out: Primitive[] = [rod([x, y, 0], [x, y, 1.2 * s], 0.11 * s, 0.05 * s, "logB", 8)];
  const low = tap ? 0.75 : 0.4;
  for (let i = 0; i < 3; i++) out.push(cyl(["pine", "pineB", "pineC"][i], (0.46 - i * 0.09) * s, 0.62 * s, x, y, (low + i * 0.36) * s, 8, 0.01));
  if (tap) {
    for (let i = 0; i < 3; i++) for (const k of [-1, 1]) out.push(beam("cut", [x, y - 0.115 * s, (0.3 + i * 0.12) * s], [x + k * 0.085 * s, y - 0.07 * s, (0.39 + i * 0.12) * s], 0.032));
    out.push(...bucket(x, y - 0.17 * s, 0.1 * s, 0.85), rod([x, y - 0.11 * s, 0.36 * s], [x, y - 0.17 * s, 0.24 * s], 0.012, 0.012, "amberB", 4));
  }
  return out;
}
const stump = (x: number, y: number, r: number): Primitive[] => [cyl("logB", r * 1.15, 0.1, x, y, 0, 9, r), cyl("logB", r, 0.1, x, y, 0.1, 9, r * 0.92), cyl("cut", r * 0.8, 0.012, x, y, 0.2, 9), cyl("cutB", r * 0.35, 0.004, x, y, 0.212, 9)];
/** The cutting: stumps, a felled trunk, the axe in one. */
const forestCut: Draw = (rng) => {
  const out = [...forestGround(rng), ...stump(-0.55, 0.45, 0.17), ...stump(0.6, 0.58, 0.14), ...stump(0.45, -0.55, 0.19), ...stump(-0.7, -0.62, 0.12)];
  out.push(...log([-0.75, -0.14, 0.13], [0.72, 0.1, 0.13], 0.13), rod([0.45, -0.55, 0.21], [0.66, -0.66, 0.52], 0.022, 0.022, "cut", 5), box("iron", 0.14, 0.04, 0.1, 0.44, -0.55, 0.21, -0.45), ...pine(-0.05, 0.68, 0.62, rng));
  // the rounds just sawn, the two-man saw, brush, mossy stones
  for (const [x, y, z] of [[-0.22, -0.45, 0], [-0.02, -0.52, 0], [-0.12, -0.48, 0.14]]) out.push(cyl("logB", 0.11, 0.14, x, y, z, 10), cyl("cut", 0.085, 0.008, x, y, z + 0.14, 10), cyl("cutB", 0.035, 0.004, x, y, z + 0.148, 8));
  out.push(box("iron", 0.52, 0.02, 0.07, -0.2, 0.01, 0.25, 0.16), rod([-0.46, -0.03, 0.25], [-0.46, -0.03, 0.4], 0.018, 0.018, "cut", 5), rod([0.06, 0.05, 0.25], [0.06, 0.05, 0.4], 0.018, 0.018, "cut", 5));
  for (let i = 0; i < 9; i++) out.push(rod([0.66 + rng() * 0.16, 0.24 + rng() * 0.2, 0.02 + i * 0.012], [0.42 + rng() * 0.2, 0.5 + rng() * 0.2, 0.05 + i * 0.012], 0.014, 0.008, i % 3 ? "logD" : "pine", 4));
  out.push(rock("mossB", -0.82, 0.05, 0.05, 0.13, 0.11, 0.08, rng, 0.25, 1), rock("stoneB", 0.82, -0.12, 0.05, 0.11, 0.1, 0.08, rng, 0.25, 1));
  for (let i = 0; i < 16; i++) out.push(box("cut", 0.06, 0.035, 0.012, 0.3 + rng() * 0.45, -0.8 + rng() * 0.45, 0.012, rng() * 3));
  return out;
};
/** The tapped pines. */
const forestTaps: Draw = (rng) => [...forestGround(rng), ...beaten(rng, 0.5, 0.6), ...pine(-0.45, 0.42, 0.82, rng, true), ...pine(0.5, 0.05, 0.72, rng, true), ...stump(0.45, -0.55, 0.14), ...bucket(-0.55, -0.55, 0, 1.1), ...bucket(-0.3, -0.62, 0, 0.9), rock("mossB", -0.7, -0.2, 0.06, 0.16, 0.13, 0.1, rng, 0.25, 1)];
/** The yard from the gate: rounds of wood underfoot, a sled of logs. */
const forestYard: Draw = (rng) => {
  const out = [...forestGround(rng), ...Array.from({ length: 12 }, (_, i) => flat(i % 3 ? "earth" : "earthB", 0.34, 0.014 + i * 0.0002, 0.004, 9, (rng() - 0.5) * 0.16, -0.82 + i * 0.15))];
  for (let i = 0; i < 9; i++) out.push(cyl("cutB", 0.09, 0.03, (i % 2 ? 0.11 : -0.11), -0.86 + i * 0.215, 0.012, 9), cyl("cut", 0.06, 0.008, (i % 2 ? 0.11 : -0.11), -0.86 + i * 0.215, 0.042, 9));
  for (const x of [0.5, 0.82]) out.push(beam("logD", [x, -0.35, 0.06], [x, 0.42, 0.06], 0.07), beam("logD", [x, -0.35, 0.06], [x, -0.5, 0.22], 0.07));
  out.push(...pile(0.66, 0.05, 0.66, "y", 2, 0.11, 0.1), ...lamp(-0.62, 0.45), ...stump(-0.62, -0.5, 0.14), ...bucket(-0.68, -0.2, 0));
  // the ropes of the sled, a frame of hung pelts, split wood, a young pine
  for (const x of [0.5, 0.82]) out.push(rod([x, -0.5, 0.22], [0.66, -0.78, 0.04], 0.01, 0.01, "rope", 4));
  for (const y of [-0.06, 0.36]) out.push(rod([-0.86, y, 0], [-0.86, y, 0.56], 0.028, 0.024, "logD", 6));
  out.push(rod([-0.86, -0.1, 0.52], [-0.86, 0.4, 0.52], 0.018, 0.018, "logD", 5), box("cutB", 0.025, 0.28, 0.28, -0.86, 0.15, 0.2), box("earth", 0.035, 0.16, 0.18, -0.86, 0.15, 0.25));
  out.push(...pile(-0.55, 0.78, 0.36, "x", 3, 0.06), ...pine(0.72, 0.74, 0.42, rng));
  return out;
};
const forestFire: Draw = (rng) => {
  const out = [...forestGround(rng), ...beaten(rng, 0.8, 0.8), ...fire(0, 0, 0.02, rng)];
  out.push(...log([-0.56, -0.3, 0.11], [-0.56, 0.3, 0.11], 0.11), ...log([-0.28, 0.56, 0.11], [0.32, 0.56, 0.11], 0.11, "logB"), ...log([0.56, -0.26, 0.11], [0.56, 0.3, 0.11], 0.11));
  for (const s of [-1, 1]) out.push(rod([s * 0.3, -0.02, 0], [s * 0.26, 0, 0.56], 0.024, 0.022, "logD", 5));
  out.push(rod([-0.3, 0, 0.55], [0.3, 0, 0.55], 0.018, 0.018, "logD", 5), cyl("iron", 0.08, 0.13, 0, 0, 0.34, 10, 0.11), ...stump(0.7, 0.7, 0.14), ...pile(-0.55, 0.74, 0.4, "x", 2, 0.085));
  // bark seats, the game smoking on its frame, the axe, bowls and a lantern
  for (const [x, y] of [[-0.56, 0], [0.56, 0.02]]) out.push(box("cutB", 0.12, 0.44, 0.025, x, y, 0.21));
  for (const x of [0.2, 0.7]) out.push(rod([x, -0.72, 0], [x, -0.72, 0.52], 0.022, 0.02, "logD", 5));
  out.push(rod([0.16, -0.72, 0.48], [0.74, -0.72, 0.48], 0.016, 0.016, "logD", 5));
  for (let i = 0; i < 4; i++) out.push(rock(i % 2 ? "red" : "logB", 0.27 + i * 0.12, -0.72, 0.36, 0.04, 0.035, 0.1, rng, 0.15, 1));
  out.push(rod([0.7, 0.7, 0.22], [0.86, 0.62, 0.52], 0.02, 0.02, "cut", 5), box("iron", 0.13, 0.04, 0.09, 0.69, 0.71, 0.21, -0.45), ...bucket(-0.3, -0.62, 0, 0.8), ...bucket(-0.52, -0.56, 0, 0.6, "amberB"), ...lamp(-0.82, -0.78));
  return out;
};

/** The watch turret, one tile about (0, 0). */
function forestTurret(rng: Rng): Primitive[] {
  const out: Primitive[] = [cyl("stoneB", 0.42, 0.12, 0, 0, 0, 8)];
  for (let k = 0; k < 11; k++) out.push(cyl(k % 2 ? "log" : "logB", 0.34, 0.125, 0, 0, 0.1 + k * 0.127, 8));
  out.push(box("dark", 0.2, 0.06, 0.34, 0, -0.33, 0.1), box("dark", 0.1, 0.06, 0.14, 0, -0.33, 0.95), box("dark", 0.06, 0.1, 0.14, -0.33, 0, 0.7), cyl("logD", 0.47, 0.08, 0, 0, 1.5, 8));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8, b = a + Math.PI / 4, p = (q: number, z: number): Vec3 => [Math.cos(q) * 0.43, Math.sin(q) * 0.43, z];
    out.push(rod(p(a, 1.55), p(a, 1.82), 0.028, 0.028, "cut", 5), rod(p(a, 1.78), p(b, 1.78), 0.024, 0.024, "logD", 5));
    if (i % 2) out.push(rod(p(a, 1.8), p(a, 2.14), 0.035, 0.035, "logD", 6));
  }
  out.push(cyl("shakeB", 0.56, 0.24, 0, 0, 2.1, 8, 0.36), cyl("shake", 0.42, 0.4, 0, 0, 2.3 + rng() * 0.02, 8, 0.01), rod([0, 0, 2.65], [0, 0, 3], 0.018, 0.012, "logD", 5), box("red", 0.24, 0.03, 0.13, 0.13, 0, 2.86));
  return out;
}

// ---------- shared by the last three ----------

/** A lean-to roof on four posts, ridge along x from x0 past the edge. */
function leanTo(rng: Rng, x0: number, x1: number, cy: number, w: number, z: number, h: number, tones: readonly string[], timber: string): Primitive[] {
  const out = moved(turned(steep(rng, -x1, -x0, w, z, h, 4, tones, timber), Math.PI / 2), 0, cy);
  for (const x of [x0 + 0.1, 0.55]) for (const s of [-1, 1]) out.push(rod([x, cy + s * (w - 0.09), 0], [x, cy + s * (w - 0.09), z + 0.1], 0.055, 0.048, timber, 6));
  return out;
}
/** A heap: a cone with a few lumps at its foot. */
const heap = (x: number, y: number, r: number, h: number, role: string, rng: Rng, z = 0): Primitive[] => [
  cyl(role, r, h, x, y, z, 11, 0.015), ...Array.from({ length: 5 }, () => { const a = rng() * Math.PI * 2; return rock(role, x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.02, 0.05, 0.05, 0.04, rng, 0.3, 0); }),
];
const sack = (x: number, y: number, z: number, role: string, rng: Rng, k = 1): Primitive[] => [rock(role, x, y, z + 0.11 * k, 0.12 * k, 0.11 * k, 0.13 * k, rng, 0.12, 1), cyl("rope", 0.05 * k, 0.05 * k, x, y, z + 0.22 * k, 7, 0.02)];
const barrel = (x: number, y: number, z: number, k = 1, role = "driftB", top = "salt"): Primitive[] => [cyl(role, 0.11 * k, 0.28 * k, x, y, z, 10), cyl("iron", 0.117 * k, 0.025, x, y, z + 0.06 * k, 10), cyl("iron", 0.117 * k, 0.025, x, y, z + 0.2 * k, 10), cyl(top, 0.09 * k, 0.02, x, y, z + 0.28 * k, 10)];

// ---------- high miners (their blocks: outpostsCutMine.ts) ----------

const ore = (x: number, y: number, z: number, rng: Rng, k = 1): Primitive => rock(pick(rng, ["copper", "copper", "copperB", "verdigris"]), x, y, z, 0.075 * k, 0.07 * k, 0.06 * k, rng, 0.35, 0);

// ---------- coast salters ----------

const saltGround = (rng: Rng): Primitive[] => ground(rng, "strand", ["strandB", "strand", "strandB", "saltB"]);
const SEAS = ["sea", "sea", "seaB", "seaC"] as const;
/** A bleached branch or trunk. */
const driftwood = (x: number, y: number, z: number, a: number, len: number, rng: Rng): Primitive[] => {
  const dx = (Math.cos(a) * len) / 2, dy = (Math.sin(a) * len) / 2, role = pick(rng, ["drift", "drift", "driftB"]);
  return [rod([x - dx, y - dy, z], [x + dx, y + dy, z + (rng() - 0.3) * 0.08], 0.065, 0.035, role, 7), rod([x + dx * 0.2, y + dy * 0.2, z], [x + dx * 0.5 - dy * 0.5, y + dy * 0.5 + dx * 0.5, z + 0.14], 0.03, 0.012, role, 5)];
};
/** The back of a salters' shed: bleached boards to the eaves and a boarded gable at the far end, under a lean-to roof. */
function boards(x0: number, cy: number, w: number, z: number, h: number): Primitive[] {
  const y = cy + w - 0.09, x = x0 + 0.12, out: Primitive[] = [];
  for (let u = x + 0.07; u < 0.98; u += 0.14) out.push(box(Math.round(u * 7) % 2 ? "plank" : "plankC", 0.13, 0.06, z + 0.04, u, y, 0));
  out.push(box("tar", 0.98 - x, 0.09, 0.09, (x + 0.98) / 2, y, 0), box("driftB", 0.98 - x, 0.09, 0.05, (x + 0.98) / 2, y, z - 0.08));
  for (let v = cy - w + 0.14; v < y; v += 0.14) out.push(box(Math.round(v * 7) % 2 ? "plankB" : "plank", 0.05, 0.13, z + 0.06 + h * 0.75 * Math.max(0, 1 - Math.abs(v - cy) / w), x, v, 0));
  out.push(box("flameB", 0.02, 0.14, 0.12, x - 0.035, cy, z * 0.55), box("salt", 0.02, 0.18, 0.03, x - 0.035, cy, z * 0.55 - 0.03), box("sea", 0.03, 0.05, 0.16, x - 0.035, cy + 0.14, z * 0.55 - 0.02), box("sea", 0.03, 0.05, 0.16, x - 0.035, cy - 0.14, z * 0.55 - 0.02));
  return out;
}
/** A tuft of marram. */
const tuft = (x: number, y: number, rng: Rng, n = 9): Primitive[] => Array.from({ length: n }, () => {
  const u = x + (rng() - 0.5) * 0.18, v = y + (rng() - 0.5) * 0.18;
  return rod([u, v, 0], [u + (rng() - 0.5) * 0.14, v + (rng() - 0.5) * 0.14, 0.16 + rng() * 0.18], 0.013, 0.004, "marram", 4);
});
/** A rack of two poles with fish hung to dry. */
const fishRack = (x: number, y: number, rng: Rng): Primitive[] => [-0.26, 0.26].flatMap((k) => [rod([x + k, y, 0], [x + k, y, 0.62], 0.028, 0.024, "driftB", 6)]).concat(
  rod([x - 0.3, y, 0.58], [x + 0.3, y, 0.58], 0.018, 0.018, "driftB", 5), ...[-0.17, -0.06, 0.05, 0.16].map((k) => rock("fish", x + k, y, 0.44, 0.035, 0.022, 0.1, rng, 0.08, 1)));
const saltStore: Draw = (rng) => [...saltGround(rng), ...leanTo(rng, -0.7, 1.3, 0.28, 0.48, 0.62, 0.26, SEAS, "driftB"), ...boards(-0.7, 0.28, 0.48, 0.62, 0.26),
  ...heap(-0.25, 0.3, 0.3, 0.44, "salt", rng), ...heap(0.28, 0.34, 0.26, 0.34, "salt", rng), ...sack(0.68, 0.42, 0, "clothB", rng, 1.2), ...sack(0.7, 0.18, 0, "clothB", rng), ...sack(0.69, 0.3, 0.22, "block", rng),
  ...sack(-0.6, -0.4, 0, "clothB", rng, 1.2), ...sack(-0.34, -0.48, 0, "clothB", rng), ...sack(-0.46, -0.42, 0.22, "clothB", rng), ...barrel(0.12, -0.46, 0, 1.1), ...barrel(0.42, -0.4, 0, 1), ...barrel(0.27, -0.44, 0.3, 0.9),
  rod([0.66, -0.62, 0], [0.56, -0.3, 0.6], 0.018, 0.018, "driftB", 5), box("drift", 0.2, 0.05, 0.1, 0.66, -0.62, 0), ...lamp(-0.76, -0.66, "driftB"), ...tuft(0.82, -0.82, rng)];
const saltDrift: Draw = (rng) => {
  const out = [...saltGround(rng), ...leanTo(rng, -0.75, 1.3, 0.3, 0.5, 0.62, 0.26, SEAS, "driftB"), ...boards(-0.75, 0.3, 0.5, 0.62, 0.26)];
  // the stack of bleached wood under the roof
  for (let row = 0; row < 4; row++) for (let n = 0; n < 5 - row; n++) { const x = -0.18 + n * 0.19 + row * 0.095, z = 0.09 + row * 0.14; out.push(rod([x, 0.05, z], [x, 0.62, z], 0.085, 0.08, (n + row) % 2 ? "drift" : "plank", 7), rod([x, 0.05, z], [x, 0.035, z], 0.055, 0.055, "salt", 7)); }
  // great roots set up to dry, the sawing horse and its log
  for (const [x, y, h] of [[0.66, -0.38, 1.0], [0.36, -0.68, 0.7]]) out.push(rod([x, y, 0], [x + 0.06, y, h], 0.09, 0.035, "drift", 7), rod([x + 0.02, y, h * 0.45], [x - 0.22, y - 0.04, h * 0.85], 0.045, 0.015, "drift", 6), rod([x + 0.04, y, h * 0.65], [x + 0.25, y, h * 0.95], 0.035, 0.012, "driftB", 5), cyl("driftB", 0.15, 0.08, x, y, 0, 8, 0.09));
  out.push(...[-0.66, -0.3].flatMap((x) => [rod([x - 0.09, -0.56, 0], [x + 0.09, -0.38, 0.28], 0.026, 0.026, "driftB", 5), rod([x + 0.09, -0.56, 0], [x - 0.09, -0.38, 0.28], 0.026, 0.026, "driftB", 5)]),
    rod([-0.84, -0.47, 0.28], [-0.14, -0.47, 0.28], 0.085, 0.075, "drift", 8), box("iron", 0.34, 0.012, 0.1, -0.46, -0.47, 0.38, 0.5), ...barrel(-0.8, -0.05, 0, 1), ...driftwood(-0.1, -0.8, 0.06, 0.2, 0.6, rng), ...tuft(-0.84, -0.84, rng));
  return out;
};
/** Where brine is boiled: flat pans on a stone hearth. */
const saltBoil: Draw = (rng) => {
  const out = [...saltGround(rng), ...leanTo(rng, -0.6, 1.3, 0.32, 0.46, 0.66, 0.24, SEAS, "driftB"), ...boards(-0.6, 0.32, 0.46, 0.66, 0.24)];
  for (const x of [-0.24, 0.36]) out.push(box("stoneB", 0.5, 0.44, 0.16, x, 0.28, 0), box("dark", 0.18, 0.02, 0.09, x, 0.055, 0.02), box("flame", 0.1, 0.02, 0.06, x, 0.045, 0.02), box("iron", 0.54, 0.48, 0.06, x, 0.28, 0.16), box("salt", 0.46, 0.4, 0.015, x, 0.28, 0.215), ...heap(x, 0.28, 0.14, 0.11, "salt", rng, 0.22));
  out.push(box("stone", 0.2, 0.2, 1.3, 0.78, 0.6, 0), box("tar", 0.26, 0.26, 0.06, 0.78, 0.6, 1.3), ...[0, 1, 2].map((i) => rock(i % 2 ? "salt" : "saltB", 0.78 + i * 0.08, 0.6, 1.5 + i * 0.18, 0.09 + i * 0.03, 0.09 + i * 0.03, 0.07 + i * 0.02, rng, 0.1, 1)));
  out.push(...heap(-0.45, -0.48, 0.24, 0.26, "salt", rng), ...barrel(0.15, -0.5, 0, 1, "driftB", "brine"), ...barrel(-0.05, -0.66, 0, 0.8, "driftB", "brine"), ...pile(0.55, -0.5, 0.4, "x", 3, 0.06), rod([-0.75, -0.7, 0], [-0.62, -0.2, 0.5], 0.016, 0.016, "driftB", 5), box("iron", 0.1, 0.1, 0.03, -0.62, -0.2, 0.5), ...tuft(0.84, -0.84, rng));
  return out;
};
/** The salt pans: shallow basins between low walls, crusts, little heaps, a sluice fed by a little wheel, a barrow. */
const saltPans: Draw = (rng) => {
  const out = saltGround(rng);
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    const x = i * 0.46, y = j * 0.46, dry = i === j;
    out.push(box(dry ? "saltB" : "brine", 0.82, 0.82, 0.02, x, y, 0));
    for (let n = 0; n < 6; n++) out.push(flat("salt", 0.05 + rng() * 0.08, 0.024 + n * 0.0002, 0.003, 7, x + (rng() - 0.5) * 0.6, y + (rng() - 0.5) * 0.6));
    if (dry) for (let n = 0; n < 4; n++) out.push(...heap(x + ((n % 2) - 0.5) * 0.36, y + (Math.floor(n / 2) - 0.5) * 0.36, 0.13, 0.19, "salt", rng, 0.02));
  }
  for (const v of [-0.91, 0, 0.91]) out.push(box("driftB", 0.07, 1.89, 0.075, v, 0, 0), box("driftB", 1.89, 0.07, 0.075, 0, v, 0));
  for (const x of [-0.91, -0.45, 0, 0.45, 0.91]) for (const y of [-0.91, 0.91]) out.push(rod([x, y, 0], [x, y, 0.15], 0.032, 0.026, "drift", 6), rod([y, x, 0], [y, x, 0.15], 0.032, 0.026, "drift", 6));
  // the sluice and its wheel
  out.push(box("plankB", 0.1, 0.86, 0.04, -0.46, 0.46, 0.16), box("brine", 0.05, 0.86, 0.015, -0.46, 0.46, 0.2), ...[0.1, 0.8].map((y) => rod([-0.46, y, 0], [-0.46, y, 0.17], 0.02, 0.02, "driftB", 5)));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; out.push(rod([-0.46, 0.93, 0.36], [-0.46 + Math.cos(a) * 0.3, 0.93, 0.36 + Math.sin(a) * 0.3], 0.018, 0.018, "driftB", 4), box("salt", 0.1, 0.03, 0.08, -0.46 + Math.cos(a) * 0.3, 0.93, 0.32 + Math.sin(a) * 0.3)); }
  out.push(rod([-0.46, 0.97, 0], [-0.46, 0.93, 0.36], 0.04, 0.035, "driftB", 6));
  // the barrow and the rake
  out.push(box("plank", 0.34, 0.24, 0.13, 0.46, 0.02, 0.14), rock("salt", 0.46, 0.02, 0.29, 0.15, 0.1, 0.08, rng, 0.2, 1), rod([0.29, -0.07, 0.06], [0.29, 0.11, 0.06], 0.075, 0.075, "driftB", 10), rod([0.6, -0.06, 0.2], [0.84, -0.08, 0.24], 0.016, 0.016, "driftB", 5), rod([0.6, 0.1, 0.2], [0.84, 0.12, 0.24], 0.016, 0.016, "driftB", 5));
  out.push(rod([-0.8, -0.3, 0.06], [-0.1, -0.75, 0.36], 0.018, 0.018, "drift", 5), box("drift", 0.06, 0.3, 0.07, -0.8, -0.3, 0.04, 0.6));
  return out;
};
/** The strand: a boat keel up on its trestles, a net drying, driftwood, rocks and marram. */
const saltBeach: Draw = (rng) => {
  const out = [...saltGround(rng), flat("brine", 0.55, 0.014, 0.006, 12, -0.45, -0.45), flat("salt", 0.6, 0.012, 0.004, 14, -0.44, -0.44)];
  const n = 8, at = (i: number, k: number): Vec3 => {
    const t = i / 4 - 1, w = 0.27 * Math.max(0.05, Math.sqrt(1 - t * t * 0.95)), a = (k / 6) * Math.PI;
    return [-0.3 + t * 0.62, 0.4 - Math.cos(a) * w, 0.18 + Math.sin(a) * w * 0.9];
  };
  for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) out.push(...face(k === 0 || k === 5 ? "salt" : k % 2 ? "seaD" : "seaB", [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], 0.03));
  for (let i = 0; i < n; i++) out.push(rod(at(i, 3), at(i + 1, 3), 0.03, 0.03, "plankC", 5), rod(at(i, 0), at(i + 1, 0), 0.022, 0.022, "driftB", 4));
  for (const x of [-0.62, 0.02]) out.push(box("driftB", 0.09, 0.66, 0.06, x, 0.4, 0.12), box("drift", 0.07, 0.07, 0.13, x, 0.18, 0), box("drift", 0.07, 0.07, 0.13, x, 0.62, 0));
  // the net on its poles
  for (const x of [0.12, 0.86]) out.push(rod([x, -0.3, 0], [x, -0.3, 0.6], 0.026, 0.022, "driftB", 6));
  out.push(rod([0.12, -0.3, 0.57], [0.86, -0.3, 0.57], 0.014, 0.014, "drift", 5));
  for (let i = 0; i <= 7; i++) out.push(rod([0.15 + i * 0.1, -0.3, 0.57], [0.18 + i * 0.096, -0.38, 0.12], 0.006, 0.006, "rope", 4));
  for (let i = 0; i < 4; i++) out.push(rod([0.14, -0.32 - i * 0.018, 0.48 - i * 0.11], [0.84, -0.32 - i * 0.018, 0.48 - i * 0.11], 0.006, 0.006, "rope", 4), rock(i % 2 ? "seaC" : "clothC", 0.25 + i * 0.17, -0.36, 0.45 - i * 0.09, 0.045, 0.04, 0.045, rng, 0.05, 1));
  for (const [x, y, a] of [[0.3, -0.64, 0.3], [-0.2, -0.78, 0.1], [0.66, -0.66, -0.7]]) out.push(...driftwood(x, y, 0.07, a, 0.6, rng));
  for (const [x, y, r] of [[-0.82, -0.12, 0.13], [-0.68, -0.02, 0.08], [0.82, 0.14, 0.1]]) out.push(rock("stoneB", x, y, r * 0.5, r, r, r * 0.7, rng, 0.3, 1));
  out.push(...tuft(0.62, 0.68, rng, 16), ...tuft(0.84, 0.42, rng), ...tuft(-0.8, 0.82, rng, 12), ...barrel(0.34, 0.78, 0, 0.9, "driftB", "brine"));
  return out;
};
const saltWalk: Draw = (rng) => {
  const out = [...saltGround(rng), ...[...Array(11)].map((_, i) => box(pick(rng, ["plank", "plankC", "plankB"]), 0.66, 0.165, 0.045, 0, -0.9 + i * 0.18, 0.02))];
  for (const x of [-0.34, 0.34]) {
    for (const y of [-0.92, -0.31, 0.31, 0.92]) out.push(rod([x, y, 0], [x, y, 0.3], 0.042, 0.036, "driftB", 7), cyl("salt", 0.045, 0.04, x, y, 0.3, 7, 0.02));
    for (const y of [-0.92, -0.31, 0.31]) out.push(rod([x, y, 0.26], [x, y + 0.31, 0.19], 0.012, 0.012, "rope", 4), rod([x, y + 0.31, 0.19], [x, y + 0.61, 0.26], 0.012, 0.012, "rope", 4));
  }
  out.push(...fishRack(-0.66, -0.2, rng), ...barrel(0.6, 0.45, 0), ...barrel(0.74, 0.22, 0, 0.9), ...barrel(0.66, 0.34, 0.28, 0.85), ...heap(0.66, -0.52, 0.26, 0.34, "salt", rng), ...sack(0.52, -0.8, 0, "clothB", rng), ...sack(0.76, -0.82, 0, "block", rng),
    ...lamp(-0.66, 0.5, "driftB"), ...driftwood(-0.66, -0.68, 0.07, 0.4, 0.5, rng), ...tuft(-0.72, 0.82, rng, 14), ...tuft(0.76, 0.8, rng));
  return out;
};
const saltFire: Draw = (rng) => {
  const out = [...saltGround(rng), flat("strandB", 0.72, 0.013, 0.004, 16), ...Array.from({ length: 12 }, (_, i) => rock(i % 2 ? "stone" : "stoneB", Math.cos(i * 0.524) * 0.34, Math.sin(i * 0.524) * 0.34, 0.05, 0.08, 0.08, 0.06, rng, 0.3, 0)), ...fire(0, 0, 0.02, rng), ...fire(0.06, 0.05, 0.1, rng)];
  // three tall poles of driftwood and the great kettle of copper
  for (const a of [0.5, 2.6, 4.7]) out.push(rod([Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0], [-Math.cos(a) * 0.06, -Math.sin(a) * 0.06, 1.18], 0.034, 0.026, "driftB", 6));
  out.push(rod([0, 0, 1.08], [0, 0, 0.66], 0.01, 0.01, "iron", 4), cyl("copper", 0.13, 0.24, 0, 0, 0.42, 12, 0.19), cyl("iron", 0.2, 0.035, 0, 0, 0.64, 12), cyl("brine", 0.17, 0.012, 0, 0, 0.675, 12), ...[0, 1, 2].map((i) => rock("salt", i * 0.06, i * 0.04, 0.82 + i * 0.16, 0.07 + i * 0.02, 0.07 + i * 0.02, 0.06, rng, 0.15, 1)));
  out.push(...driftwood(-0.66, 0, 0.13, Math.PI / 2, 0.8, rng), ...driftwood(0.02, 0.66, 0.13, 0, 0.8, rng), ...driftwood(0.68, -0.05, 0.13, 1.7, 0.75, rng));
  out.push(...fishRack(0.52, 0.8, rng), ...fishRack(-0.46, 0.84, rng), ...barrel(-0.82, -0.5, 0, 0.9), ...barrel(-0.66, -0.7, 0, 0.75), ...sack(0.74, -0.68, 0, "clothB", rng), ...lamp(0.4, -0.82, "driftB"), ...tuft(0.86, 0.4, rng), ...tuft(-0.2, -0.86, rng));
  return out;
};

// ---------- dune nomads ----------

const duneGround = (rng: Rng): Primitive[] => ground(rng, "sand", ["sandB", "sand", "sandC", "sandC"]);
const rug = (x: number, y: number, w: number, d: number, a: string, b: string): Primitive[] => [box(a, w, d, 0.015, x, y, 0.004), box(b, w * 0.72, d * 0.72, 0.006, x, y, 0.019), box(a, w * 0.4, d * 0.4, 0.004, x, y, 0.025)];
/** Pack loads: bales tied with rope, rolled cloth on top. */
const bale = (x: number, y: number, z: number, role: string): Primitive[] => [box(role, 0.3, 0.22, 0.2, x, y, z), box("rope", 0.03, 0.235, 0.215, x - 0.07, y, z), box("rope", 0.03, 0.235, 0.215, x + 0.07, y, z)];
/** A nomads' stall: a back of mud brick, a pitched striped cloth on four poles, its ridge along x past the house side. */
function stall(x0: number, x1: number, cy: number, w: number, z: number, h: number, roles: readonly [string, string]): Primitive[] {
  const out: Primitive[] = [], n = Math.round((x1 - x0) / 0.2), dx = (x1 - x0) / n, y = cy + w - 0.1;
  for (let k = 0; k < 4; k++) for (let i = 0; i < 6; i++) out.push(box(BRICKS[(i + k) % 3], 0.245, 0.1, 0.125, x0 + 0.2 + i * 0.255 + (k % 2) * 0.05, y, k * 0.13));
  for (let i = 0; i < n; i++) {
    const a = x0 + i * dx, b = a + dx, role = roles[i % 2];
    for (const k of [-1, 1]) {
      out.push(...face(role, [[a, cy + k * w, z], [b, cy + k * w, z], [b, cy + k * w * 0.45, z + h * 0.42], [a, cy + k * w * 0.45, z + h * 0.42]], 0.035), ...face(role, [[a, cy + k * w * 0.45, z + h * 0.42], [b, cy + k * w * 0.45, z + h * 0.42], [b, cy, z + h], [a, cy, z + h]], 0.035));
      out.push(...face(roles[(i + 1) % 2], [[a, cy + k * w, z], [b, cy + k * w, z], [(a + b) / 2, cy + k * w * 1.02, z - 0.1]], 0.015));
    }
  }
  const x = x0 + 0.04;
  out.push(...face("indigo", [[x, cy - w, z], [x, cy + w, z], [x, cy + w * 0.45, z + h * 0.42], [x, cy, z + h], [x, cy - w * 0.45, z + h * 0.42]], 0.03));
  out.push(rod([x0 - 0.02, cy, z + h + 0.02], [x1, cy, z + h + 0.02], 0.028, 0.028, "hide", 6));
  for (const k of [-1, 1]) out.push(rod([x0, cy + k * w, z], [x1, cy + k * w, z], 0.02, 0.02, "indigo", 4));
  for (const u of [x0 + 0.05, 0.72]) for (const k of [-1, 1]) out.push(rod([u, cy + k * (w - 0.05), 0], [u, cy + k * (w - 0.05), z + 0.04], 0.033, 0.028, "hide", 6), rock("clothC", u, cy + k * (w - 0.05), z + 0.08, 0.04, 0.04, 0.05, () => 0.5, 0, 0));
  out.push(rod([x0 + 0.05, cy, 0], [x0 + 0.05, cy, z + h + 0.22], 0.028, 0.02, "hide", 6), ...face("cloth", [[x0 + 0.07, cy, z + h + 0.21], [x0 + 0.36, cy, z + h + 0.15], [x0 + 0.07, cy, z + h + 0.09]]));
  return out;
}
/** A young date palm. */
function palm(x: number, y: number, h: number, rng: Rng): Primitive[] {
  const top: Vec3 = [x + 0.06, y, h], out: Primitive[] = [rod([x, y, 0], top, 0.065, 0.038, "hide", 7)];
  for (let i = 1; i < 6; i++) out.push(cyl("brickB", 0.072 - i * 0.005, 0.03, x + 0.01 * i, y, (h * i) / 6, 7));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rng() * 0.4, mid: Vec3 = [top[0] + Math.cos(a) * 0.22, y + Math.sin(a) * 0.22, h + 0.09], end: Vec3 = [top[0] + Math.cos(a) * 0.46, y + Math.sin(a) * 0.46, h - 0.1], sx = -Math.sin(a) * 0.08, sy = Math.cos(a) * 0.08;
    out.push(...face("palm", [top, [mid[0] + sx, mid[1] + sy, mid[2]], end, [mid[0] - sx, mid[1] - sy, mid[2]]], 0.015), rod(top, mid, 0.012, 0.01, "marram", 4));
  }
  for (const k of [-1, 1]) out.push(rock("clothC", top[0] + k * 0.06, y - 0.04, h - 0.06, 0.04, 0.04, 0.05, rng, 0.1, 1));
  return out;
}
const duneLoads: Draw = (rng) => [...duneGround(rng), ...stall(-0.78, 1.3, 0.22, 0.54, 0.6, 0.34, ["indigo", "clothB"]), ...rug(-0.1, -0.05, 1.3, 0.85, "cloth", "clothC"),
  ...bale(-0.45, 0.35, 0, "hide"), ...bale(-0.1, 0.38, 0, "clothC"), ...bale(-0.3, 0.36, 0.2, "cloth"), ...bale(0.34, 0.32, 0, "hide"), ...bale(0.66, 0.34, 0, "clothC"), ...bale(0.5, 0.33, 0.2, "indigo"),
  rod([-0.45, 0.02, 0.09], [0.2, 0.02, 0.09], 0.09, 0.09, "clothB", 9), rod([-0.4, -0.16, 0.08], [0.15, -0.14, 0.08], 0.08, 0.08, "cloth", 9), ...jar(0.3, -0.58, 0, 1), ...jar(0.56, -0.5, 0, 0.8, "brickB"), ...jar(0.74, -0.68, 0, 1.15), ...sack(-0.6, -0.55, 0, "hide", rng, 1.1), ...sack(-0.34, -0.66, 0, "clothB", rng), ...lamp(-0.8, -0.72, "hide")];
const duneSacks: Draw = (rng) => [...duneGround(rng), ...stall(-0.74, 1.3, 0.24, 0.52, 0.62, 0.32, ["cloth", "clothB"]),
  ...heap(-0.35, 0.28, 0.34, 0.42, "sandB", rng), ...[[0.16, 0.42], [0.4, 0.28], [0.16, 0.12], [0.66, 0.4], [0.66, 0.12]].flatMap(([x, y]) => sack(x, y, 0, "hide", rng, 1.15)), ...sack(0.26, 0.28, 0.26, "clothB", rng), ...sack(0.62, 0.27, 0.26, "clothB", rng),
  cyl("rope", 0.12, 0.14, -0.55, -0.5, 0, 10, 0.17), cyl("sandC", 0.15, 0.03, -0.55, -0.5, 0.13, 10), cyl("rope", 0.1, 0.12, -0.24, -0.62, 0, 10, 0.14), cyl("sandC", 0.12, 0.03, -0.24, -0.62, 0.11, 10), ...bale(0.3, -0.55, 0, "clothC"),
  // the steelyard on its tripod
  ...[0, 2.1, 4.2].map((a) => rod([0.7 + Math.cos(a) * 0.17, -0.62 + Math.sin(a) * 0.17, 0], [0.7, -0.62, 0.6], 0.018, 0.016, "hide", 5)), rod([0.52, -0.62, 0.6], [0.88, -0.62, 0.6], 0.012, 0.012, "iron", 4), ...[0.54, 0.86].flatMap((x) => [rod([x, -0.62, 0.6], [x, -0.62, 0.36], 0.006, 0.006, "rope", 4), cyl("copper", 0.08, 0.025, x, -0.62, 0.34, 9)])];
const duneBricks: Draw = (rng) => {
  const out = [...duneGround(rng), ...stall(-0.72, 1.3, 0.34, 0.48, 0.6, 0.32, ["clothC", "clothB"]), ...blocksOf(-0.1, 0.42, 5, 3, ["brick", "brickB", "brickC"], rng), ...blocksOf(0.66, 0.2, 2, 2, ["brickC", "brick"], rng)];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) out.push(box(pick(rng, ["brick", "brickC"]), 0.19, 0.12, 0.07, -0.66 + i * 0.24, -0.72 + j * 0.19, 0), box("brickB", 0.13, 0.015, 0.008, -0.66 + i * 0.24, -0.72 + j * 0.19, 0.07));
  // the mould, the trough of mud and the shovel
  out.push(box("hide", 0.36, 0.28, 0.09, 0.66, -0.52, 0), box("brickB", 0.3, 0.22, 0.015, 0.66, -0.52, 0.09), box("water", 0.1, 0.09, 0.005, 0.7, -0.5, 0.105), rod([0.56, -0.78, 0.03], [0.8, -0.5, 0.34], 0.016, 0.016, "hide", 5), box("iron", 0.12, 0.09, 0.02, 0.55, -0.79, 0.02, 0.85), ...jar(-0.84, -0.4, 0, 0.9));
  return out;
};
/** The quarry: an outcrop cut in steps, squared blocks on rollers, the sheer legs lifting one. */
const duneQuarry: Draw = (rng) => {
  const out = duneGround(rng);
  // the face of the quarry: tall benches of warm rock in bands
  for (const [x, y, w, d, z] of [[-0.56, 0.68, 0.76, 0.5, 1.2], [0.14, 0.72, 0.62, 0.42, 0.86], [0.68, 0.68, 0.46, 0.48, 0.5], [-0.66, 0.26, 0.56, 0.34, 0.62], [-0.68, -0.08, 0.5, 0.3, 0.28]]) {
    out.push(box("brickC", w, d, z, x, y, 0), box("sandC", w - 0.04, d - 0.04, 0.04, x, y, z));
    for (let v = 0.2; v < z - 0.05; v += 0.24) out.push(box(Math.round(v * 10) % 4 ? "brick" : "brickB", w + 0.012, d + 0.012, 0.07, x, y, v));
  }
  for (const [x, y, z] of [[-0.72, 0.72, 1.3], [0.2, 0.82, 0.96], [0.8, 0.42, 0.1]]) out.push(rock("sandC", x, y, z, 0.2, 0.16, 0.14, rng, 0.3, 0));
  for (const y of [-0.64, -0.4, -0.16]) out.push(rod([-0.74, y, 0.05], [-0.14, y, 0.05], 0.05, 0.05, "hide", 8));
  out.push(box("sandC", 0.44, 0.6, 0.3, -0.45, -0.4, 0.1), box("cloth", 0.46, 0.05, 0.02, -0.45, -0.5, 0.39), rod([-0.45, -0.1, 0.25], [-0.05, 0.02, 0.06], 0.012, 0.012, "rope", 4), ...blocksOf(0.56, -0.66, 3, 3, ["sandC", "block"], rng));
  // the sheer legs and the block on the hook, the hauler's shade
  for (const [x, y] of [[-0.02, -0.2], [0.72, -0.2], [0.35, 0.34]]) out.push(rod([x, y, 0], [0.35, -0.04, 1.4], 0.045, 0.034, "hide", 6));
  out.push(rod([0.28, -0.04, 1.32], [0.42, -0.04, 1.32], 0.085, 0.085, "brickB", 10), rod([0.35, -0.06, 1.3], [0.35, -0.1, 0.66], 0.012, 0.012, "rope", 4), box("sandC", 0.36, 0.3, 0.26, 0.35, -0.1, 0.4), box("rope", 0.04, 0.32, 0.27, 0.35, -0.1, 0.4), ...pennant(0.35, -0.04, 1.4, 0.3, "hide", "indigo"), ...jar(0.1, -0.74, 0, 0.75), box("iron", 0.14, 0.09, 0.09, -0.1, -0.64, 0.02), rod([-0.1, -0.64, 0.08], [0.02, -0.42, 0.04], 0.016, 0.016, "hide", 5));
  return out;
};
const dunePit: Draw = (rng) => {
  const out = [...duneGround(rng), ...heap(-0.52, 0.52, 0.44, 0.52, "sandB", rng), ...heap(0.56, 0.56, 0.34, 0.36, "clothC", rng), ...heap(0.66, -0.3, 0.26, 0.26, "sandC", rng)];
  // the timbered pit, its ladder and windlass
  out.push(box("dark", 0.5, 0.42, 0.012, 0.06, 0.12, 0.012), ...[-1, 1].flatMap((k) => [box("hide", 0.62, 0.07, 0.09, 0.06, 0.12 + k * 0.245, 0), box("hide", 0.07, 0.5, 0.09, 0.06 + k * 0.28, 0.12, 0)]));
  for (const k of [-0.08, 0.08]) out.push(rod([-0.08 + k, 0.02, 0.01], [-0.08 + k, -0.06, 0.34], 0.015, 0.015, "brickB", 5));
  for (let i = 0; i < 3; i++) out.push(rod([-0.16, -0.005 - i * 0.022, 0.08 + i * 0.09], [0, -0.005 - i * 0.022, 0.08 + i * 0.09], 0.01, 0.01, "brickB", 4));
  for (const x of [-0.24, 0.38]) out.push(rod([x, 0.12, 0], [x, 0.12, 0.62], 0.035, 0.03, "hide", 6));
  out.push(rod([-0.24, 0.12, 0.58], [0.46, 0.12, 0.58], 0.04, 0.04, "brickB", 8), rod([0.46, 0.12, 0.58], [0.46, 0.12, 0.44], 0.012, 0.012, "iron", 4), rod([0.14, 0.12, 0.56], [0.14, 0.12, 0.28], 0.008, 0.008, "rope", 4), cyl("rope", 0.06, 0.1, 0.14, 0.12, 0.19, 9, 0.085), cyl("sandC", 0.075, 0.02, 0.14, 0.12, 0.28, 9));
  // the sieve and the sledge of sacks
  for (const x of [0.24, 0.6]) out.push(beam("hide", [x, -0.76, 0], [x, -0.46, 0.42], 0.045));
  for (let i = 0; i < 5; i++) out.push(beam("rope", [0.24, -0.72 + i * 0.06, 0.06 + i * 0.084], [0.6, -0.72 + i * 0.06, 0.06 + i * 0.084], 0.018));
  out.push(...heap(0.42, -0.54, 0.2, 0.16, "sandC", rng), box("hide", 0.6, 0.34, 0.05, -0.52, -0.56, 0.05), ...[-1, 1].map((k) => rod([-0.86, -0.56 + k * 0.18, 0.03], [-0.18, -0.56 + k * 0.18, 0.03], 0.028, 0.028, "brickB", 6)), ...sack(-0.66, -0.56, 0.1, "clothB", rng), ...sack(-0.42, -0.56, 0.1, "hide", rng), ...sack(-0.54, -0.56, 0.3, "block", rng), rod([-0.2, -0.56, 0.08], [0.06, -0.62, 0.02], 0.009, 0.009, "rope", 4), ...jar(-0.84, -0.1, 0, 0.9));
  return out;
};
const duneWell: Draw = (rng) => {
  const out = [...duneGround(rng), flat("block", 0.56, 0.02, 0.014, 12, 0, 0.3), cyl("brickB", 0.34, 0.26, 0, 0.3, 0, 12), ...Array.from({ length: 12 }, (_, i) => box(i % 2 ? "brick" : "brickC", 0.19, 0.09, 0.07, Math.cos(i * 0.524) * 0.32, 0.3 + Math.sin(i * 0.524) * 0.32, 0.25, i * 0.524 + Math.PI / 2)), cyl("water", 0.26, 0.01, 0, 0.3, 0.29, 12)];
  // its little tent roof on four posts
  for (const x of [-0.4, 0.4]) for (const y of [-0.1, 0.7]) out.push(rod([x, y, 0], [x, y, 0.8], 0.032, 0.028, "hide", 6));
  const c: Vec3 = [0, 0.3, 1.18], ring: Vec3[] = [[-0.52, -0.22, 0.78], [0, -0.22, 0.78], [0.52, -0.22, 0.78], [0.52, 0.3, 0.78], [0.52, 0.82, 0.78], [0, 0.82, 0.78], [-0.52, 0.82, 0.78], [-0.52, 0.3, 0.78]];
  ring.forEach((a, i) => { const b = ring[(i + 1) % 8]; out.push(...face(i % 2 ? "clothB" : "indigo", [a, b, c]), rod(a, b, 0.022, 0.022, "indigo", 4), rod(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.69], 0.006, 0.02, "clothC", 4)); });
  out.push(rod(c, [0, 0.3, 1.4], 0.018, 0.012, "hide", 5), rock("clothC", 0, 0.3, 1.42, 0.05, 0.05, 0.06, rng, 0.05, 1), rod([-0.4, 0.3, 0.7], [0.4, 0.3, 0.7], 0.024, 0.024, "hide", 6), rod([0.05, 0.3, 0.7], [0.05, 0.3, 0.42], 0.008, 0.008, "rope", 4), cyl("hide", 0.06, 0.09, 0.05, 0.3, 0.34, 8, 0.075),
    box("blockB", 0.62, 0.2, 0.13, -0.4, -0.46, 0), box("water", 0.54, 0.13, 0.008, -0.4, -0.46, 0.13), ...rug(0.24, -0.62, 0.5, 0.42, "indigo", "clothB"), ...jar(0.45, -0.3, 0, 1.1), ...jar(0.68, -0.46, 0, 0.9, "brickB"), ...jar(0.26, -0.62, 0.02, 0.8, "clothC"), ...bale(0.66, -0.76, 0, "clothC"), ...palm(-0.72, 0.66, 1.15, rng), ...lamp(0.74, 0.3, "hide"));
  return out;
};
const duneFire: Draw = (rng) => {
  const out = [...duneGround(rng), ...rug(-0.58, 0, 0.42, 0.9, "cloth", "clothC"), ...rug(0.58, 0, 0.42, 0.9, "indigo", "clothB"), ...rug(0, 0.62, 0.7, 0.4, "clothC", "cloth"), ...fire(0, 0, 0.02, rng)];
  for (const [x, y, r] of [[-0.64, 0.2, "clothB"], [-0.66, -0.2, "indigo"], [0.64, -0.16, "cloth"], [0.66, 0.24, "clothC"], [0.12, 0.68, "indigo"], [-0.2, 0.68, "clothB"]] as const) out.push(rock(r, x, y, 0.09, 0.14, 0.12, 0.07, rng, 0.1, 1));
  // the wind screen of striped cloth, the tea on its low table, a palm
  for (let i = 0; i < 6; i++) out.push(...face(i % 2 ? "clothB" : "cloth", [[-0.72 + i * 0.22, 0.9, 0.06], [-0.5 + i * 0.22, 0.9, 0.06], [-0.5 + i * 0.22, 0.9, 0.48], [-0.72 + i * 0.22, 0.9, 0.48]], 0.02));
  for (let i = 0; i <= 3; i++) out.push(rod([-0.72 + i * 0.44, 0.91, 0], [-0.72 + i * 0.44, 0.91, 0.58], 0.022, 0.018, "hide", 5), rock("indigo", -0.72 + i * 0.44, 0.91, 0.6, 0.03, 0.03, 0.035, rng, 0.05, 0));
  out.push(cyl("hide", 0.04, 0.1, 0.34, -0.5, 0, 8), cyl("block", 0.17, 0.025, 0.34, -0.5, 0.1, 10), cyl("copper", 0.07, 0.1, 0.34, -0.5, 0.125, 9, 0.04), rod([0.36, -0.52, 0.2], [0.45, -0.58, 0.27], 0.012, 0.007, "copper", 5), cyl("copper", 0.025, 0.04, 0.23, -0.47, 0.125, 7), cyl("copper", 0.025, 0.04, 0.4, -0.4, 0.125, 7),
    ...jar(-0.5, -0.66, 0, 0.9), ...jar(-0.72, -0.62, 0, 0.7, "brickB"), ...lamp(0.74, -0.66, "hide"), ...palm(0.8, 0.7, 0.95, rng));
  return out;
};

/** Every block of the outposts. */
export const OUTPOST_BLOCKS: Readonly<Record<string, Draw>> = {
  reedClay, reedSheaves, reedWood, reedPit, reedJetty, reedWalk, reedFire,
  forestLogs, forestResin, forestSaw, forestCut, forestTaps, forestYard, forestFire,
  saltStore, saltDrift, saltBoil, saltPans, saltBeach, saltWalk, saltFire,
  duneLoads, duneSacks, duneBricks, duneQuarry, dunePit, duneWell, duneFire,
  ...LATE_BLOCKS,
  ...MINE_BLOCKS,
};

// ---------- what makes a people ----------

export interface OutpostStyle {
  turret: Draw;
  /** The ground of one tile: its colour, its spots, what lies on open ground (`roll` from 0 to 1), a way or the square. */
  soil: string;
  spots: readonly string[];
  open(rng: Rng, roll: number, spot: () => number): Primitive[];
  way(rng: Rng, square: boolean, spot: () => number, alongX: boolean): Primitive[];
  /** A stretch of fence along x from x0 to x1 at y = 0, any length. */
  fence(rng: Rng, x0: number, x1: number): Primitive[];
  /** The post where the fence turns, outward or inward. */
  post: Draw;
  /** The gate, two tiles wide about (0, 0). */
  gate: Draw;
}

/** A tile of the quarter about (0, 0): open ground with a thing now and then, a way, or the paving of the square. */
export function outpostGround(style: OutpostStyle, what: "open" | "path" | "square", rng: Rng, alongX = false): Primitive[] {
  const out: Primitive[] = [box(style.soil, 1, 1, 0.02, 0, 0, -0.014)];
  const spot = () => (rng() - 0.5) * 0.7;
  for (let i = 0; i < 5; i++) out.push(flat(pick(rng, style.spots), 0.06 + rng() * 0.11, 0.007 + i * 0.0002, 0.003, 8, spot(), spot()));
  if (what === "open") out.push(...style.open(rng, rng(), spot));
  else out.push(...style.way(rng, what === "square", spot, alongX));
  return out;
}

/** Stakes side by side, `step` apart. */
function stakes(x0: number, x1: number, step: number, one: (x: number, i: number) => Primitive[]): Primitive[] {
  const n = Math.max(1, Math.round((x1 - x0) / step)), w = (x1 - x0) / n;
  return Array.from({ length: n }, (_, i) => one(x0 + (i + 0.5) * w, i)).flat();
}

// reed fishers


const REED_STYLE: OutpostStyle = {
  // a deck on stilts under the house, two steps down from its door
  // a lookout on tall stilts: a woven store between its legs, the railed deck, two roofs of reed
  turret(rng) {
    const out: Primitive[] = [];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod([i * 0.4, j * 0.4, 0], [i * 0.31, j * 0.31, 1.62], 0.065, 0.055, "greyD", 7), rod([i * 0.32, j * 0.32, 1.6], [i * 0.32, j * 0.32, 2.2], 0.038, 0.038, "greyD", 6));
    out.push(cyl("reedB", 0.29, 0.78, 0, 0, 0.3, 10, 0.31), ...[0.42, 0.68, 0.94].map((z) => cyl("reedD", 0.32, 0.045, 0, 0, z, 10)), box("dark", 0.17, 0.04, 0.3, 0, -0.3, 0.46), box("flameB", 0.1, 0.02, 0.2, 0, -0.32, 0.5), ...cone(["reed", "reedC"], 0, 0, 1.06, 0.38, 0.28, 10, "reedD"));
    for (const s of [-1, 1]) out.push(rod([-0.36, s * 0.36, 0.5], [0.32, s * 0.32, 1.45], 0.022, 0.022, "greyD", 5), rod([s * 0.36, -0.36, 0.5], [s * 0.32, 0.32, 1.45], 0.022, 0.022, "greyD", 5));
    out.push(...deck(-0.45, 0.45, -0.45, 0.45, rng, 1.66).filter((p) => p.shape === "box"), box("teal", 0.92, 0.92, 0.04, 0, 0, 1.58));
    for (const s of [-1, 1]) {
      out.push(rod([-0.4, s * 0.4, 1.95], [0.4, s * 0.4, 1.95], 0.035, 0.035, "reed", 6), rod([s * 0.4, -0.4, 1.95], [s * 0.4, 0.4, 1.95], 0.035, 0.035, "reed", 6));
      for (let i = 0; i < 5; i++) out.push(rod([-0.32 + i * 0.16, s * 0.4, 1.66], [-0.32 + i * 0.16, s * 0.4, 1.95], 0.018, 0.018, "reedB", 4), rod([s * 0.4, -0.32 + i * 0.16, 1.66], [s * 0.4, -0.32 + i * 0.16, 1.95], 0.018, 0.018, "reedB", 4));
    }
    out.push(cyl("reedB", 0.47, 0.18, 0, 0, 2.16, 10, 0.36), ...cone(["reed", "reedC"], 0, 0, 2.32, 0.47, 0.42, 10, "reedD"), cyl("reedB", 0.17, 0.18, 0, 0, 2.62, 9), ...cone(["reedC", "reed"], 0, 0, 2.78, 0.28, 0.36, 9, "reedD"), rod([0, 0, 3.1], [0, 0, 3.42], 0.018, 0.012, "greyD", 5), ...face("teal", [[0.02, 0, 3.4], [0.36, 0, 3.32], [0.02, 0, 3.23]]));
    return out;
  },
  soil: "mud",
  spots: ["mud", "mudB", "mudB", "reedGB"],
  open(rng, roll, spot) {
    if (roll < 0.12) return reeds(spot() * 0.6, spot() * 0.6, rng, 7, 0.4);
    return roll < 0.2 ? [flat("water", 0.3, 0.014, 0.008, 11, spot() * 0.4, spot() * 0.4), flat("waterB", 0.1, 0.025, 0.004, 9, 0, 0)] : [];
  },
  // planks on the mud, across the way
  way(rng, square, spot, alongX) {
    const planks = Array.from({ length: 6 }, (_, i) => box(pick(rng, ["grey", "grey", "greyB"]), square ? 0.99 : 0.82, 0.145, 0.04, square ? 0 : spot() * 0.06, -0.417 + i * 0.167, 0.01));
    return alongX && !square ? turned(planks, Math.PI / 2) : planks;
  },
  fence(rng, x0, x1) {
    const out = stakes(x0, x1, 1 / 12, (x) => [rod([x, 0, 0], [x + (rng() - 0.5) * 0.03, 0, 0.36 + rng() * 0.1], 0.03, 0.022, pick(rng, ["reed", "reedB", "reedC"]), 5)]);
    for (const z of [0.12, 0.3]) out.push(rod([x0, -0.025, z], [x1, -0.025, z], 0.018, 0.018, "reedD", 5), rod([x0, 0.025, z], [x1, 0.025, z], 0.018, 0.018, "reedD", 5));
    return out;
  },
  post: (rng) => column(0, 0, 0, 0.56, rng),
  gate(rng) {
    const out = [...REED_STYLE.fence(rng, -1, -0.72), ...REED_STYLE.fence(rng, 0.72, 1), ...column(-0.62, 0, 0, 1.15, rng), ...column(0.62, 0, 0, 1.15, rng)];
    const at = (i: number): Vec3 => [-0.62 * Math.cos((i / 8) * Math.PI), 0, 1.04 + 0.36 * Math.sin((i / 8) * Math.PI)];
    for (let i = 0; i < 8; i++) out.push(rod(at(i), at(i + 1), 0.06, 0.06, "reed", 7));
    out.push(box("teal", 0.42, 0.035, 0.36, 0, 0, 0.98), box("tealB", 0.42, 0.045, 0.06, 0, 0, 1.12));
    return out;
  },
};

// forest folk

const FOREST_STYLE: OutpostStyle = {
  turret: forestTurret,
  soil: "moss",
  spots: ["mossB", "mossB", "moss", "earth"],
  open(rng, roll, spot) {
    if (roll < 0.08) return stump(spot(), spot(), 0.11);
    if (roll < 0.16) return [rock("mossB", spot(), spot(), 0.05, 0.15, 0.12, 0.09, rng, 0.25, 1)];
    return roll < 0.22 ? log([-0.3, spot(), 0.08], [0.3, spot(), 0.08], 0.075) : [];
  },
  way(rng, square, spot) {
    const out: Primitive[] = [box("earth", 1, 1, 0.01, 0, 0, square ? 0.004 : 0.006)];
    if (square) {
      for (let i = 0; i < 9; i++) { const x = ((i % 3) - 1) * 0.33 + spot() * 0.08, y = (Math.floor(i / 3) - 1) * 0.33 + spot() * 0.08; out.push(cyl("cutB", 0.13, 0.02, x, y, 0.012, 9), cyl("cut", 0.085, 0.006, x, y, 0.032, 9)); }
    } else {
      // a continuous way of beaten earth, rounds of wood to step on
      for (let i = 0; i < 4; i++) out.push(flat("earthB", 0.1 + rng() * 0.08, 0.017 + i * 0.0002, 0.003, 8, spot(), spot()));
      for (let i = 0; i < 2; i++) out.push(cyl("cutB", 0.11, 0.02, (i - 0.5) * 0.3, -0.25 + i * 0.5, 0.018, 9), cyl("cut", 0.07, 0.006, (i - 0.5) * 0.3, -0.25 + i * 0.5, 0.038, 9));
    }
    return out;
  },
  fence: (rng, x0, x1) => stakes(x0, x1, 1 / 6, (x, i) => { const h = 0.38 + rng() * 0.09; return [cyl(i % 2 ? "log" : "logB", 0.075, h, x, 0, 0, 7), cyl("cut", 0.075, 0.11, x, 0, h, 7, 0.008)]; }),
  post: () => [cyl("logD", 0.12, 0.6, 0, 0, 0, 9, 0.1), cyl("cut", 0.1, 0.13, 0, 0, 0.6, 9, 0.01)],
  gate(rng) {
    const out = [...FOREST_STYLE.fence(rng, -1, -0.72), ...FOREST_STYLE.fence(rng, 0.72, 1)];
    for (const x of [-0.62, 0.62]) out.push(rod([x, 0, 0], [x, 0, 1.3], 0.11, 0.09, "logD", 9), cyl("cut", 0.09, 0.1, x, 0, 1.3, 9, 0.01));
    out.push(...log([-0.8, 0, 1.16], [0.8, 0, 1.16], 0.085), box("red", 0.34, 0.05, 0.3, 0, 0, 0.78), box("cut", 0.1, 0.07, 0.1, 0, 0, 0.88, 0, 0, Math.PI / 4));
    return out;
  },
};

// high miners

/** Courses of squared pieces along a side from s0 to s1, joints shifted every other course. */
function courses(at: (s: number, z: number) => Vec3, s0: number, s1: number, z0: number, z1: number, h: number, len: number, roles: readonly string[], seed: number, r: number): Primitive[] {
  const out: Primitive[] = [];
  for (let k = 0, z = z0; z < z1 - 0.02; k++, z += h) {
    for (let s = s0 - (k % 2 ? len / 2 : 0), i = 0; s < s1; s += len, i++) {
      const a = Math.max(s0, s), b = Math.min(s1, s + len - 0.022);
      if (b - a > 0.03) out.push(rod(at(a, z + h / 2), at(b, z + h / 2), r, r, roles[(i * 2 + k + seed) % roles.length], 4));
    }
  }
  return out;
}
const MINE_STYLE: OutpostStyle = {
  // the headframe over the shaft: stone collar, four legs under the wheels and their slate cap, the bucket on its rope
  turret() {
    const out: Primitive[] = [box("roughB", 0.94, 0.94, 0.14, 0, 0, 0), box("roughC", 0.8, 0.8, 0.14, 0, 0, 0.14), box("dark", 0.56, 0.56, 0.02, 0, 0, 0.28),
      ...courses((s, z) => [s, -0.41, z], -0.4, 0.4, 0.14, 0.28, 0.14, 0.2, ["rough", "roughB"], 0, 0.07)];
    const top = 1.95, w = (z: number) => 0.38 - (z - 0.28) / (top - 0.28) * 0.16;
    for (const i of [-1, 1]) for (const j of [-1, 1]) out.push(beam("timber", [i * w(0.28), j * w(0.28), 0.28], [i * w(top), j * w(top), top], 0.095));
    for (const [z0, z1] of [[0.34, 1.1], [1.1, top - 0.04]]) for (const s of [-1, 1]) out.push(beam("timberB", [-w(z1), s * w(z1), z1], [w(z1), s * w(z1), z1], 0.06), beam("timberB", [s * w(z1), -w(z1), z1], [s * w(z1), w(z1), z1], 0.06),
      beam("timberB", [-w(z0), s * w(z0), z0], [w(z1), s * w(z1), z1], 0.04), beam("timberB", [s * w(z0), w(z0), z0], [s * w(z1), -w(z1), z1], 0.04));
    out.push(box("timberB", 0.6, 0.6, 0.08, 0, 0, top));
    for (const y of [-0.11, 0.11]) {
      const at = (i: number): Vec3 => [Math.cos((i / 10) * Math.PI * 2) * 0.27, y, top + 0.36 + Math.sin((i / 10) * Math.PI * 2) * 0.27];
      for (let i = 0; i < 10; i++) out.push(rod(at(i), at(i + 1), 0.033, 0.033, "iron", 6));
      for (let i = 0; i < 5; i++) out.push(rod(at(i), at(i + 5), 0.015, 0.015, "iron", 4));
    }
    out.push(rod([0, -0.16, top + 0.36], [0, 0.16, top + 0.36], 0.045, 0.045, "copper", 8), ...[-1, 1].flatMap((i) => [-1, 1].map((j) => rod([i * 0.29, j * 0.26, top], [i * 0.33, j * 0.3, top + 0.74], 0.028, 0.028, "timber", 4))),
      box("timberB", 0.74, 0.68, 0.06, 0, 0, top + 0.72), ...pyramid(["slate", "slateB"], 0, 0, top + 0.78, 0.43, 0.4, "slateD"), dot("copper", 0, 0, top + 1.22, 0.055),
      rod([-0.27, -0.11, top + 0.36], [-0.14, -0.11, 0.7], 0.008, 0.008, "rope", 4), cyl("timberB", 0.11, 0.18, -0.14, -0.11, 0.52, 9, 0.13), cyl("iron", 0.133, 0.025, -0.14, -0.11, 0.66, 9), cyl("copper", 0.11, 0.06, -0.14, -0.11, 0.69, 7, 0.04),
      box("flameB", 0.08, 0.08, 0.1, 0.3, -0.36, 0.78), box("iron", 0.12, 0.12, 0.03, 0.3, -0.36, 0.88));
    return out;
  },
  soil: "gravel",
  spots: ["gravelB", "gravelB", "gravel", "roughB"],
  open(rng, roll, spot) {
    if (roll < 0.14) return [rock(roll < 0.07 ? "rough" : "roughB", spot(), spot(), 0.07, 0.17, 0.14, 0.14, rng, 0.35, 0)];
    return roll < 0.19 ? [ore(spot(), spot(), 0.04, rng), ore(spot(), spot(), 0.04, rng)] : [];
  },
  way(rng, square, spot) {
    const out: Primitive[] = [box("gravelB", 1, 1, 0.01, 0, 0, 0.004)];
    for (let i = 0; i < 9; i++) out.push(box(pick(rng, ["roughB", "rough"]), square ? 0.3 : 0.24, square ? 0.3 : 0.22, 0.015, ((i % 3) - 1) * (square ? 0.33 : 0.27) + spot() * 0.04, (Math.floor(i / 3) - 1) * 0.33 + spot() * 0.04, 0.01, (rng() - 0.5) * 0.3));
    return out;
  },
  // a dry stone wall under a rail of timber
  fence(rng, x0, x1) {
    const out = courses((s, z) => [s, 0, z], x0, x1, 0, 0.3, 0.1, 0.19, ["rough", "roughB", "roughC", "rough"], Math.floor(rng() * 4), 0.085);
    out.push(rod([x0, 0, 0.42], [x1, 0, 0.42], 0.028, 0.028, "timberB", 5), ...stakes(x0, x1, 0.5, (x) => [rod([x, 0, 0.28], [x, 0, 0.46], 0.035, 0.035, "timber", 5)]));
    return out;
  },
  post: () => [box("roughB", 0.24, 0.24, 0.46, 0, 0, 0), box("roughC", 0.29, 0.29, 0.08, 0, 0, 0.46)],
  gate(rng) {
    const range7 = [0, 1, 2, 3, 4, 5, 6];
    const out = [...MINE_STYLE.fence(rng, -1, -0.72), ...MINE_STYLE.fence(rng, 0.72, 1)];
    for (const x of [-0.66, 0.66]) {
      out.push(box("roughB", 0.36, 0.36, 0.2, x, 0, 0), box("rough", 0.3, 0.3, 0.5, x, 0, 0.2), box("roughC", 0.36, 0.36, 0.08, x, 0, 0.7), box("timber", 0.17, 0.17, 0.66, x, 0, 0.78), beam("timberB", [x, 0, 1.1], [x * 0.55, 0, 1.44], 0.08),
        box("flameB", 0.09, 0.09, 0.11, x, -0.2, 0.5), box("iron", 0.14, 0.14, 0.03, x, -0.2, 0.61), box("iron", 0.06, 0.1, 0.03, x, -0.14, 0.64));
    }
    out.push(box("timberB", 1.72, 0.2, 0.15, 0, 0, 1.44), ...[-1, 1].flatMap((k) => range7.flatMap((i) => sheet(["slate", "slateB", "slateC"][(i + (k > 0 ? 1 : 0)) % 3], [[-0.98 + i * 0.28, k * 0.24, 1.57], [-0.71 + i * 0.28, k * 0.24, 1.57], [-0.71 + i * 0.28, 0, 1.8], [-0.98 + i * 0.28, 0, 1.8]], 0.045) ?? [])), rod([-1.02, 0, 1.82], [1.02, 0, 1.82], 0.04, 0.04, "slateD", 5),
      // the sign of the crossed picks, hung under the beam
      ...[-0.2, 0.2].map((x) => rod([x, 0, 1.44], [x, 0, 1.3], 0.009, 0.009, "iron", 4)), box("timber", 0.56, 0.06, 0.34, 0, 0, 0.97), box("copperB", 0.48, 0.02, 0.27, 0, -0.035, 1.005),
      rod([-0.14, -0.06, 1.04], [0.14, -0.06, 1.24], 0.02, 0.02, "iron", 4), rod([0.14, -0.06, 1.04], [-0.14, -0.06, 1.24], 0.02, 0.02, "iron", 4), ore(0, 0, 1.9, rng, 1.4));
    return out;
  },
};

// coast salters

const SALT_STYLE: OutpostStyle = {
  // a wind mill drawing brine: a tower of boards, a blue cap, white sails
  turret() {
    const h = 1.75, out: Primitive[] = [box("tar", 0.8, 0.8, 0.08, 0, 0, 0), cyl("stoneB", 0.42, 0.24, 0, 0, 0.08, 8), cyl("plankC", 0.38, h, 0, 0, 0.3, 8, 0.27), ...[0.75, 1.3, 1.9].map((z) => cyl("driftB", 0.4 - z * 0.055, 0.07, 0, 0, z, 8)),
      box("sea", 0.2, 0.05, 0.4, 0, -0.38, 0.1), box("salt", 0.26, 0.04, 0.05, 0, -0.38, 0.5), box("flameB", 0.13, 0.05, 0.18, 0, -0.32, 1.02), cyl("plankB", 0.36, 0.08, 0, 0, h + 0.3, 8), ...cone(["sea", "seaB"], 0, 0, h + 0.38, 0.4, 0.55, 8, "salt")];
    const c: Vec3 = [0, -0.4, 1.8];
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4, u = [Math.cos(a), Math.sin(a)], p = (r: number, o: number): Vec3 => [c[0] + u[0] * r - u[1] * o, c[1], c[2] + u[1] * r + u[0] * o];
      out.push(rod(c, p(0.66, 0), 0.028, 0.02, "driftB", 5), ...face("salt", [p(0.13, 0.03), p(0.64, 0.03), p(0.62, 0.2), p(0.13, 0.12)]), ...[0.3, 0.47].map((r) => rod(p(r, 0), p(r, 0.17), 0.009, 0.009, "driftB", 4)));
    }
    out.push(rod([0, -0.25, 1.8], [0, -0.45, 1.8], 0.07, 0.07, "tar", 8), ...barrel(0.34, -0.34, 0.08, 0.8, "driftB", "brine"));
    return out;
  },
  soil: "strand",
  spots: ["strandB", "strand", "strandB", "saltB"],
  open(rng, roll, spot) {
    if (roll < 0.1) return Array.from({ length: 9 }, () => { const x = spot() * 0.35, y = spot() * 0.35; return rod([x, y, 0], [x + (rng() - 0.5) * 0.15, y, 0.14 + rng() * 0.16], 0.014, 0.004, "marram", 4); });
    if (roll < 0.16) return driftwood(spot() * 0.3, spot() * 0.3, 0.05, rng() * 3, 0.5, rng);
    return roll < 0.22 ? [flat("salt", 0.22, 0.012, 0.004, 9, spot() * 0.4, spot() * 0.4)] : [];
  },
  // grey boards on the sand
  way(rng, square, spot, alongX) {
    // the square is bare sand with a stepping stone, the ways two long boards
    if (square) return [box("strand", 1, 1, 0.01, 0, 0, 0.004), flat("strandB", 0.2 + rng() * 0.06, 0.016, 0.004, 10, spot() * 0.3, spot() * 0.3)];
    const planks = [-0.15, 0.15].map((x) => box("plank", 0.27, 1, 0.025, x, 0, 0.008));
    return alongX ? turned(planks, Math.PI / 2) : planks;
  },
  // uneven bleached pickets with a rope along them
  fence(rng, x0, x1) {
    const out = stakes(x0, x1, 1 / 5, (x, i) => { const h = 0.34 + rng() * 0.2; return [rod([x, 0, 0], [x + (rng() - 0.5) * 0.06, 0, h], 0.045, 0.028, i % 3 ? "drift" : "driftB", 5)]; });
    out.push(rod([x0, -0.04, 0.24], [x1, -0.04, 0.24], 0.022, 0.022, "rope", 5));
    return out;
  },
  post: () => [cyl("driftB", 0.09, 0.56, 0, 0, 0, 8, 0.07), cyl("rope", 0.1, 0.09, 0, 0, 0.3, 8), cyl("salt", 0.07, 0.07, 0, 0, 0.56, 8, 0.02)],
  gate(rng) {
    const out = [...SALT_STYLE.fence(rng, -1, -0.72), ...SALT_STYLE.fence(rng, 0.72, 1)];
    for (const s of [-1, 1]) out.push(rod([s * 0.66, 0, 0], [s * 0.6, 0, 1.36], 0.09, 0.055, "drift", 7), rod([s * 0.62, 0, 0.9], [s * 0.86, 0, 1.24], 0.035, 0.014, "drift", 5));
    out.push(rod([-0.72, 0, 1.2], [0.72, 0, 1.24], 0.04, 0.035, "driftB", 6), box("sea", 0.46, 0.035, 0.34, 0, 0, 0.84), box("salt", 0.46, 0.045, 0.07, 0, 0, 0.98));
    for (const x of [-0.42, 0.42]) out.push(rod([x, 0, 1.2], [x, 0, 0.98], 0.008, 0.008, "rope", 4), rock("seaC", x, 0, 0.93, 0.06, 0.06, 0.06, rng, 0.05, 1));
    return out;
  },
};

// dune nomads

const BRICKS = ["brick", "brickB", "brickC"] as const;
const DUNE_STYLE: OutpostStyle = {
  // a tower of mud brick, its beam ends, a tent of striped cloth on top
  turret() {
    const out: Primitive[] = [cyl("brickB", 0.46, 0.14, 0, 0, 0, 12), cyl("brick", 0.38, 1.2, 0, 0, 0.12, 10, 0.31), cyl("brickC", 0.4, 0.07, 0, 0, 1.3, 10), cyl("indigo", 0.355, 0.07, 0, 0, 0.72, 10),
      box("dark", 0.2, 0.06, 0.4, 0, -0.37, 0.12), box("clothC", 0.27, 0.06, 0.06, 0, -0.38, 0.52), box("flameB", 0.11, 0.05, 0.18, 0, -0.33, 0.93)];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.5; out.push(rod([Math.cos(a) * 0.3, Math.sin(a) * 0.3, 1.18], [Math.cos(a) * 0.45, Math.sin(a) * 0.45, 1.18], 0.028, 0.025, "hide", 6)); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; out.push(rod([Math.cos(a) * 0.34, Math.sin(a) * 0.34, 1.36], [Math.cos(a) * 0.34, Math.sin(a) * 0.34, 1.62], 0.022, 0.022, "hide", 5)); }
    out.push(cyl("dark", 0.16, 0.26, 0, 0, 1.36, 8), ...cone(["indigo", "clothB"], 0, 0, 1.62, 0.47, 0.62, 12, "clothC"), rod([0, 0, 2.2], [0, 0, 2.6], 0.022, 0.016, "hide", 5), ...face("cloth", [[0.02, 0, 2.59], [0.4, 0, 2.5], [0.02, 0, 2.41]]));
    return out;
  },
  soil: "sand",
  spots: ["sandB", "sand", "sandC", "sandC"],
  open(rng, roll, spot) {
    if (roll < 0.12) return [flat("sandC", 0.24, 0.012, 0.006, 9, spot() * 0.3, spot() * 0.3), flat("sandC", 0.13, 0.022, 0.004, 8, spot() * 0.3, spot() * 0.3)];
    if (roll < 0.17) return [rock("blockB", spot(), spot(), 0.05, 0.13, 0.11, 0.1, rng, 0.35, 0)];
    return roll < 0.22 ? jar(spot(), spot(), 0, 0.7, "brickB") : [];
  },
  // trodden sand, flat stones in the square
  way(rng, square, spot) {
    const out: Primitive[] = [box("sandB", 1, 1, 0.01, 0, 0, 0.004)];
    if (square) for (let i = 0; i < 4; i++) out.push(box(pick(rng, ["block", "blockB"]), 0.4, 0.4, 0.012, ((i % 2) - 0.5) * 0.48 + spot() * 0.04, (Math.floor(i / 2) - 0.5) * 0.48 + spot() * 0.04, 0.012, (rng() - 0.5) * 0.15));
    else for (let i = 0; i < 5; i++) out.push(flat("brickC", 0.07 + rng() * 0.07, 0.016 + i * 0.0002, 0.003, 8, spot(), spot()));
    return out;
  },
  // a low mud wall with its round coping
  fence(_rng, x0, x1) {
    const len = x1 - x0, mid = (x0 + x1) / 2;
    return [box("brick", len, 0.13, 0.3, mid, 0, 0), rod([x0, 0, 0.3], [x1, 0, 0.3], 0.085, 0.085, "brickC", 8), ...stakes(x0, x1, 0.34, (x) => [rock("brickC", x, 0, 0.4, 0.07, 0.08, 0.06, () => 0.5, 0, 1)])];
  },
  post: () => [cyl("brickB", 0.15, 0.5, 0, 0, 0, 9, 0.11), cyl("brickC", 0.12, 0.13, 0, 0, 0.5, 9, 0.02)],
  gate(rng) {
    const out = [...DUNE_STYLE.fence(rng, -1, -0.78), ...DUNE_STYLE.fence(rng, 0.78, 1)];
    for (const x of [-0.66, 0.66]) out.push(cyl("brickB", 0.22, 0.9, x, 0, 0, 10, 0.15), cyl("brickC", 0.18, 0.08, x, 0, 0.9, 10), cyl("brickC", 0.11, 0.14, x, 0, 0.98, 10, 0.02), rod([x, 0, 1.05], [x, 0, 1.42], 0.016, 0.012, "hide", 5));
    for (let i = 0; i < 8; i++) {
      const a = -0.66 + i * 0.165, b = a + 0.165, z = (x: number) => 1.16 + 0.22 * (x / 0.66) ** 2;
      out.push(...face(i % 2 ? "clothB" : "cloth", [[a, -0.04, z(a)], [b, -0.04, z(b)], [b, 0.04, z(b) - 0.26], [a, 0.04, z(a) - 0.26]]));
    }
    return out;
  },
};

export const OUTPOST_STYLES: Readonly<Record<OutpostPeople, OutpostStyle>> = { reed_fishers: REED_STYLE, forest_folk: FOREST_STYLE, high_miners: MINE_STYLE, coast_salters: SALT_STYLE, dune_nomads: DUNE_STYLE, ...LATE_STYLES };

const drawn = new Map<string, ReturnType<typeof polysOf>>();
function outpostTile(kind: string, i: number): Primitive[] {
  const draw = OUTPOST_BLOCKS[kind];
  if (!draw || i >= 4) return [];
  if (!drawn.has(kind)) drawn.set(kind, polysOf(draw(subRng(7, kind))));
  return cellPrims(drawn.get(kind)!, 2, 2, i % 2, Math.floor(i / 2));
}

const WOOD = /^(grey|log|cut)/, STONE = /^(stone)/;
export const outpost: BuildingArchetype = {
  id: "outpost",
  label: "Outpost of another people, one block of 2 x 2 tiles (kind)",
  defaults: { kind: "reedFire", cell: 0, shade: { faceJitter: 0, heightAO: 0 } },
  palette: OUTPOST_PALETTE,
  materials: Object.fromEntries(Object.keys(OUTPOST_PALETTE).filter((r) => WOOD.test(r) || STONE.test(r)).map((r) => [r, WOOD.test(r) ? "wood" : "rock"])),
  generate(params: ParamTree, _shape: TileShape, _ctx: KitContext): Primitive[] {
    return outpostTile(String(params.kind), Number(params.cell ?? 0));
  },
};

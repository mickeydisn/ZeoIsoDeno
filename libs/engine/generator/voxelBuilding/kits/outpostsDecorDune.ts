/**
 * The courts and ornaments of the dune nomads (age 4), drawn about the middle of their tiles: x from -w/2 to w/2, y from
 * -h/2 to h/2, fronts to -y. Listed by outpostsDecor.ts; the outpost generator does not build them. Pure.
 */
import { box, cyl, flat, rock, rod, type Rng, type Vec3 } from "./homesTools.ts";
import { dome, dot, face, type P, pennant, pyramid, range, ribs } from "./outpostsCutShell.ts";
import type { Decor } from "./outpostsDecor.ts";

const TAU = Math.PI * 2;
/** An irregular patch of ground, round at its corners: no square slab. */
const patch = (role: string, w: number, h: number, rng: Rng): P => range(w * 2).flatMap((i) => range(h * 2).map((j) => flat(role, 0.25 + rng() * 0.09, 0.001 + (i * 7 + j) * 0.00009, 0.004, 9, (-w / 2 + 0.25 + i * 0.5) * (0.9 + rng() * 0.08), (-h / 2 + 0.25 + j * 0.5) * (0.9 + rng() * 0.08), rng() * 3)));
const sands = (w: number, h: number, rng: Rng): P => [...patch("sand", w, h, rng), ...range(w * h * 6).map((i) => flat(i % 3 ? "sandB" : "sandC", 0.08 + rng() * 0.13, 0.014 + i * 0.00008, 0.003, 8, (rng() - 0.5) * (w - 0.45), (rng() - 0.5) * (h - 0.45)))];
const jar = (x: number, y: number, z = 0, k = 1, role = "brickB"): P => [{ shape: "lathe", sides: 10, role, pos: [x, y, z], profile: [[0.09 * k, 0], [0.16 * k, 0.12 * k], [0.15 * k, 0.24 * k], [0.08 * k, 0.31 * k], [0.1 * k, 0.36 * k], [0, 0.34 * k]] }, cyl("indigo", 0.166 * k, 0.035 * k, x, y, z + 0.13 * k, 10)];
const sack = (x: number, y: number, z = 0, role = "hide"): P => [dot(role, x, y, z + 0.11, 0.12, 0.13), cyl("rope", 0.05, 0.05, x, y, z + 0.22, 7, 0.02)];
const bale = (x: number, y: number, z: number, role: string): P => [box(role, 0.3, 0.22, 0.2, x, y, z), box("rope", 0.03, 0.235, 0.215, x - 0.07, y, z), box("rope", 0.03, 0.235, 0.215, x + 0.07, y, z)];
const rug = (x: number, y: number, w: number, d: number, a: string, b: string, z = 0.022): P => [box(a, w, d, 0.015, x, y, z), box(b, w * 0.72, d * 0.72, 0.006, x, y, z + 0.015), box(a, w * 0.4, d * 0.4, 0.004, x, y, z + 0.021)];
const lamp = (x: number, y: number, h = 0.8): P => [rod([x, y, 0], [x, y, h], 0.035, 0.028, "hide", 6), box("flameB", 0.09, 0.09, 0.12, x, y, h), cyl("copper", 0.09, 0.08, x, y, h + 0.12, 8, 0.01)];
/** A palm of height h, its fronds and dates. */
function palm(x: number, y: number, h: number, rng: Rng, lean = 0.08): P {
  const top: Vec3 = [x + lean, y, h], out: P = [rod([x, y, 0], top, 0.075, 0.042, "hide", 7)];
  for (let i = 1; i < 7; i++) out.push(cyl("brickB", 0.084 - i * 0.005, 0.03, x + lean * i / 7, y, h * i / 7, 7));
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + rng() * 0.4, sx = -Math.sin(a) * 0.09, sy = Math.cos(a) * 0.09;
    const mid: Vec3 = [top[0] + Math.cos(a) * 0.26, y + Math.sin(a) * 0.26, h + 0.12], end: Vec3 = [top[0] + Math.cos(a) * 0.52, y + Math.sin(a) * 0.52, h - 0.12];
    out.push(...face("palm", [top, [mid[0] + sx, mid[1] + sy, mid[2]], end, [mid[0] - sx, mid[1] - sy, mid[2]]], 0.015), rod(top, mid, 0.012, 0.01, "marram", 4));
  }
  for (const k of [-1, 1]) out.push(dot("clothC", top[0] + k * 0.07, y - 0.05, h - 0.08, 0.05));
  return out;
}
/** A square tent of striped cloth on four poles, its ridge along x, open to -y. */
function tent(x: number, y: number, w: number, d: number, h: number, a: string, b: string): P {
  const out: P = [], n = 6;
  for (const k of [-1, 1]) for (let i = 0; i < n; i++) {
    const u = x - w / 2 + i * w / n, v = u + w / n;
    out.push(...face(i % 2 ? a : b, [[u, y + k * d / 2, h * 0.55], [v, y + k * d / 2, h * 0.55], [v, y, h], [u, y, h]], 0.025), rod([u, y + k * d / 2, h * 0.55], [(u + v) / 2, y + k * d / 2, h * 0.55 - 0.08], 0.008, 0.004, i % 2 ? a : b, 4), rod([v, y + k * d / 2, h * 0.55], [(u + v) / 2, y + k * d / 2, h * 0.55 - 0.08], 0.008, 0.004, i % 2 ? a : b, 4));
  }
  out.push(...face(a, [[x - w / 2, y + d / 2, 0], [x + w / 2, y + d / 2, 0], [x + w / 2, y + d / 2, h * 0.55], [x - w / 2, y + d / 2, h * 0.55]], 0.02));
  for (const i of [-1, 1]) for (const j of [-1, 1]) out.push(rod([x + i * w / 2, y + j * d / 2, 0], [x + i * w / 2, y + j * d / 2, h * 0.57], 0.022, 0.018, "hide", 5), rod([x + i * w / 2, y + j * d / 2, h * 0.55], [x + i * (w / 2 + 0.16), y + j * (d / 2 + 0.12), 0], 0.006, 0.006, "rope", 4));
  out.push(rod([x - w / 2 - 0.05, y, h], [x + w / 2 + 0.05, y, h], 0.026, 0.026, "hide", 5), ...rug(x, y - 0.04, w * 0.82, d * 0.78, "cloth", "clothC"), dot("indigo", x - w * 0.22, y + d * 0.2, 0.11, 0.13, 0.08), dot("clothB", x + w * 0.2, y + d * 0.22, 0.11, 0.13, 0.08));
  return out;
}
/** A camel standing, or kneeling, facing k along x, its saddle cloth and load. */
function camel(x: number, y: number, k: number, saddle: string, kneel = false, load = false): P {
  const z = kneel ? 0.2 : 0.58, at = (u: number, v: number, w: number): Vec3 => [x + k * u, y + v, w], out: P = [];
  out.push(rod(at(-0.24, 0, z), at(0.22, 0, z), 0.15, 0.15, "blockB", 9), dot("blockB", ...at(-0.24, 0, z), 0.16, 0.15), dot("blockB", ...at(0.22, 0, z), 0.16, 0.16), dot("blockB", ...at(-0.02, 0, z + 0.16), 0.15, 0.14));
  out.push(rod(at(0.28, 0, z), at(0.46, 0, z + 0.16), 0.085, 0.06, "blockB", 7), rod(at(0.46, 0, z + 0.16), at(0.48, 0, z + 0.44), 0.06, 0.048, "blockB", 7), dot("blockB", ...at(0.53, 0, z + 0.47), 0.085, 0.065), dot("brickB", ...at(0.62, 0, z + 0.44), 0.05, 0.042), ...[-1, 1].flatMap((j) => [dot("hide", ...at(0.47, j * 0.05, z + 0.55), 0.022, 0.04), dot("dark", ...at(0.57, j * 0.065, z + 0.49), 0.015)]), rod(at(-0.38, 0, z + 0.04), at(-0.46, 0, z - 0.14), 0.02, 0.028, "hide", 5));
  for (const u of [-0.22, 0.22]) for (const v of [-0.09, 0.09]) {
    if (kneel) out.push(rod(at(u, v, 0.14), at(u + 0.17, v * 1.5, 0.06), 0.052, 0.038, "blockB", 6), dot("hide", ...at(u + 0.19, v * 1.5, 0.045), 0.048, 0.035));
    else out.push(rod(at(u, v, z - 0.02), at(u + 0.02, v, 0.27), 0.05, 0.028, "blockB", 6), rod(at(u + 0.02, v, 0.27), at(u, v, 0.03), 0.028, 0.026, "blockB", 6), dot("hide", ...at(u + 0.01, v, 0.028), 0.048, 0.03));
  }
  out.push(box(saddle, 0.3, 0.33, 0.05, x - k * 0.02, y, z + 0.2), ...[-1, 1].flatMap((j) => [box(saddle, 0.26, 0.025, 0.2, x - k * 0.02, y + j * 0.165, z + 0.03), box("clothB", 0.26, 0.028, 0.035, x - k * 0.02, y + j * 0.17, z + 0.04)]));
  if (load) out.push(...[-1, 1].flatMap((j) => sack(x - k * 0.02, y + j * 0.22, z - 0.02, j > 0 ? "clothC" : "hide")), ...bale(x - k * 0.02, y, z + 0.25, "indigo"));
  else out.push(dot("clothC", ...at(-0.02, 0, z + 0.33), 0.09, 0.08));
  return out;
}
/** An arched opening in a face at y, seen from -y. */
function arch(x: number, y: number, w: number, h: number, ring: string, fill: string, z = 0): P {
  const r = w / 2, s = z + h - r, at = (i: number, k: number): Vec3 => [x - Math.cos(i / 8 * Math.PI) * r * k, y - 0.012, s + Math.sin(i / 8 * Math.PI) * r * k];
  return [...face(fill, [[x - r, y - 0.012, z], [x + r, y - 0.012, z], ...range(9).map((i) => at(8 - i, 1))], 0.02), ...range(8).map((i) => rod(at(i, 1.1), at(i + 1, 1.1), 0.032, 0.032, ring, 5)), ...[-1, 1].map((k) => box(ring, 0.06, 0.05, s - z, x + k * r * 1.1, y - 0.01, z))];
}
const merlons = (x0: number, x1: number, y: number, z: number, along: "x" | "y" = "x"): P => range(Math.max(2, Math.round((x1 - x0) / 0.22))).map((i, _, all) => { const u = x0 + (i + 0.5) * (x1 - x0) / all.length; return box("brickC", 0.11, 0.11, 0.12, along === "x" ? u : y, along === "x" ? y : u, z); });
/** A tapering tower of mud brick, its beam ends and slits, a crown of merlons. */
const tower = (x: number, y: number, w: number, h: number): P => [box("brickB", w + 0.08, w + 0.08, 0.2, x, y, 0), box("brick", w, w, h * 0.55, x, y, 0), box("brick", w * 0.88, w * 0.88, h * 0.45, x, y, h * 0.55), box("brickC", w, w, 0.07, x, y, h * 0.55), box("brickC", w + 0.04, w + 0.04, 0.09, x, y, h),
  ...[-0.22, 0.22].map((u) => rod([x + u * w, y - w * 0.4, h * 0.82], [x + u * w, y - w * 0.62, h * 0.82], 0.028, 0.026, "hide", 6)), box("dark", 0.08, 0.02, 0.24, x, y - w / 2 - 0.004, h * 0.3), box("flameB", 0.09, 0.02, 0.2, x, y - w * 0.44 - 0.004, h * 0.66),
  ...merlons(x - w / 2, x + w / 2, y - w / 2 + 0.03, h + 0.09), ...merlons(x - w / 2, x + w / 2, y + w / 2 - 0.03, h + 0.09), ...merlons(y - w / 2 + 0.1, y + w / 2 - 0.1, x - w / 2 + 0.03, h + 0.09, "y"), ...merlons(y - w / 2 + 0.1, y + w / 2 - 0.1, x + w / 2 - 0.03, h + 0.09, "y")];

/** The oasis: the pool among its palms, reeds, a tent in the shade and the camels drinking. */
const oasis = (rng: Rng): P => {
  const out: P = [...sands(3, 3, rng), flat("palm", 1.05, 0.02, 0.006, 16, 0.02, -0.06), flat("sandC", 0.86, 0.027, 0.005, 14, 0.04, -0.12), flat("brine", 0.74, 0.033, 0.006, 16, 0.04, -0.14), flat("seaC", 0.5, 0.04, 0.005, 14, 0.1, -0.1), flat("seaD", 0.24, 0.046, 0.004, 12, 0.14, -0.06)];
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + 0.2; out.push(rock(i % 2 ? "block" : "blockB", 0.04 + Math.cos(a) * 0.76, -0.14 + Math.sin(a) * 0.76, 0.05, 0.1, 0.09, 0.06, rng, 0.3, 0)); }
  for (const [x, y] of [[-0.7, 0.2], [0.62, 0.4], [0.82, -0.44], [-0.42, -0.8], [0.3, 0.66]]) for (let i = 0; i < 9; i++) { const a = x + (rng() - 0.5) * 0.22, b = y + (rng() - 0.5) * 0.22; out.push(rod([a, b, 0], [a + (rng() - 0.5) * 0.16, b, 0.2 + rng() * 0.2], 0.016, 0.004, i % 3 ? "palm" : "marram", 4)); }
  out.push(...palm(-0.98, 0.76, 1.75, rng, 0.2), ...palm(-0.5, 1.1, 1.3, rng, -0.1), ...palm(1.08, 0.62, 1.55, rng, -0.22), ...palm(1.04, -0.98, 1.05, rng, 0.06), ...tent(0.4, 1.02, 0.86, 0.6, 0.86, "indigo", "clothB"), ...camel(-0.92, -0.5, 1, "cloth"), ...camel(-0.86, -1.12, 1, "indigo", true), ...jar(1.18, -0.1), ...jar(1.0, 0.04, 0, 0.75), ...lamp(0.4, -1.3, 0.6));
  return out;
};

/** The caravan at rest: the camels kneeling and standing, the loads set down, the fire between the tents. */
const caravan = (rng: Rng): P => {
  const out: P = [...sands(3, 2, rng), ...tent(-0.84, 0.46, 0.9, 0.62, 0.95, "cloth", "clothB"), ...tent(0.3, 0.6, 0.74, 0.54, 0.74, "clothC", "clothB")];
  out.push(...camel(-0.74, -0.52, 1, "indigo", false, true), ...camel(0.44, -0.56, -1, "cloth", true), ...camel(1.04, 0.3, -1, "clothC", false, true));
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; out.push(rock("stoneB", -0.14 + Math.cos(a) * 0.16, -0.06 + Math.sin(a) * 0.16, 0.035, 0.05, 0.05, 0.04, rng, 0.3, 0)); }
  out.push(cyl("flame", 0.1, 0.2, -0.14, -0.06, 0, 8, 0.01), cyl("flameB", 0.055, 0.15, -0.14, -0.06, 0.04, 7, 0.005), ...bale(1.0, -0.56, 0, "cloth"), ...bale(1.28, -0.5, 0, "hide"), ...bale(1.12, -0.54, 0.2, "clothC"), ...sack(1.0, -0.8), ...jar(1.3, -0.78), ...jar(-0.22, 0.5, 0, 0.8), ...palm(1.24, 0.76, 1.3, rng, -0.1), ...pennant(-1.34, -0.1, 0, 1.3, "hide", "indigo"), ...lamp(-1.3, -0.78, 0.6));
  return out;
};

/** The court of the caravanserai: walls of arcades on three sides, the gate between two towers, the well in the midst. */
const caravanserai = (rng: Rng): P => {
  const out: P = [...sands(3, 3, rng), box("blockB", 2.1, 2.1, 0.012, 0, 0, 0.012)];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) out.push(box("block", 0.33, 0.33, 0.008, -0.875 + i * 0.35, -0.875 + j * 0.35, 0.02));
  // the back wall and the sides, their arcades and striped awnings
  out.push(box("brick", 2.5, 0.34, 0.9, 0, 1.18, 0), box("brickC", 2.56, 0.4, 0.08, 0, 1.18, 0.9), ...merlons(-1.2, 1.2, 1.04, 0.98), ...[-0.72, -0.24, 0.24, 0.72].flatMap((x) => arch(x, 1.01, 0.34, 0.6, "brickC", "dark")));
  for (const k of [-1, 1]) {
    const x = k * 1.18;
    out.push(box("brickB", 0.34, 1.9, 0.72, x, 0.06, 0), box("brickC", 0.4, 1.94, 0.07, x, 0.06, 0.72), ...merlons(-0.82, 0.94, x - k * 0.12, 0.79, "y"));
    for (let i = 0; i < 4; i++) {
      const y = -0.66 + i * 0.44;
      out.push(box("dark", 0.02, 0.26, 0.4, x - k * 0.17, y, 0.02), box("brickC", 0.04, 0.3, 0.06, x - k * 0.175, y, 0.42), ...face(i % 2 ? "indigo" : "cloth", [[x - k * 0.17, y - 0.17, 0.62], [x - k * 0.17, y + 0.17, 0.62], [x - k * 0.46, y + 0.17, 0.48], [x - k * 0.46, y - 0.17, 0.48]], 0.022));
    }
  }
  for (const [x, y] of [[-1.18, 1.18], [1.18, 1.18]]) out.push(...tower(x, y, 0.46, 1.3), dome("sandC", x, y, 1.39, 0.18, 0.2, 10), dot("indigo", x, y, 1.62, 0.04));
  // the gate in front
  for (const x of [-0.78, 0.78]) out.push(...tower(x, -1.12, 0.52, 1.5), ...pennant(x, -1.12, 1.58, 0.45, "hide", "cloth"), box("brick", 0.3, 0.26, 0.6, x * 1.5, -1.12, 0));
  out.push(box("brick", 1.06, 0.3, 0.42, 0, -1.12, 0.98), box("indigo", 1.08, 0.32, 0.07, 0, -1.12, 1.24), box("brickC", 1.08, 0.36, 0.07, 0, -1.12, 1.4), ...merlons(-0.5, 0.5, -1.22, 1.47), ...range(9).map((i) => rod([-0.52 + i * 0.115, -1.28, 1.08 - Math.sin(i / 8 * Math.PI) * -0.12], [-0.405 + i * 0.115, -1.28, 1.08 - Math.sin((i + 1) / 8 * Math.PI) * -0.12], 0.028, 0.028, "clothC", 5)), ...[-0.52, 0.52].map((x) => box("brickC", 0.08, 0.34, 0.98, x, -1.12, 0)));
  // the well, the goods, a camel
  out.push(cyl("brickB", 0.3, 0.24, 0, 0.1, 0, 10), cyl("brine", 0.23, 0.012, 0, 0.1, 0.24, 10), ...range(10).map((i) => box(i % 2 ? "block" : "sandC", 0.17, 0.08, 0.06, Math.cos(i * TAU / 10) * 0.27, 0.1 + Math.sin(i * TAU / 10) * 0.27, 0.23, i * TAU / 10 + Math.PI / 2)), ...[-1, 1].map((k) => rod([k * 0.26, 0.1, 0], [k * 0.26, 0.1, 0.76], 0.025, 0.025, "hide", 5)), ...pyramid(["cloth", "clothB"], 0, 0.1, 0.74, 0.36, 0.3, "indigo"),
    ...camel(-0.52, -0.42, 1, "indigo", true), ...bale(0.6, -0.44, 0, "hide"), ...bale(0.66, -0.18, 0, "clothC"), ...bale(0.62, -0.32, 0.2, "cloth"), ...rug(0.5, 0.6, 0.5, 0.36, "cloth", "clothC"), ...jar(-0.82, 0.7), ...jar(-0.62, 0.8, 0, 0.75), ...sack(0.82, 0.74, 0, "clothB"));
  return out;
};

/** The bazaar: two rows of stalls under striped cloth, their wares, the way between them. */
const bazaar = (rng: Rng): P => {
  const out: P = [...sands(3, 2, rng), box("blockB", 2.8, 0.44, 0.012, 0, -0.06, 0.02)];
  const stall = (x: number, y: number, h: number, a: string, b: string): P => {
    const s: P = [box("hide", 0.72, 0.3, 0.26, x, y, 0), box("block", 0.78, 0.36, 0.04, x, y, 0.26)];
    for (const i of [-1, 1]) s.push(rod([x + i * 0.38, y + 0.24, 0], [x + i * 0.38, y + 0.24, h], 0.024, 0.02, "hide", 5), rod([x + i * 0.38, y - 0.22, 0], [x + i * 0.38, y - 0.22, h - 0.2], 0.022, 0.018, "hide", 5));
    for (let i = 0; i < 6; i++) { const u = x - 0.42 + i * 0.14, c = i % 2 ? a : b; s.push(...face(c, [[u, y + 0.28, h + 0.02], [u + 0.14, y + 0.28, h + 0.02], [u + 0.14, y - 0.26, h - 0.18], [u, y - 0.26, h - 0.18]], 0.025), ...face(c, [[u, y - 0.26, h - 0.18], [u + 0.14, y - 0.26, h - 0.18], [u + 0.07, y - 0.27, h - 0.27]], 0.012)); }
    return s;
  };
  out.push(...stall(-0.92, 0.5, 0.9, "indigo", "clothB"), ...stall(0, 0.58, 1.04, "cloth", "clothB"), ...stall(0.92, 0.5, 0.9, "clothC", "clothB"));
  out.push(...range(4).flatMap((i) => jar(-1.16 + i * 0.17, 0.48, 0.3, 0.55, i % 2 ? "brickC" : "brickB")), ...range(5).flatMap((i) => [cyl("block", 0.065, 0.07, -0.26 + i * 0.13, 0.56, 0.3, 8), cyl(["cloth", "clothC", "sandC", "palm", "indigo"][i], 0.058, 0.09, -0.26 + i * 0.13, 0.56, 0.37, 8, 0.005)]), ...range(4).map((i) => box(["cloth", "indigo", "clothC", "palm"][i], 0.13, 0.26, 0.07, 0.68 + i * 0.16, 0.5, 0.3)));
  // low carpets and pots on the near side, a kiosk of carpets
  out.push(...rug(-0.86, -0.62, 0.8, 0.5, "cloth", "clothC"), ...range(3).flatMap((i) => jar(-1.08 + i * 0.24, -0.6, 0.04, 0.7 + (i % 2) * 0.3)), ...rug(0.04, -0.66, 0.6, 0.46, "indigo", "clothB"), ...range(5).map((i) => dot(i % 2 ? "clothC" : "copper", -0.14 + i * 0.1, -0.66 + (i % 2) * 0.1, 0.09, 0.055)), cyl("copper", 0.07, 0.16, 0.2, -0.56, 0.04, 9, 0.04),
    rod([0.56, -0.6, 0], [0.56, -0.6, 0.8], 0.028, 0.024, "hide", 5), rod([1.3, -0.6, 0], [1.3, -0.6, 0.8], 0.028, 0.024, "hide", 5), rod([0.52, -0.6, 0.76], [1.34, -0.6, 0.76], 0.02, 0.02, "hide", 5),
    ...[[0.74, "cloth", "clothC"], [1.1, "indigo", "clothB"]].flatMap(([x, a, b]) => [box(a as string, 0.3, 0.03, 0.56, x as number, -0.605, 0.2), box(b as string, 0.2, 0.012, 0.4, x as number, -0.625, 0.28), box(a as string, 0.09, 0.008, 0.2, x as number, -0.634, 0.38)]),
    ...sack(1.3, 0.02, 0, "clothB"), ...sack(-1.34, -0.1), ...lamp(-0.44, -0.3, 0.75), ...lamp(0.44, -0.3, 0.75), ...palm(-1.24, 0.82, 1.35, rng, 0.04));
  for (let i = 0; i < 9; i++) out.push(...face(i % 2 ? "cloth" : i % 4 ? "indigo" : "clothC", [[-1.2 + i * 0.27, 0.24, 1.18], [-1.06 + i * 0.27, 0.24, 1.18], [-1.13 + i * 0.27, 0.24, 1.02]], 0.012));
  out.push(rod([-1.3, 0.24, 1.18], [1.3, 0.24, 1.18], 0.006, 0.006, "rope", 4), ...[-1.3, 1.3].map((x) => rod([x, 0.24, 0], [x, 0.24, 1.2], 0.022, 0.018, "hide", 5)));
  return out;
};

/** The dovecotes: tall towers of mud pierced all over, their beams and their birds. */
const dovecotes = (rng: Rng): P => {
  const out: P = [...sands(2, 2, rng)];
  const cote = (x: number, y: number, r: number, h: number): void => {
    out.push(cyl("brickB", r + 0.05, 0.14, x, y, 0, 12), cyl("brickC", r, h, x, y, 0, 12, r * 0.7));
    for (const t of [0.42, 0.72, 0.97]) out.push(cyl("block", r * (1 - 0.3 * t) + 0.045, 0.055, x, y, h * t, 12));
    for (const t of [0.56, 0.85]) for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.5, d = r * (1 - 0.3 * t) * 0.98; out.push(box("dark", 0.055, 0.03, 0.09, x + Math.cos(a) * d, y + Math.sin(a) * d, h * t, a + Math.PI / 2), rod([x + Math.cos(a) * d, y + Math.sin(a) * d, h * t - 0.03], [x + Math.cos(a) * (d + 0.11), y + Math.sin(a) * (d + 0.11), h * t - 0.03], 0.013, 0.013, "hide", 4)); }
    out.push(dome("sandC", x, y, h + 0.04, r * 0.72, r * 0.9, 12), ...range(8).map((i) => { const a = i * TAU / 8; return cyl("brickC", 0.04, 0.14, x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.66, h + 0.04, 6, 0.005); }), cyl("block", 0.08, 0.14, x, y, h + r * 0.85, 8), dot("indigo", x, y, h + r * 0.85 + 0.17, 0.055));
    for (let i = 0; i < 4; i++) { const a = rng() * TAU, b: Vec3 = [x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15, h * (0.75 + rng() * 0.45)]; out.push(dot("salt", ...b, 0.045, 0.035), ...[-1, 1].map((k) => rod(b, [b[0] + k * 0.09, b[1], b[2] + 0.035], 0.016, 0.003, "salt", 4))); }
  };
  cote(0.22, 0.34, 0.46, 1.75);
  cote(-0.54, -0.04, 0.3, 1.2);
  cote(0.52, -0.46, 0.24, 0.86);
  out.push(box("hide", 0.19, 0.05, 0.34, 0.22, -0.13, 0), ...palm(-0.7, 0.68, 1.15, rng, 0.04), ...jar(-0.66, -0.66), ...sack(-0.42, -0.72, 0, "clothB"), ...sack(-0.22, -0.76), rod([0.84, -0.06, 0], [0.62, 0.02, 0.8], 0.014, 0.014, "hide", 4), rod([0.84, 0.1, 0], [0.62, 0.16, 0.8], 0.014, 0.014, "hide", 4), ...range(6).map((i) => rod([0.82 - i * 0.033, -0.05 + i * 0.012, 0.08 + i * 0.12], [0.82 - i * 0.033, 0.11 + i * 0.012, 0.08 + i * 0.12], 0.008, 0.008, "hide", 4)), ...lamp(0.04, -0.82, 0.55));
  return out;
};

/** The great kiln: the domed oven of brick and its chimney, the bricks drying in their rows. */
const kiln = (rng: Rng): P => {
  const out: P = [...sands(2, 2, rng)], x = 0.14, y = 0.26;
  out.push(cyl("brickB", 0.56, 0.42, x, y, 0, 14), cyl("brickC", 0.58, 0.07, x, y, 0.4, 14), dome("brick", x, y, 0.46, 0.54, 0.62, 14), ...ribs("brickC", x, y, 0.46, 0.54, 0.62, 10, 0.022), cyl("brickB", 0.17, 0.5, x, y, 0.98, 10, 0.12), cyl("brickC", 0.16, 0.08, x, y, 1.46, 10), cyl("dark", 0.09, 0.02, x, y, 1.54, 8),
    ...range(4).map((i) => rock(i % 2 ? "steam" : "steamB", x + 0.08 * i, y + 0.05 * i, 1.72 + i * 0.2, 0.09 + i * 0.035, 0.09 + i * 0.035, 0.07 + i * 0.028, rng, 0.15, 1)),
    box("brickC", 0.46, 0.16, 0.42, x, y - 0.55, 0), ...arch(x, y - 0.64, 0.28, 0.34, "block", "dark"), box("flame", 0.2, 0.02, 0.12, x, y - 0.665, 0), box("flameB", 0.1, 0.02, 0.09, x, y - 0.68, 0));
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) out.push(box((i + j) % 3 ? "brick" : "brickC", 0.17, 0.09, 0.055, -0.78 + i * 0.21, -0.82 + j * 0.14, 0.022));
  for (let row = 0; row < 4; row++) for (let n = 0; n < 4 - row; n++) out.push(box(["brick", "brickB", "brickC"][(n + row) % 3], 0.17, 0.24, 0.085, 0.42 + n * 0.19 + row * 0.095 - 0.08, -0.62, row * 0.09));
  out.push(...range(8).map((i) => rod([-0.82 + (i % 4) * 0.06, 0.28 + Math.floor(i / 4) * 0.08, 0.05 + Math.floor(i / 4) * 0.08], [-0.82 + (i % 4) * 0.06, 0.72, 0.05 + Math.floor(i / 4) * 0.08], 0.035, 0.035, "hide", 6)), ...jar(0.82, 0.02), ...jar(0.78, 0.3, 0, 0.8), ...palm(-0.66, 0.74, 1.2, rng, -0.04), cyl("sandC", 0.2, 0.24, -0.66, -0.1, 0, 11, 0.01), rod([-0.5, -0.1, 0.02], [-0.66, -0.1, 0.52], 0.013, 0.013, "hide", 4), box("iron", 0.11, 0.09, 0.02, -0.49, -0.1, 0.02), ...lamp(0.82, 0.8, 0.65));
  return out;
};

/** The dyers' vats: round pits of mud set close like a honeycomb, each its colour, the lengths of cloth hung behind. */
const dyers = (rng: Rng): P => {
  const out: P = [...patch("sandB", 3, 2, rng)];
  const colours = ["indigo", "cloth", "clothC", "palm", "indigo", "brickB", "brine", "cloth", "clothC"];
  [[-1.16, -0.6], [-0.64, -0.66], [-0.12, -0.6], [0.4, -0.66], [0.92, -0.6], [-0.9, -0.14], [-0.38, -0.16], [0.14, -0.12], [0.66, -0.16]].forEach(([x, y], i) => {
    out.push({ shape: "lathe", sides: 12, role: i % 2 ? "brickC" : "block", pos: [x, y, 0], profile: [[0.27, 0], [0.25, 0.16], [0.2, 0.17], [0.19, 0.08]] }, cyl(colours[i], 0.2, 0.1, x, y, 0, 12), flat("salt", 0.03, 0.101, 0.003, 7, x + 0.06, y + 0.03));
  });
  out.push(rod([-0.38, -0.16, 0.08], [-0.2, 0.0, 0.66], 0.018, 0.018, "hide", 5), rod([0.92, -0.6, 0.08], [1.12, -0.46, 0.62], 0.018, 0.018, "hide", 5));
  for (const x of [-1.34, -0.45, 0.45, 1.34]) out.push(rod([x, 0.62, 0], [x, 0.62, 1.36], 0.03, 0.024, "hide", 5));
  out.push(rod([-1.36, 0.62, 1.32], [1.36, 0.62, 1.32], 0.012, 0.012, "rope", 4));
  ["indigo", "cloth", "clothC", "indigo", "palm", "clothB", "cloth"].forEach((c, i) => { const x = -1.14 + i * 0.38, low = 0.22 + rng() * 0.32; out.push(...face(c, [[x - 0.13, 0.62, 1.32], [x + 0.13, 0.62, 1.32], [x + 0.14, 0.56, low], [x - 0.12, 0.56, low]], 0.02)); });
  out.push(...jar(1.3, -0.14, 0, 0.9), ...jar(1.24, 0.14, 0, 0.7), ...sack(-1.34, 0.18, 0, "clothB"), ...sack(-1.3, -0.16));
  return out;
};

/** The qanat: the line of earth mouths of the water gallery, the windlass over one, the channel where it comes to light. */
const qanat = (rng: Rng): P => {
  const out: P = [...patch("sandB", 1, 3, rng)];
  for (const [y, k] of [[1.08, 1.1], [0.2, 1]]) {
    out.push({ shape: "lathe", sides: 14, role: "blockB", pos: [0, y, 0], profile: [[0.47 * k, 0], [0.34 * k, 0.17 * k], [0.23 * k, 0.27 * k], [0.17 * k, 0.25 * k], [0.15 * k, 0.06]] }, cyl("dark", 0.19 * k, 0.07, 0, y, 0, 14));
    out.push(...range(9).map((i) => rock(i % 2 ? "block" : "sandC", Math.cos(i * 0.7) * 0.4 * k, y + Math.sin(i * 0.7) * 0.4 * k, 0.05, 0.07, 0.06, 0.04, rng, 0.3, 0)));
  }
  for (const x of [-0.24, 0.24]) out.push(rod([x * 1.5, 0.2, 0.08], [x, 0.2, 0.72], 0.03, 0.026, "hide", 5));
  out.push(rod([-0.32, 0.2, 0.72], [0.32, 0.2, 0.72], 0.055, 0.055, "brickB", 8), rod([0.32, 0.2, 0.72], [0.4, 0.2, 0.56], 0.015, 0.015, "hide", 4), rod([0, 0.15, 0.7], [0, 0.15, 0.4], 0.007, 0.007, "rope", 4), cyl("hide", 0.08, 0.12, 0, 0.15, 0.28, 8, 0.1));
  // the water out in the open, between its lips of stone, to the drinking basin
  out.push(box("brine", 0.2, 0.76, 0.03, 0, -0.68, 0), ...[-0.14, 0.14].flatMap((x) => range(5).map((i) => box(i % 2 ? "block" : "blockB", 0.09, 0.14, 0.08, x, -1.0 + i * 0.155, 0))), box("blockB", 0.56, 0.36, 0.1, 0, -1.24, 0), box("brine", 0.44, 0.24, 0.012, 0, -1.24, 0.1));
  for (const [x, y] of [[-0.3, -0.62], [0.32, -0.9], [-0.34, -1.1]]) for (let i = 0; i < 7; i++) { const a = x + (rng() - 0.5) * 0.14, b = y + (rng() - 0.5) * 0.14; out.push(rod([a, b, 0], [a + (rng() - 0.5) * 0.12, b, 0.14 + rng() * 0.14], 0.015, 0.004, i % 3 ? "palm" : "marram", 4)); }
  out.push(...jar(0.32, -0.56, 0, 0.75));
  return out;
};

export const DUNE_DECOR: readonly Decor[] = [
  { id: "duneOasis", name: "L’oasis", w: 3, h: 3, draw: oasis },
  { id: "duneCaravan", name: "La caravane au repos", w: 3, h: 2, draw: caravan },
  { id: "duneInn", name: "La cour du caravansérail", w: 3, h: 3, draw: caravanserai },
  { id: "duneBazaar", name: "Le bazar", w: 3, h: 2, draw: bazaar },
  { id: "duneDyers", name: "Les cuves des teinturiers", w: 3, h: 2, draw: dyers },
  { id: "duneCotes", name: "Les pigeonniers", w: 2, h: 2, draw: dovecotes },
  { id: "duneKiln", name: "Le grand four à briques", w: 2, h: 2, draw: kiln },
  { id: "duneQanat", name: "Le qanat", w: 1, h: 3, draw: qanat },
];

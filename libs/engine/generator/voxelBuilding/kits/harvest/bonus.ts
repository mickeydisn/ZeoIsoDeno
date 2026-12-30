/**
 * The open-air bonus blocks of the harvest camp, the mining camp and the farm: the pine nursery of age 2, the windlass of age 3, the steam saw, the mine track
 * and the thresher of age 5. Each fills its 2 x 2 tiles to their edges, its front at -y, its tall things toward the back
 * (+x, +y), in the colours and the pieces of its age. Pure.
 */
import { belt, crate, drum, flywheel, girder, pipes, rails, sawtooth, wagon } from "../crafts/age5/crafts5Tools.ts";
import { wateringCan } from "./harvest.ts";
import { barrel, barrow, beam, box, cyl, heap, moved, post, sack, smoke, trestle, trunk, type Rng, turned } from "../drawing/hameauOutils.ts";
import { colours } from "../town/placed.ts";
import { type Model, type Primitive, rock, rod, roofY } from "../research/researchTools.ts";
import { thatchRoof } from "../drawing/rustique.ts";

/** The roles of the hamlet tools, coloured as in the mine of age 2. */
const old = colours("mine_fer");
type Role = string | string[];
const pick = (r: Role, i: number) => typeof r === "string" ? r : r[i % r.length];

/** The whole square paved, stone by stone, every other course shifted. */
function paving(roles: string[], a: number, rng: Rng, joint = 0.014): Primitive[] {
  const n = Math.round(1.96 / a), s = 1.96 / n, out: Primitive[] = [box(roles[roles.length - 1], 1.96, 1.96, 0.008, 0, 0, 0)];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i <= n; i++) {
      const x0 = Math.max(-0.98, -0.98 + (i - (j % 2) / 2) * s), x1 = Math.min(0.98, -0.98 + (i + 1 - (j % 2) / 2) * s);
      if (x1 - x0 > 0.05) out.push(box(roles[Math.floor(rng() * roles.length)], x1 - x0 - joint, s - joint, 0.012 + rng() * 0.006, (x0 + x1) / 2, -0.98 + (j + 0.5) * s, 0.008));
    }
  }
  return out;
}
/** Small things strewn over a rectangle: pebbles, chips, grass. */
const strew = (role: Role, x0: number, x1: number, y0: number, y1: number, n: number, r: number, rng: Rng, z = 0.02): Primitive[] =>
  Array.from({ length: n }, (_, i) => rock(pick(role, i), x0 + rng() * (x1 - x0), y0 + rng() * (y1 - y0), z, r * (0.7 + rng() * 0.7), r * (0.7 + rng() * 0.6), r * 0.6, rng, 0.3, 0));
/** Straws lying every way. */
const chaff = (role: Role, x0: number, x1: number, y0: number, y1: number, n: number, rng: Rng, len = 0.1): Primitive[] =>
  Array.from({ length: n }, (_, i) => box(pick(role, i), len * (0.6 + rng() * 0.8), 0.014, 0.008, x0 + rng() * (x1 - x0), y0 + rng() * (y1 - y0), 0.024 + rng() * 0.008, rng() * Math.PI));
const tuft = (x: number, y: number, rng: Rng): Primitive[] => Array.from({ length: 5 }, (_, i) => rod([x, y, 0], [x + Math.cos(i * 1.3) * 0.05, y + Math.sin(i * 1.3) * 0.05, 0.07 + rng() * 0.06], 0.013, 0.003, i % 2 ? "leaf" : "leafC", 4));
/** A lantern on its post, its arm toward -x. */
const lantern = (x: number, y: number, h: number, wood: string, glass = "lit"): Primitive[] => [
  box(wood, 0.065, 0.065, h, x, y, 0), box(wood, 0.24, 0.045, 0.045, x - 0.09, y, h - 0.06), box("iron", 0.14, 0.14, 0.03, x - 0.18, y, h - 0.1), box(glass, 0.1, 0.1, 0.13, x - 0.18, y, h - 0.23), box("iron", 0.12, 0.12, 0.025, x - 0.18, y, h - 0.255),
];

// ---------- age 2: the pine nursery ----------

/** A young pine of height h: its stem and its tiers. */
const pine = (x: number, y: number, z: number, h: number, i = 0): Primitive[] => {
  const out: Primitive[] = [cyl("bark", 0.035 * h + 0.008, h * 0.3, x, y, z, 6)], tiers = h > 0.7 ? 5 : h > 0.28 ? 3 : 2;
  for (let t = 0; t < tiers; t++) {
    const k = t / tiers, r = h * (0.34 - 0.22 * k);
    out.push(cyl((t + i) % 2 ? "leaf" : "leafB", r, h * (1.25 / (tiers + 1)), x, y, z + h * (0.18 + 0.82 * k * 0.82), 8, 0.006));
  }
  return out;
};
/** A wattle fence: stakes and the rods woven in and out between them. */
function wattle(ax: number, ay: number, bx: number, by: number): Primitive[] {
  const l = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.round(l / 0.13)), ux = (bx - ax) / l, uy = (by - ay) / l, out: Primitive[] = [];
  const at = (i: number, side: number, z: number): [number, number, number] => [ax + ux * l * i / n - uy * side, ay + uy * l * i / n + ux * side, z];
  for (let i = 0; i <= n; i++) out.push(cyl("wood2D", 0.022, 0.27 + (i % 3) * 0.012, ...at(i, 0, 0), 5));
  for (let row = 0; row < 4; row++) for (let i = 0; i < n; i++) { const s = (i + row) % 2 ? 0.024 : -0.024; out.push(rod(at(i, s, 0.045 + row * 0.055), at(i + 1, -s, 0.045 + row * 0.055), 0.02, 0.02, row % 2 ? "wood2" : "wood2B", 4)); }
  return out;
}
const pot = (x: number, y: number, z: number, h = 0.13): Primitive[] => [cyl("clay", 0.045, 0.085, x, y, z, 8, 0.064), cyl("clayB", 0.07, 0.02, x, y, z + 0.07, 8), ...pine(x, y, z + 0.085, h)];

function pines(rng: Rng): Primitive[] {
  const out: Primitive[] = [...old([box("earth", 1.96, 1.96, 0.012, 0, 0, 0)]), ...strew(["earth1", "earth1B", "earth1C"], -0.95, 0.95, -0.95, 0.95, 70, 0.07, rng, 0.008)];
  // four beds edged with logs, the pines bigger bed after bed
  const beds: [x: number, y: number, h: number, step: number][] = [[-0.34, -0.3, 0.15, 0.135], [-0.34, -0.02, 0.27, 0.19], [-0.34, 0.29, 0.4, 0.23], [-0.34, 0.66, 0.6, 0.29]];
  for (const [x, y, h, step] of beds) {
    out.push(box("soil", 1.14, 0.22, 0.05, x, y, 0.008), ...[-0.13, 0.13].flatMap((d) => old(trunk([x - 0.6, y + d, 0.035], [x + 0.6, y + d, 0.035], 0.03, "log", "logCut", 6))));
    const n = Math.floor(1.08 / step);
    for (let i = 0; i < n; i++) out.push(...pine(x - 0.54 + (1.08 * (i + 0.5)) / n + (rng() - 0.5) * 0.03, y + (rng() - 0.5) * 0.03, 0.05, h * (0.85 + rng() * 0.3), i));
  }
  // the old mother pine that gives the cones
  out.push(...pine(-0.74, 0.7, 0, 1.45), ...strew(["wood2", "wood2C"], -0.92, -0.55, 0.45, 0.62, 10, 0.035, rng, 0.04));
  // the tool shed, under its thatch
  const sx = 0.62, sy = 0.6;
  for (let k = 0; k < 5; k++) {
    const z = 0.05 + k * 0.095;
    out.push(...old([...[-0.24, 0.24].flatMap((d) => trunk([sx - 0.34, sy + d, z], [sx + 0.34, sy + d, z], 0.052, k % 2 ? "log" : "logB", "logCut", 7)), ...[-0.29, 0.29].flatMap((d) => trunk([sx + d, sy - 0.3, z + 0.045], [sx + d, sy + 0.3, z + 0.045], 0.052, k % 2 ? "logC" : "log", "logCut", 7))]));
  }
  out.push(box("dark", 0.24, 0.03, 0.4, sx - 0.06, sy - 0.29, 0), box("wood2", 0.13, 0.04, 0.4, sx - 0.23, sy - 0.33, 0, -0.5), box("lit", 0.1, 0.03, 0.09, sx + 0.17, sy - 0.29, 0.32), box("wood2D", 0.14, 0.04, 0.02, sx + 0.17, sy - 0.3, 0.3));
  out.push(...old(thatchRoof(sx, sy, 0.52, 0.66, 0.62, 0.26, 5, 4)).map((p) => ({ ...p, role: p.role.replace(/^mine_fer\.thatch(B|C)?$/, (_, t) => t === "B" ? "strawB" : "strawD") })));
  // tools against its wall
  for (const [dx, head] of [[0.14, "spade"], [0.24, "rake"], [0.33, "fork"]] as const) {
    out.push(beam("cut", [sx + dx, sy - 0.43, 0.02], [sx + dx, sy - 0.32, 0.55], 0.024));
    out.push(head === "spade" ? box("iron", 0.085, 0.025, 0.12, sx + dx, sy - 0.435, 0.01) : box("iron", head === "rake" ? 0.14 : 0.09, 0.03, 0.04, sx + dx, sy - 0.43, 0.03));
  }
  // the potting bench, pots on it and under it, rows of pots set out
  out.push(box("wood2B", 0.5, 0.24, 0.04, 0.66, -0.06, 0.26), ...[-0.21, 0.21].flatMap((a) => [-0.08, 0.08].map((b) => box("wood2D", 0.04, 0.04, 0.26, 0.66 + a, -0.06 + b, 0))));
  for (let i = 0; i < 3; i++) out.push(...pot(0.52 + i * 0.14, -0.04, 0.3, 0.14 + (i % 2) * 0.05));
  out.push(rock("soil", 0.86, -0.1, 0.31, 0.07, 0.06, 0.05, rng, 0.3, 0), cyl("clay", 0.05, 0.14, 0.6, -0.08, 0.02, 8, 0.065), cyl("clayB", 0.05, 0.11, 0.76, -0.08, 0.02, 8, 0.065));
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) out.push(...pot(0.38 + i * 0.135, -0.36 - j * 0.14, 0.01, 0.11 + j * 0.025 + rng() * 0.03));
  // the barrow of black earth and young plants, the watering cans, the water butt
  out.push(...old(moved(turned(barrow(rng, ["earthDark", "leaf", "earthDark"], 9), 0.35), -0.22, -0.7)));
  out.push(...wateringCan(0.18, -0.6).concat(wateringCan(0.3, -0.82)).map((p) => ({ ...p, role: p.role === "can" ? "steelB" : p.role })));
  out.push(...old(barrel(-0.76, -0.68, 0.32, 0.15)), cyl("water", 0.11, 0.015, -0.76, -0.68, 0.32, 10), ...old(barrel(0.84, 0.14, 0.24, 0.1)));
  out.push(sack("hideC", 0.86, -0.82, 0, 0.17, rng), sack("hide", 0.7, -0.84, 0, 0.14, rng));
  // the fence all round, open at the front
  for (const [a, b, c, d] of [[-0.95, -0.93, -0.55, -0.93], [0.04, -0.93, 0.95, -0.93], [-0.95, 0.95, 0.95, 0.95], [-0.95, -0.93, -0.95, 0.95], [0.95, -0.93, 0.95, 0.95]]) out.push(...wattle(a, b, c, d));
  for (let i = 0; i < 16; i++) out.push(...tuft(-0.88 + rng() * 1.76, i % 2 ? -0.86 : -0.5 + rng() * 0.06, rng));
  return out;
}

// ---------- age 3: the windlass ----------

const bucket = (x: number, y: number, z: number, rng: Rng, ore: string | null = "copper", k = 1): Primitive[] => [
  cyl("wood2", 0.1 * k, 0.17 * k, x, y, z, 10, 0.125 * k), cyl("iron", 0.11 * k, 0.025 * k, x, y, z + 0.035 * k, 10), cyl("iron", 0.132 * k, 0.025 * k, x, y, z + 0.13 * k, 10),
  ...(ore ? [0, 1, 2, 3, 4].map((i) => rock(i % 2 ? ore : `${ore}^0.2`, x + Math.cos(i * 1.6) * 0.055 * k, y + Math.sin(i * 1.6) * 0.055 * k, z + (i ? 0.18 : 0.22) * k, 0.055 * k, 0.055 * k, 0.05 * k, rng, 0.3, 0)) : [cyl("water", 0.1 * k, 0.01, x, y, z + 0.165 * k, 10)]),
];
const pickaxe = (x: number, y: number, tx: number, ty: number): Primitive[] => [beam("cut", [x, y, 0.02], [tx, ty, 0.5], 0.028), beam("iron", [tx - 0.11, ty, 0.45], [tx, ty, 0.51], 0.038), beam("iron", [tx, ty, 0.51], [tx + 0.11, ty, 0.45], 0.038)];

function winch(rng: Rng): Primitive[] {
  const stones = ["stone1", "stone1B", "stone1C"], x = 0.12, y = 0.22;
  const out: Primitive[] = [...paving(["stone1", "stone1B", "stone1", "flag2C"], 0.22, rng), ...strew(["soil", "earth1C"], -0.9, 0.9, -0.9, 0.9, 40, 0.045, rng, 0.018)];
  // the shaft: two courses of cut stone and their coping
  out.push(cyl("dark", 0.4, 0.02, x, y, 0.025, 14));
  for (let k = 0; k < 3; k++) for (let i = 0; i < 14; i++) { const a = ((i + (k % 2) / 2) / 14) * Math.PI * 2, r = k === 2 ? 0.45 : 0.43; out.push(box(k === 2 ? "lime" : stones[(i + k) % 3], k === 2 ? 0.205 : 0.19, k === 2 ? 0.17 : 0.13, k === 2 ? 0.06 : 0.11, x + Math.cos(a) * r, y + Math.sin(a) * r, 0.02 + k * 0.112, a + Math.PI / 2)); }
  // the frame of iron-bound oak, the great drum, the roof of slate
  const top = 1.42;
  for (const s of [-1, 1]) {
    const px = x + s * 0.58;
    for (const d of [-0.28, 0.28]) out.push(box("limeC", 0.18, 0.18, 0.1, px, y + d, 0.02), box("oak", 0.1, 0.1, top, px, y + d, 0.1), box("iron", 0.115, 0.115, 0.035, px, y + d, 0.3), box("iron", 0.115, 0.115, 0.035, px, y + d, 1.22), beam("oakD", [px, y + d, 1.2], [px - s * 0.26, y + d, top + 0.06], 0.055));
    out.push(box("oakB", 0.09, 0.66, 0.09, px, y, 0.86), box("oakB", 0.09, 0.7, 0.09, px, y, top + 0.05));
  }
  for (const d of [-0.28, 0.28]) out.push(box("oakB", 1.3, 0.085, 0.085, x, y + d, top + 0.06));
  out.push(rod([x - 0.72, y, 0.94], [x + 0.7, y, 0.94], 0.045, 0.045, "iron", 8), rod([x - 0.34, y, 0.94], [x + 0.34, y, 0.94], 0.14, 0.14, "rope", 14));
  for (const d of [-0.36, -0.12, 0.12, 0.36]) out.push(rod([x + d - 0.022, y, 0.94], [x + d + 0.022, y, 0.94], Math.abs(d) > 0.3 ? 0.2 : 0.147, Math.abs(d) > 0.3 ? 0.2 : 0.147, Math.abs(d) > 0.3 ? "oak" : "cut", 14));
  const roof = { half: 0.42, z: top + 0.13, rise: 0.42, eave: 0.07, tiles: ["zinc5D", "steel5B", "zinc5D", "steel5B"], line: "steel5", ridge: "steel5", board: "oakD", courses: 4, thick: 0.05 };
  out.push(...moved(turned(roofY(roof, -0.72, 0.72, true, true), Math.PI / 2), x, y));
  for (const s of [-1, 1]) out.push(beam("oak", [x + s * 0.64, y - 0.38, top + 0.14], [x + s * 0.64, y, top + 0.52], 0.06), beam("oak", [x + s * 0.64, y + 0.38, top + 0.14], [x + s * 0.64, y, top + 0.52], 0.06), box("oakD", 0.06, 0.06, 0.34, x + s * 0.64, y, top + 0.13));
  // the great geared wheel on the near side and its pinion with the crank
  out.push(...flywheel([x - 0.72, y, 0.94], 0.42, 0.09, "x", "oak", "oakB", 8, 18), ...flywheel([x - 0.72, y - 0.5, 0.64], 0.14, 0.07, "x", "iron", "iron4B", 5, 9));
  out.push(box("oakD", 0.1, 0.1, 0.64, x - 0.6, y - 0.5, 0.02), rod([x - 0.72, y - 0.5, 0.64], [x - 0.9, y - 0.5, 0.64], 0.02, 0.02, "iron", 6), beam("iron", [x - 0.88, y - 0.5, 0.64], [x - 0.88, y - 0.62, 0.52], 0.035), rod([x - 0.9, y - 0.62, 0.52], [x - 0.75, y - 0.62, 0.52], 0.028, 0.028, "cut", 6));
  // the rope and the bucket coming up
  out.push(rod([x, y - 0.14, 0.92], [x, y - 0.14, 0.6], 0.016, 0.016, "rope", 4), beam("iron", [x - 0.11, y - 0.14, 0.5], [x, y - 0.14, 0.61], 0.018), beam("iron", [x + 0.11, y - 0.14, 0.5], [x, y - 0.14, 0.61], 0.018), ...bucket(x, y - 0.14, 0.31, rng));
  // the full buckets set down
  for (const [bx, by] of [[-0.2, -0.42], [0.06, -0.5], [0.32, -0.44], [-0.06, -0.7]]) out.push(...bucket(bx, by, 0.02, rng));
  out.push(...bucket(0.54, -0.28, 0.02, rng, null));
  // the heaps of ore in their bays of stone, at the sides
  out.push(...old(heap(["oreCu", "oreCuHi", "oreCuDark"], 0.7, -0.62, 0.25, 0.27, 34, 0.12, 0.34, rng)), ...old(heap(["oreIron", "oreIronHi", "oreIronDark"], -0.66, 0.62, 0.26, 0.26, 28, 0.12, 0.32, rng)));
  for (let i = 0; i < 4; i++) out.push(box(stones[i % 3], 0.16, 0.1, 0.13, 0.42 + i * 0.17, -0.92, 0.02), box(stones[(i + 1) % 3], 0.16, 0.1, 0.13, -0.91 + i * 0.17, 0.92, 0.02), box(stones[(i + 2) % 3], 0.1, 0.16, 0.13, -0.93, 0.36 + i * 0.17, 0.02));
  // the sorting bench, the tools, the props in stock, casks, the lantern
  out.push(box("oakB", 0.56, 0.3, 0.045, -0.6, -0.62, 0.3), ...[-0.23, 0.23].flatMap((a) => [-0.1, 0.1].map((b) => box("oakD", 0.05, 0.05, 0.3, -0.6 + a, -0.62 + b, 0.02))), ...old(heap(["oreCu", "oreCuHi"], -0.7, -0.62, 0.11, 0.09, 8, 0.07, 0.07, rng)).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.35] }) as Primitive));
  out.push(box("iron", 0.16, 0.07, 0.07, -0.45, -0.6, 0.345), beam("cut", [-0.45, -0.6, 0.38], [-0.34, -0.74, 0.38], 0.025));
  out.push(...pickaxe(-0.88, -0.34, -0.88, -0.2), ...pickaxe(-0.74, -0.36, -0.76, -0.22), beam("cut", [-0.6, -0.34, 0.02], [-0.6, -0.21, 0.48], 0.028), box("iron", 0.11, 0.025, 0.13, -0.6, -0.34, 0.01), box("oakB", 0.42, 0.04, 0.05, -0.74, -0.19, 0.4), ...[-0.93, -0.55].map((px) => box("oakD", 0.04, 0.04, 0.45, px, -0.19, 0.02)));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) out.push(...trunk([0.6 + (i + r / 2) * 0.105, 0.5, 0.075 + r * 0.09], [0.6 + (i + r / 2) * 0.105, 0.94, 0.075 + r * 0.09], 0.052, "wood2", "cut", 7));
  out.push(...old(barrel(-0.8, 0.14, 0.32, 0.14)), ...old(barrel(0.84, 0.12, 0.26, 0.11)), ...crate(0.82, -0.14, 0.02, 0.22), sack("hideC", -0.22, 0.82, 0.02, 0.16, rng), sack("hide", 0.02, 0.84, 0.02, 0.15, rng), ...lantern(-0.86, -0.86, 0.9, "oakD"));
  return out;
}

// ---------- age 5: shared ----------

const paved5 = (rng: Rng): Primitive[] => paving(["gro5", "gro5B", "gro5C", "gro5D"], 0.17, rng);
/** A low wall of red brick under its coping of pale stone, from x0 to x1 (or y, `along` "y"). */
const brickWall = (a0: number, a1: number, b: number, h: number, along: "x" | "y" = "x"): Primitive[] => {
  const n = Math.round((a1 - a0) / 0.16), s = (a1 - a0) / n, at = (role: string, la: number, lb: number, hh: number, a: number, z: number) => along === "x" ? box(role, la, lb, hh, a, b, z) : box(role, lb, la, hh, b, a, z);
  return [...Array.from({ length: Math.round(h / 0.07) * n }, (_, k) => { const i = k % n, j = Math.floor(k / n); return at((i + j) % 3 ? "red5" : "red5C", s - 0.012, 0.09, 0.06, a0 + (i + 0.5) * s, 0.02 + j * 0.07); }), at("cem", a1 - a0, 0.13, 0.04, (a0 + a1) / 2, 0.02 + Math.round(h / 0.07) * 0.07)];
};
const steelPost = (x: number, y: number, h: number): Primitive[] => [box("base5", 0.14, 0.14, 0.1, x, y, 0), box("steel5", 0.065, 0.065, h, x, y, 0), box("brass5", 0.085, 0.085, 0.03, x, y, h * 0.62), box("steel5", 0.11, 0.11, 0.04, x, y, h - 0.04)];
const lamp5 = (x: number, y: number, h: number): Primitive[] => [box("base5", 0.14, 0.14, 0.09, x, y, 0), rod([x, y, 0], [x, y, h], 0.03, 0.022, "steel5", 7), rod([x, y, h - 0.04], [x - 0.15, y - 0.05, h + 0.04], 0.014, 0.014, "steel5", 5), cyl("lit4", 0.045, 0.1, x - 0.15, y - 0.05, h - 0.1, 8, 0.065), cyl("steel5", 0.11, 0.06, x - 0.15, y - 0.05, h, 10, 0.03)];
const steamCloud = (x: number, y: number, z: number, rng: Rng): Primitive[] => [[0, 0, 0, 0.1], [0.08, 0, 0.13, 0.14], [0.2, 0.03, 0.22, 0.12], [0.02, 0.06, 0.27, 0.1]].map(([a, b, c, r]) => rock("paper", x + a, y + b, z + c, r, r, r * 0.85, rng, 0.04, 1));
/** A spoked wheel of a machine on its axle, standing along x. */
const ironWheel = (x: number, y: number, r: number): Primitive[] => flywheel([x, y, r + 0.01], r, 0.075, "y", "steel5D", "yel5", 8);

// ---------- age 5: the steam saw ----------

/** A stack of sawn planks, on sticks, along x. */
const planks = (x: number, y: number, len: number, rows: number, rng: Rng): Primitive[] => Array.from({ length: rows }, (_, k) => [
  ...[-0.14, -0.047, 0.047, 0.14].map((d, i) => box((i + k) % 3 ? "crate5" : "cut", len - rng() * 0.06, 0.082, 0.032, x + (rng() - 0.5) * 0.04, y + d, 0.05 + k * 0.058)),
  ...[-len * 0.34, len * 0.34].map((a) => box("crate5D", 0.045, 0.4, 0.026, x + a, y, 0.024 + k * 0.058)),
]).flat();

function steamsaw(rng: Rng): Primitive[] {
  const out: Primitive[] = [...paved5(rng), ...strew(["cut", "crate5"], -0.5, 0.85, -0.9, -0.05, 90, 0.026, rng)];
  // the brick wall behind, the stock of planks under its saw-tooth awning
  out.push(...brickWall(-0.96, 0.96, 0.93, 0.28), ...brickWall(0, 0.86, 0.93, 0.28, "y"));
  for (const px of [0.02, 0.86]) for (const py of [0.14, 0.8]) out.push(...steelPost(px, py, 1.02));
  out.push(...girder("steel5", [0.02, 0.14, 0.92], [0.86, 0.14, 0.92], 0.1, 0.03), ...sawtooth(-0.04, 0.9, 0.08, 0.86, 1.02, 0.34, 2, "zinc5", "red5"));
  out.push(...planks(0.44, 0.32, 0.7, 6, rng), ...planks(0.44, 0.7, 0.68, 8, rng));
  // the steam engine on its wheels: teal boiler, firebox, tall chimney, red flywheel
  const ex = -0.5, ey = 0.46;
  out.push(box("steel5", 0.84, 0.36, 0.07, ex, ey, 0.25), ...ironWheel(ex + 0.26, ey - 0.25, 0.25), ...ironWheel(ex + 0.26, ey + 0.25, 0.25), ...ironWheel(ex - 0.28, ey - 0.23, 0.17), ...ironWheel(ex - 0.28, ey + 0.23, 0.17));
  out.push(...drum([ex - 0.1, ey, 0.56], 0.56, 0.22, "x", "teal5", "brass5", "teal5B", 4), box("sig5", 0.24, 0.42, 0.46, ex + 0.3, ey, 0.31), box("cem", 0.27, 0.45, 0.035, ex + 0.3, ey, 0.77), box("steel5D", 0.02, 0.2, 0.16, ex + 0.425, ey, 0.4), box("lit4", 0.02, 0.12, 0.08, ex + 0.435, ey, 0.43));
  out.push(cyl("steel5", 0.08, 0.66, ex - 0.3, ey, 0.72, 10), cyl("brass5", 0.095, 0.04, ex - 0.3, ey, 1.02, 10), cyl("steel5D", 0.085, 0.12, ex - 0.3, ey, 1.38, 10, 0.14), ...steamCloud(ex - 0.28, ey, 1.6, rng));
  out.push(cyl("brass5", 0.085, 0.12, ex + 0.02, ey, 0.74, 10, 0.07), cyl("brass5B", 0.07, 0.05, ex + 0.02, ey, 0.86, 10, 0.02), ...flywheel([ex + 0.08, ey - 0.32, 0.7], 0.25, 0.07, "y", "sig5", "sig5B", 6), ...pipes([[ex + 0.02, ey - 0.02, 0.8], [ex + 0.08, ey - 0.24, 0.74]], 0.028, "steel5C"));
  // the great blade on its bench of steel and oak, the log on its carriage
  const bx = 0.02, by = -0.44;
  out.push(box("crate5B", 1.06, 0.42, 0.06, bx, by, 0.29), box("steel5", 1.1, 0.04, 0.05, bx, by - 0.22, 0.3), ...[-0.48, 0, 0.48].flatMap((a) => [-0.17, 0.17].map((b) => box("steel5", 0.065, 0.065, 0.29, bx + a, by + b, 0))), beam("steel5", [bx - 0.48, by - 0.17, 0.05], [bx, by - 0.17, 0.27], 0.035), beam("steel5", [bx, by - 0.17, 0.27], [bx + 0.48, by - 0.17, 0.05], 0.035));
  out.push(...flywheel([bx, by, 0.46], 0.36, 0.035, "y", "steel5C", "steelL", 8, 22), rod([bx, by - 0.045, 0.46], [bx, by + 0.045, 0.46], 0.09, 0.09, "sig5", 10), box("yel5", 0.3, 0.07, 0.07, bx, by + 0.1, 0.35));
  out.push(...trunk([bx - 0.72, by - 0.05, 0.48], [bx - 0.1, by - 0.05, 0.48], 0.13, "wood2", "cut", 10), ...[-0.62, -0.28].flatMap((a) => [box("steel5", 0.06, 0.34, 0.06, bx + a, by - 0.05, 0.3)]));
  out.push(...[0, 1, 2].map((i) => box(i % 2 ? "cut" : "crate5", 0.44, 0.04, 0.22, bx + 0.34, by - 0.09 + i * 0.075, 0.35)));
  // the belt from the flywheel to the blade
  out.push(beam("tar5", [ex + 0.08, ey - 0.33, 0.95], [bx, by + 0.05, 0.58], 0.035), beam("tar5", [ex + 0.08, ey - 0.33, 0.45], [bx, by + 0.05, 0.36], 0.035));
  // the logs waiting, chocked; the offcuts, the sawdust, the tools
  for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) out.push(...trunk([-0.92 + (i + r / 2) * 0.19, -0.3, 0.11 + r * 0.155], [-0.92 + (i + r / 2) * 0.19, 0.16, 0.11 + r * 0.155], 0.095, r % 2 ? "wood2C" : "wood2", "cut", 9));
  out.push(box("steel5", 0.04, 0.3, 0.2, -0.36, -0.07, 0), ...trunk([-0.9, -0.82, 0.1], [-0.34, -0.86, 0.1], 0.085, "wood2", "cut", 9), ...trunk([-0.88, -0.66, 0.085], [-0.42, -0.68, 0.085], 0.07, "wood2C", "cut", 9));
  out.push(cyl("cut", 0.2, 0.17, 0.12, -0.78, 0.02, 10, 0.02), cyl("crate5", 0.14, 0.1, 0.34, -0.72, 0.02, 9, 0.02), cyl("cut", 0.12, 0.09, -0.16, -0.2, 0.02, 9, 0.01), ...planks(0.66, -0.76, 0.52, 3, rng), ...planks(0.7, -0.18, 0.46, 2, rng));
  out.push(cyl("wood2", 0.11, 0.2, -0.14, -0.86, 0.02, 10), beam("cut", [-0.14, -0.86, 0.22], [-0.02, -0.95, 0.42], 0.028), box("steel5C", 0.1, 0.03, 0.08, -0.14, -0.86, 0.2, 0.6));
  out.push(...drum([-0.04, 0.82, 0.16], 0.22, 0.12, "x", "crate5B", "steel5", "crate5D", 3), ...crate(-0.86, 0.8, 0.02, 0.22), ...lamp5(0.9, -0.48, 0.95));
  return out;
}

// ---------- age 5: the mine track ----------

const load = (x: number, y: number, role: string, ores: string[], rng: Rng, l = 0.54): Primitive[] => [
  ...wagon(x, y, role, l), ...[-1, 1].map((s) => box("brass5", 0.025, 0.44, 0.2, x + s * l * 0.28, y, 0.22)),
  ...old(heap(ores, x, y, l * 0.36, 0.13, 18, 0.085, 0.15, rng)).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.39] }) as Primitive),
];

function minetrack(rng: Rng): Primitive[] {
  const A = -0.62, B = -0.08, out: Primitive[] = [box("cemB", 1.96, 1.96, 0.012, 0, 0, 0), ...strew(["gro5C", "cemB", "cem", "gro5"], -0.95, 0.95, -0.95, 0.95, 260, 0.034, rng, 0.012)];
  out.push(...rails(-0.98, 0.98, A, "x", 0.012), ...rails(-0.98, 0.98, B, "x", 0.012));
  // the points: the crossing rails from one track to the other, their sleepers, the lever
  for (let i = 0; i < 7; i++) { const t = i / 6; out.push(box("crate5D", 0.09, 0.5, 0.02, -0.42 + t * 0.84, A + (B - A) * t, 0.022, 0.5)); }
  for (const d of [-0.16, 0.16]) out.push(beam("steelL", [-0.5, A + d, 0.075], [0.5, B + d, 0.075], 0.035));
  out.push(box("steel5", 0.22, 0.13, 0.08, 0.36, -0.86, 0.01), beam("sig5", [0.36, -0.86, 0.07], [0.5, -0.87, 0.5], 0.042), rock("brass5", 0.51, -0.87, 0.53, 0.065, 0.065, 0.065, rng, 0, 1), box("steel5", 0.02, 0.02, 0.02, 0.36, -0.75, 0.05), beam("steel5", [0.36, -0.82, 0.06], [0.2, -0.56, 0.06], 0.02));
  // the wagons, and the buffers
  out.push(...load(-0.62, A, "sig5", ["coal", "coalHi"], rng), ...load(0.66, A, "och5", ["oreIron", "oreIronHi"], rng, 0.46), ...load(-0.42, B, "teal5", ["oreCu", "oreCuHi"], rng));
  out.push(box("sig5", 0.08, 0.5, 0.13, 0.91, B, 0.17), ...[-0.19, 0.19].map((d) => box("steel5", 0.1, 0.08, 0.3, 0.92, B + d, 0)), ...[-0.12, 0.12].map((d) => cyl("brass5", 0.04, 0.03, 0.91, B + d, 0.3, 8)));
  // the loading quay of brick, coped with stone, its goods and its chute
  out.push(box("red5", 1.36, 0.66, 0.32, -0.28, 0.58, 0), box("cem", 1.4, 0.7, 0.05, -0.28, 0.58, 0.32), box("yel5", 1.4, 0.035, 0.015, -0.28, 0.25, 0.37));
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) out.push(box((i + j) % 2 ? "red5B" : "red5C", 0.13, 0.015, 0.07, -0.9 + i * 0.155 + (j % 2) * 0.03, 0.245, 0.03 + j * 0.095));
  for (let k = 0; k < 3; k++) out.push(box("cemB", 0.16, 0.24, 0.11 * (3 - k), 0.48 + k * 0.16, 0.58, 0));
  const up = (prims: Primitive[]) => moved(prims, 0, 0, 0.37);
  out.push(...up([...crate(-0.82, 0.76, 0, 0.25), ...crate(-0.56, 0.8, 0, 0.2, 0.17, 0.25), ...crate(-0.8, 0.74, 0.2, 0.18, 0.15, -0.3), ...drum([-0.32, 0.8, 0.13], 0.2, 0.11, "x", "teal5", "brass5", "teal5B", 3), ...old(heap(["coal", "coalHi", "coalDark"], -0.66, 0.45, 0.24, 0.15, 24, 0.09, 0.2, rng)), sack("hideC", -0.04, 0.82, 0, 0.14, rng), sack("hide", 0.12, 0.78, 0, 0.13, rng), sack("hideC", 0.05, 0.8, 0.12, 0.12, rng)]));
  out.push(beam("steel5", [-0.3, 0.26, 0.4], [-0.3, 0.06, 0.52], 0.04), ...[-0.1, 0.1].map((d) => beam("yel5", [-0.3 + d, 0.32, 0.46], [-0.3 + d, 0.08, 0.4], 0.035)), beam("steel5C", [-0.3, 0.32, 0.43], [-0.3, 0.09, 0.37], 0.17));
  // the yard crane: brick drum, lattice mast and jib, red counterweight, the bucket of ore on its hook
  const cx = 0.62, cy = 0.62, tip: [number, number, number] = [0.02, 0.1, 1.62];
  out.push(cyl("red5B", 0.25, 0.4, cx, cy, 0, 10), cyl("cem", 0.29, 0.05, cx, cy, 0.4, 10), cyl("steel5", 0.2, 0.06, cx, cy, 0.45, 12), ...flywheel([cx, cy - 0.24, 0.7], 0.14, 0.05, "y", "steel5D", "sig5", 6, 10));
  for (const d of [-0.1, 0.1]) out.push(beam("yel5", [cx + d, cy + d, 0.5], [cx + d * 0.4, cy + d * 0.4, 1.56], 0.055), ...girder("yel5", [cx + d * 0.6, cy - d * 0.6, 0.86], [tip[0] + d * 0.3, tip[1] - d * 0.3, tip[2]], 0.13, 0.035));
  out.push(box("yel5B", 0.19, 0.19, 0.08, cx, cy, 1.52), box("steel5", 0.3, 0.22, 0.22, cx + 0.16, cy + 0.14, 0.52, 0.7), box("sig5", 0.24, 0.24, 0.24, cx + 0.24, cy + 0.2, 0.74, 0.7), rod([cx, cy, 1.94], [cx, cy, 1.56], 0.022, 0.022, "steel5", 6), rod([cx, cy, 1.94], [tip[0], tip[1], tip[2] + 0.13], 0.01, 0.01, "steel5D", 4), rod([cx, cy, 1.94], [cx + 0.24, cy + 0.2, 0.98], 0.01, 0.01, "steel5D", 4), rock("brass5", cx, cy, 1.96, 0.045, 0.045, 0.045, rng, 0, 1));
  out.push(rod([tip[0], tip[1] - 0.05, tip[2]], [tip[0], tip[1] + 0.05, tip[2]], 0.07, 0.07, "steel5", 10), rod([tip[0], tip[1], tip[2]], [tip[0], tip[1], 0.99], 0.011, 0.011, "steel5D", 5), ...[-0.12, 0.12].map((d) => rod([tip[0], tip[1], 1.0], [tip[0] + d, tip[1], 0.81], 0.009, 0.009, "steel5D", 4)), cyl("steel5B", 0.11, 0.17, tip[0], tip[1], 0.64, 10, 0.15), cyl("brass5", 0.158, 0.028, tip[0], tip[1], 0.78, 10), ...old(heap(["oreIron", "oreIronHi"], tip[0], tip[1], 0.1, 0.1, 8, 0.065, 0.08, rng)).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.8] }) as Primitive));
  // along the front: spare sleepers and rails, shovels, the heaps, the lamps and the signal
  for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) out.push(box(i % 2 ? "crate5D" : "wood2D", k % 2 ? 0.09 : 0.36, k % 2 ? 0.3 : 0.075, 0.05, -0.74 + (k % 2 ? (i - 1) * 0.13 : 0), -0.89 + (k % 2 ? 0 : (i - 1) * 0.1) + 0.03, 0.02 + k * 0.052));
  for (let i = 0; i < 2; i++) out.push(beam("steelL", [-0.46, -0.92 + i * 0.08, 0.045], [0.06, -0.92 + i * 0.08, 0.045], 0.035));
  out.push(...old(heap(["oreIron", "oreIronHi", "oreIronDark"], 0.78, -0.86, 0.17, 0.12, 20, 0.09, 0.2, rng)), ...old(heap(["coal", "coalHi"], 0.82, 0.18, 0.13, 0.09, 12, 0.08, 0.14, rng)));
  out.push(beam("cut", [0.1, -0.84, 0.04], [0.28, -0.9, 0.04], 0.024), box("steel5C", 0.1, 0.09, 0.02, 0.06, -0.83, 0.03, -0.3));
  out.push(...lamp5(-0.88, 0.16, 1.1), box("steel5", 0.05, 0.05, 0.8, 0.94, -0.34, 0), box("steel5D", 0.09, 0.14, 0.24, 0.94, -0.34, 0.66), rock("sig5", 0.89, -0.34, 0.83, 0.035, 0.035, 0.035, rng, 0, 1), rock("teal5C", 0.89, -0.34, 0.72, 0.035, 0.035, 0.035, rng, 0, 1));
  return out;
}

// ---------- age 5: the thresher ----------

const sheaf = (x: number, y: number, z = 0, lay?: number): Primitive[] => {
  if (lay !== undefined) {
    const at = (d: number): [number, number, number] => [x + Math.cos(lay) * d, y + Math.sin(lay) * d, z + 0.06];
    return [rod(at(-0.14), at(0), 0.06, 0.035, "straw", 8), rod(at(-0.01), at(0.025), 0.042, 0.042, "sig5", 8), rod(at(0.02), at(0.15), 0.035, 0.07, "strawC", 8)];
  }
  return [cyl("straw", 0.095, 0.17, x, y, z, 8, 0.045), cyl("sig5", 0.052, 0.03, x, y, z + 0.14, 8), cyl("strawC", 0.05, 0.13, x, y, z + 0.17, 8, 0.11)];
};
const grainSack = (x: number, y: number, z: number, rng: Rng): Primitive[] => [sack("cemB", x, y, z, 0.16, rng), cyl("crate5D", 0.035, 0.03, x, y, z + 0.14, 6), cyl("cem", 0.04, 0.05, x, y, z + 0.16, 6, 0.06)];
const fork = (x: number, y: number, tx: number, ty: number): Primitive[] => [beam("cut", [x, y, 0.02], [tx, ty, 0.6], 0.024), box("steel5", 0.11, 0.02, 0.02, tx, ty, 0.59), ...[-0.045, 0, 0.045].map((d) => box("steel5", 0.015, 0.015, 0.11, tx + d, ty, 0.6))];

function thresher(rng: Rng): Primitive[] {
  const out: Primitive[] = [...paving(["red5B", "red5", "clayB", "red5B"].map((r) => `${r}`), 0.19, rng), ...chaff(["straw", "strawB", "strawC"], -0.95, 0.95, -0.95, 0.95, 340, rng)];
  // the great rick: a round of straw under its thatched cone, a pole on top
  const rx = 0.52, ry = 0.54;
  out.push(cyl("strawB", 0.38, 0.14, rx, ry, 0.02, 14, 0.42), cyl("straw", 0.42, 0.34, rx, ry, 0.15, 14, 0.44), cyl("strawD", 0.5, 0.05, rx, ry, 0.47, 14, 0.48));
  for (const [r, z, h, role] of [[0.5, 0.5, 0.28, "strawC"], [0.38, 0.72, 0.28, "straw"], [0.25, 0.94, 0.3, "strawC"]] as const) out.push(cyl(role, r, h, rx, ry, z, 14, r * 0.4), cyl("strawB", r * 1.02, 0.025, rx, ry, z, 14, r * 0.96));
  for (let i = 0; i < 44; i++) { const a = i * 2.399, z = 0.04 + (i % 7) * 0.06; out.push(beam(i % 2 ? "strawC" : "strawD", [rx + Math.cos(a) * 0.43, ry + Math.sin(a) * 0.43, z], [rx + Math.cos(a + 0.08) * 0.45, ry + Math.sin(a + 0.08) * 0.45, z + 0.11], 0.018)); }
  out.push(rod([rx, ry, 1.18], [rx, ry, 1.46], 0.022, 0.016, "crate5D", 6), box("sig5", 0.16, 0.012, 0.09, rx + 0.08, ry, 1.34));
  // the thresher: a tall red box edged with gold, its hopper, its wheels
  const x = -0.3, y = 0.26;
  out.push(box("sig5", 0.9, 0.42, 0.5, x, y, 0.25), box("yel5", 0.96, 0.48, 0.05, x, y, 0.75), box("yel5", 0.94, 0.46, 0.035, x, y, 0.24), box("sig5B", 0.56, 0.36, 0.14, x - 0.1, y, 0.8), box("yel5B", 0.62, 0.42, 0.035, x - 0.1, y, 0.94), box("steel5D", 0.42, 0.26, 0.012, x - 0.1, y, 0.975));
  for (const d of [-0.44, -0.15, 0.15, 0.44]) out.push(box("yel5", 0.035, 0.015, 0.5, x + d, y - 0.215, 0.25));
  out.push(box("yel5B", 0.24, 0.012, 0.1, x - 0.29, y - 0.215, 0.6), box("cem", 0.2, 0.014, 0.018, x - 0.29, y - 0.217, 0.64));
  for (const [dx, r] of [[-0.3, 0.17], [0.3, 0.23]] as const) for (const s of [-1, 1]) out.push(...ironWheel(x + dx, y + s * 0.28, r));
  out.push(...flywheel([x + 0.06, y - 0.27, 0.66], 0.17, 0.05, "y", "yel5", "steel5", 6), ...flywheel([x + 0.34, y - 0.3, 0.62], 0.09, 0.045, "y", "steel5D", "yel5", 4));
  out.push(beam("tar5", [x + 0.06, y - 0.28, 0.83], [x + 0.34, y - 0.31, 0.71], 0.028), beam("tar5", [x + 0.06, y - 0.28, 0.49], [x + 0.34, y - 0.31, 0.53], 0.028));
  // sheaves going in, the elevator carrying the straw to the rick
  out.push(...sheaf(x - 0.2, y - 0.02, 0.9, 0.3), ...sheaf(x - 0.02, y + 0.08, 0.92, -0.5), ...sheaf(x - 0.1, y - 0.06, 0.98, 1.4));
  out.push(...belt([x + 0.46, y, 0.34], [rx - 0.06, ry - 0.22, 0.96], 0.24), ...[0.25, 0.55, 0.82].map((t) => rock("strawC", x + 0.46 + (rx - 0.06 - x - 0.46) * t, y + (ry - 0.22 - y) * t, 0.4 + 0.62 * t, 0.11, 0.09, 0.07, rng, 0.35, 0)));
  // the portable engine that drives it, its long belt
  const ex = -0.56, ey = -0.66;
  out.push(box("steel5", 0.56, 0.28, 0.06, ex, ey, 0.2), ...[[-0.18, 0.13], [0.2, 0.18]].flatMap(([dx, r]) => [-1, 1].flatMap((s) => ironWheel(ex + dx, ey + s * 0.19, r))));
  out.push(...drum([ex - 0.06, ey, 0.43], 0.38, 0.16, "x", "teal5", "brass5", "teal5B", 3), box("sig5", 0.16, 0.3, 0.34, ex + 0.22, ey, 0.25), box("lit4", 0.015, 0.1, 0.07, ex + 0.305, ey, 0.31), cyl("steel5", 0.055, 0.3, ex - 0.2, ey, 0.56, 10), cyl("steel5D", 0.06, 0.08, ex - 0.2, ey, 0.86, 10, 0.1), ...old(smoke(ex - 0.18, ey, 1.02, 2, rng, 0.085)), cyl("brass5", 0.06, 0.09, ex + 0.04, ey, 0.57, 8, 0.04));
  out.push(...flywheel([ex + 0.06, ey + 0.2, 0.55], 0.18, 0.055, "y", "sig5", "sig5B", 6));
  out.push(beam("tar5", [ex + 0.06, ey + 0.21, 0.73], [x + 0.06, y - 0.28, 0.82], 0.03), beam("tar5", [ex + 0.06, ey + 0.21, 0.37], [x + 0.06, y - 0.28, 0.5], 0.03));
  // the sheaves waiting: a row of stooks and a pile laid head to tail
  for (const [sx, sy] of [[-0.84, 0.66], [-0.62, 0.74], [-0.4, 0.68], [-0.2, 0.78], [-0.82, 0.88], [-0.54, 0.9], [0, 0.66], [-0.82, 0.36], [-0.86, 0.1]]) out.push(...sheaf(sx, sy));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) out.push(...sheaf(-0.82 + (i + r / 2) * 0.01, -0.2 + (i + r / 2) * 0.12 - 0.02, r * 0.09, r % 2 ? Math.PI : 0));
  // the sacks filled, on their boards, the scales, the cask, the crate, the forks
  out.push(box("crate5D", 0.56, 0.3, 0.035, 0.18, -0.6, 0.015));
  for (const [sx, sy, sz] of [[0, -0.66, 0.04], [0.18, -0.66, 0.04], [0.36, -0.64, 0.04], [0.09, -0.54, 0.04], [0.27, -0.53, 0.04], [0.09, -0.63, 0.19], [0.27, -0.61, 0.19]]) out.push(...grainSack(sx, sy, sz, rng));
  for (const [sx, sy] of [[0.04, -0.14], [0.2, -0.2]]) out.push(...grainSack(sx, sy, 0.02, rng));
  out.push(cyl("yel5", 0.04, 0.012, -0.06, -0.86, 0.3, 8), box("steel5", 0.3, 0.18, 0.05, 0.04, -0.86, 0.02), box("steel5", 0.035, 0.035, 0.28, -0.06, -0.86, 0.05), beam("brass5", [-0.06, -0.86, 0.3], [0.14, -0.86, 0.33], 0.022), ...grainSack(0.09, -0.86, 0.07, rng));
  out.push(...trestle(0.5, -0.84, 0.2, 0.2), ...trestle(0.82, -0.84, 0.2, 0.2), box("crate5B", 0.44, 0.2, 0.03, 0.66, -0.84, 0.2), cyl("teal5", 0.06, 0.13, 0.56, -0.84, 0.23, 8, 0.045), cyl("cem", 0.045, 0.06, 0.7, -0.82, 0.23, 8), rock("ochre", 0.8, -0.86, 0.25, 0.07, 0.05, 0.035, rng, 0.2, 0));
  out.push(...drum([0.72, -0.56, 0.17], 0.24, 0.13, "x", "crate5B", "steel5", "crate5D", 3), ...crate(0.72, -0.28, 0.02, 0.24), ...crate(0.74, -0.27, 0.21, 0.16, 0.13, 0.35), ...fork(0.56, -0.12, 0.54, 0.02), ...fork(0.9, -0.02, 0.86, 0.12), post(0.9, -0.14, 0.3, 0.03, "crate5D"), ...lamp5(0.9, -0.66, 0.9));
  return out;
}

const whole = (draw: (rng: Rng) => Primitive[]): Model => ({ w: 2, d: 2, parts: { a: draw } });
export const BONUS_MODELS: Record<string, Model> = Object.fromEntries(Object.entries({ pines, winch, steamsaw, minetrack, thresher }).map(([k, draw]) => [k, whole(draw)]));

/**
 * Homes, ages 2 and 3, as modules that join: the log cabin and the big lodge (age 2, after kits/charpente.ts), and the
 * half-timbered family (age 3, after kits/house3.ts) made larger: long wings, jettied houses, a gate passage, a workshop
 * under a dwelling, a corner turret, a garden court with its well. Pure.
 */
import { archN, beam, box, bush, chimney, cyl, dormer, flat, gableWall, type HallStyle, joinedHall, type Model, moved, pane, polar, type Primitive, Q, type Rng, rock, rod, type Roof, roofY, sheet, spun, stump, TAU, turned } from "./homesTools.ts";

// ---------- age 2 ----------

const STRAW: Roof = { half: 1.1, z: 0.98, rise: 1.18, eave: 0.24, tiles: ["straw", "strawB", "straw", "strawC"], line: "strawD", ridge: "strawD", board: "logD", courses: 5, thick: 0.09 };
const SHAKES: Roof = { half: 1.1, z: 1.86, rise: 1.2, eave: 0.2, tiles: ["shake", "shakeB", "shake"], line: "shakeD", ridge: "logD", board: "logD", courses: 7, thick: 0.08 };
/** Round logs laid along N, their ends crossed at a corner. */
const logs = (x0: number, x1: number, y: number, z: number, n: number): Primitive[] => Array.from({ length: n }, (_, i) => rod([x0 - (x0 > -1.2 && i < n - 1 ? 0.12 : 0), y, z + i * 0.17], [x1 + (x1 < 1.2 && i < n - 1 ? 0.12 : 0), y, z + i * 0.17], 0.092, 0.092, i % 2 ? "log" : "logB", 7));
const cabinDoor = (y: number, h: number): Primitive[] => [box("logD", 0.62, 0.09, h + 0.08, 0, y - 0.07, 0), box("woodD", 0.46, 0.09, h, 0, y - 0.085, 0), ...[-0.12, 0, 0.12].map((x) => box("logD", 0.014, 0.1, h, x, y - 0.088, 0)), box("stone1", 0.6, 0.3, 0.08, 0, y - 0.24, 0)];

const CABIN: HallStyle = {
  roof: STRAW,
  body: (x0, x1, y0, y1) => [box("logD", x1 - x0 - 0.06, y1 - y0 - 0.06, 0.95, (x0 + x1) / 2, (y0 + y1) / 2, 0)],
  wall: (x0, x1, door, gable) => [
    box("stone1B", x1 - x0 + 0.1, 0.16, 0.12, (x0 + x1) / 2, -1.08, 0), ...logs(x0, x1, -1.05, 0.2, 5), ...(door ? cabinDoor(-1.08, 0.68) : []),
    ...(door ? [-0.72, 0.72] : [-0.7, 0.1, 0.72]).flatMap((x) => pane(x, -1.15, 0.42, { w: 0.26, h: 0.26, frame: "cut", bar: "logD", shutter: "redP" })),
    ...(gable ? [gableWall("log", 1.1, 0.98, 1.18, -1.06, 0.1), ...[0.2, 0.45, 0.7].map((k) => box("logB", 2.1 * (1 - k), 0.05, 0.05, 0, -1.08, 0.98 + k * 1.18 - 0.12)), ...pane(0, -1.08, 1.24, { w: 0.2, h: 0.22, frame: "cut", bar: "logD" }), ...[-1, 1].map((s) => beam("logD", [s * 0.02, -1.36, 2.1], [-s * 0.2, -1.36, 2.42], 0.07))] : []),
  ],
  crown: (part) => part === "Lone" || part === "Line" ? [box("stone1B", 0.36, 0.34, 0.8, 0.22, 0.6, 1.72), box("stone1C", 0.42, 0.4, 0.07, 0.22, 0.6, 2.5)] : [],
};
const LODGE: HallStyle = {
  roof: SHAKES,
  body: (x0, x1, y0, y1) => [box("logD", x1 - x0 - 0.06, y1 - y0 - 0.06, 1.84, (x0 + x1) / 2, (y0 + y1) / 2, 0)],
  wall: (x0, x1, door, gable) => [
    box("stone1B", x1 - x0 + 0.1, 0.16, 0.14, (x0 + x1) / 2, -1.08, 0), ...logs(x0, x1, -1.05, 0.22, 5), box("ochreP", x1 - x0 + 0.06, 0.2, 0.07, (x0 + x1) / 2, -1.06, 1.0),
    box("woodD", x1 - x0, 0.14, 0.8, (x0 + x1) / 2, -1.06, 1.05), ...Array.from({ length: Math.round((x1 - x0) / 0.2) }, (_, i) => box("logD", 0.02, 0.15, 0.8, x0 + 0.1 + i * 0.2, -1.063, 1.05)), ...(door ? cabinDoor(-1.08, 0.74) : []),
    ...(door ? [-0.72, 0.72] : [-0.7, 0.05, 0.75]).flatMap((x) => pane(x, -1.15, 0.42, { w: 0.24, h: 0.28, frame: "cut", bar: "logD" })), ...[-0.7, 0, 0.7].flatMap((x) => pane(x, -1.13, 1.28, { w: 0.24, h: 0.32, frame: "cut", bar: "logD", shutter: "redP", lit: x === 0 })),
    ...(gable ? [gableWall("woodD", 1.1, 1.86, 1.2, -1.06, 0.1), rod([0, -1.05, 2.3], [0, -1.12, 2.3], 0.24, 0.24, "ochreP", 14), rod([0, -1.08, 2.3], [0, -1.14, 2.3], 0.13, 0.13, "redP", 12), ...[-1, 1].map((s) => beam("logD", [s * 0.02, -1.33, 3.02], [-s * 0.22, -1.33, 3.36], 0.07))] : dormer(0, SHAKES, "woodD", "cut", 0.5, 0.4)),
  ],
  crown: (part) => part === "Lone" || part === "Line" ? [box("stone1B", 0.36, 0.34, 0.9, 0.22, 0.6, 2.6), box("stone1C", 0.42, 0.4, 0.07, 0.22, 0.6, 3.48)] : [],
};

// ---------- age 3 ----------

/** One floor of oak frame along N, its face at y: infill, sill, plate, posts, braces; the panels with a cross or a bend. */
function frame(x0: number, x1: number, y: number, z0: number, z1: number, infill: string, pattern: number): Primitive[] {
  const n = Math.round((x1 - x0) / 0.375), w = (x1 - x0) / n, f = y - 0.012, out: Primitive[] = [box(infill, x1 - x0, 0.08, z1 - z0, (x0 + x1) / 2, y + 0.04, z0)];
  for (const z of [z0, z1 - 0.075]) out.push(box("oak", x1 - x0 + 0.03, 0.05, 0.075, (x0 + x1) / 2, f, z));
  for (let i = 0; i <= n; i++) out.push(box("oak", i % n ? 0.05 : 0.09, 0.05, z1 - z0, x0 + i * w, f, z0));
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w + 0.03, b = a + w - 0.06, d = (u: [number, number], v: [number, number]) => out.push(beam("oak", [u[0], f, u[1]], [v[0], f, v[1]], 0.042)), lo = z0 + 0.07, hi = z1 - 0.08, k = (i + pattern) % 4;
    if (i === 0) d([a, lo], [b, hi]);
    else if (i === n - 1) d([b, lo], [a, hi]);
    else if (k === 1) d([a, lo], [b, (lo + hi) / 2]), d([b, lo], [a, (lo + hi) / 2]), d([a, (lo + hi) / 2], [b, (lo + hi) / 2]);
    else if (k === 3) d([a, lo], [(a + b) / 2, (lo + hi) / 2]), d([(a + b) / 2, (lo + hi) / 2], [b, lo]);
  }
  return out;
}
const footing = (x0: number, x1: number, y: number, h = 0.22): Primitive[] => [box("footD", x1 - x0 + 0.08, 0.12, h, (x0 + x1) / 2, y + 0.02, 0), box("footP", x1 - x0 + 0.1, 0.15, 0.045, (x0 + x1) / 2, y + 0.02, h - 0.03), ...Array.from({ length: Math.round((x1 - x0) / 0.3) }, (_, i) => box(i % 2 ? "foot" : "footP", 0.2, 0.03, h * 0.4, x0 + 0.16 + i * 0.3, y - 0.035, i % 2 ? 0.02 : h * 0.4))];
/** The carved beam and the joist ends under a floor that stands out. */
const jetty = (x0: number, x1: number, y: number, z: number, out = 0.1): Primitive[] => [box("oakB", x1 - x0 + 0.1, out + 0.1, 0.075, (x0 + x1) / 2, y - out / 2, z), ...Array.from({ length: Math.round((x1 - x0) / 0.28) }, (_, i) => box("oak", 0.06, out + 0.06, 0.08, x0 + 0.14 + i * 0.28, y - out / 2 - 0.01, z - 0.075))];
const door3 = (y: number, z = 0): Primitive[] => [...archN(0, y - 0.03, 0.42, z, 0.82, "footP", "woodD", false, 0.05), ...[-0.1, 0, 0.1].map((x) => box("oakB", 0.014, 0.05, 0.7, x, y - 0.07, z + 0.02)), rock("gold", 0.13, y - 0.1, 0.4, 0.025, 0.025, 0.025, () => 0.5, 0, 0), box("footP", 0.66, 0.28, 0.07, 0, y - 0.16, 0)];
const gable3 = (r: Roof, y: number): Primitive[] => [
  gableWall("infill", r.half, r.z, r.rise, y, 0.1), box("oak", r.half * 2, 0.06, 0.08, 0, y - 0.012, r.z), box("oak", r.half * 1.15, 0.05, 0.06, 0, y - 0.012, r.z + r.rise * 0.42), box("oak", 0.06, 0.05, r.rise * 0.9, 0, y - 0.01, r.z),
  ...[-1, 1].flatMap((s) => [beam("oak", [s * r.half * 0.62, y - 0.014, r.z + 0.05], [s * r.half * 0.24, y - 0.014, r.z + r.rise * 0.42], 0.045), beam("oak", [s * r.half * 0.24, y - 0.014, r.z + 0.05], [s * r.half * 0.5, y - 0.014, r.z + r.rise * 0.42], 0.045)]),
  ...pane(0, y - 0.02, r.z + r.rise * 0.44, { w: 0.2, h: 0.24, frame: "oak", lit: true }),
];

const roof3 = (z: number, rise: number, k: "L" | "M"): Roof => ({ half: 1.12, z, rise, eave: 0.16, tiles: [`tile${k}`, `tile${k}B`], line: `tile${k}D`, ridge: `tile${k}D`, board: "oak", courses: 7, thick: 0.07 });
const WING3 = roof3(1.06, 1.16, "L"), HOUSE3 = roof3(2.02, 1.24, "M");
const core = (role: string, h: number) => (x0: number, x1: number, y0: number, y1: number): Primitive[] => [box(role, x1 - x0, y1 - y0, h, (x0 + x1) / 2, (y0 + y1) / 2, 0)];

/** Two floors, the lower one drawn in under the jetty. */
const twoFloors = (low: string, up: string) => (x0: number, x1: number, y0: number, y1: number): Primitive[] => {
  const pull = (v: number) => Math.abs(v) > 1.3 ? v : Math.sign(v) * 1.09;
  return [...core(low, 1.04)(pull(x0), pull(x1), pull(y0), pull(y1)), ...moved(core(up, 0.96)(x0, x1, y0, y1), 0, 0, 1.04)];
};

/** The longhouse wing: one floor under orange tiles. */
const wing: HallStyle = {
  roof: WING3, body: core("infillL", 1.04),
  wall: (x0, x1, door, gable) => [...footing(x0, x1, -1.12), ...frame(x0, x1, -1.12, 0.22, 0.97, "infillL", 1), ...(door ? door3(-1.12) : []), ...(door ? [-0.75, 0.75] : [-0.75, 0, 0.75]).flatMap((x) => pane(x, -1.14, 0.48, { w: 0.24, h: 0.3, frame: "oak", shutter: "green", flowers: x < 0, lit: x > 0.5 })), ...(gable ? gable3(WING3, -1.12) : dormer(0, WING3, "infill", "oak", 0.4, 0.3))],
  crown: (part) => part === "End" || part === "Line" ? chimney(0.2, 0.75, 1.85, 0.72, "brick", "brickP") : [],
};
/** The jettied house: two floors, its upper one standing out. */
const house: HallStyle = {
  roof: { ...HOUSE3, half: 1.18 }, body: twoFloors("infill", "infill"),
  wall: (x0, x1, door, gable) => {
    const a = x0 > -1.3 ? -1.12 : x0, b = x1 < 1.3 ? 1.12 : x1;
    return [...footing(a, b, -1.1, 0.24), ...frame(a, b, -1.1, 0.24, 1.0, "infill", 0), ...jetty(x0, x1, -1.12, 1.0), ...frame(x0, x1, -1.2, 1.07, 1.93, "infill", 2), ...(door ? door3(-1.1) : []),
      ...(door ? [-0.75, 0.75] : [-0.75, 0, 0.75]).flatMap((x) => pane(x, -1.12, 0.46, { w: 0.24, h: 0.32, frame: "oak", shutter: "green" })), ...[-0.75, 0, 0.75].flatMap((x) => pane(x, -1.22, 1.38, { w: 0.26, h: 0.36, frame: "oak", shutter: x ? "greenB" : undefined, flowers: true, lit: !x })), ...(gable ? gable3({ ...HOUSE3, half: 1.18 }, -1.2) : [-0.8, 0.8].flatMap((x) => dormer(x, { ...HOUSE3, half: 1.18 }, "infill", "oak", 0.4, 0.34, x > 0)))];
  },
  crown: (part) => part !== "Fork" ? chimney(0.2, 0.8, 2.85, 0.75, "brick", "brickP") : [],
};
/** The workshop floor: brick arches open on a bench and goods, a dwelling above. */
const work: HallStyle = {
  roof: { ...HOUSE3, half: 1.18 }, body: twoFloors("brick", "infill"),
  wall: (x0, x1, door, gable) => {
    const y = -1.1, a = x0 > -1.3 ? -1.12 : x0, b = x1 < 1.3 ? 1.12 : x1, out = [...footing(a, b, y, 0.16), box("brick", b - a, 0.08, 0.84, (a + b) / 2, y + 0.04, 0.16), ...Array.from({ length: 12 }, (_, i) => box("brickP", 0.16, 0.02, 0.05, a + 0.12 + ((i * 0.618) % 1) * (b - a - 0.24), y - 0.004, 0.24 + ((i * 0.381) % 1) * 0.7))];
    for (const x of [-0.74, 0, 0.74]) {
      if (!x && door) { out.push(...door3(y)); continue; }
      out.push(...archN(x, y, 0.52, 0.16, 0.78, "brickP", "dark", false, 0.03), box("woodD", 0.54, 0.2, 0.05, x, y - 0.1, 0.44), box("oakB", 0.5, 0.1, 0.28, x, y - 0.02, 0.16));
      out.push(...(x < 0 ? [cyl("clay", 0.06, 0.12, x - 0.13, y - 0.12, 0.49, 7), cyl("mustard", 0.06, 0.1, x + 0.03, y - 0.12, 0.49, 7), cyl("blue", 0.055, 0.13, x + 0.16, y - 0.12, 0.49, 7)] : [box("cut", 0.3, 0.12, 0.05, x, y - 0.12, 0.49, 0.2), box("iron", 0.05, 0.05, 0.16, x + 0.1, y - 0.12, 0.52)]));
    }
    out.push(...jetty(x0, x1, -1.12, 1.0), ...frame(x0, x1, -1.2, 1.07, 1.93, "infill", 1), ...[-0.75, 0, 0.75].flatMap((x) => pane(x, -1.22, 1.38, { w: 0.26, h: 0.36, frame: "oak", shutter: "blue", lit: x < 0 })));
    // the sign of the trade on its arm
    if (door) out.push(rod([0.36, -1.14, 0.98], [0.36, -1.6, 0.98], 0.018, 0.018, "iron", 5), rod([0.35, -1.45, 0.8], [0.37, -1.45, 0.8], 0.13, 0.13, "gold", 11));
    return [...out, ...(gable ? gable3({ ...HOUSE3, half: 1.18 }, -1.2) : dormer(0, { ...HOUSE3, half: 1.18 }, "infill", "oak", 0.46, 0.36))];
  },
  crown: (part) => part !== "Fork" ? chimney(-0.2, 0.7, 2.75, 1.0, "brick", "brickP", 3) : [],
};

/** A wall along N with an arch one walks through: what is left of it round the hollow, and the ring. */
export function throughWall(x0: number, x1: number, y: number, h: number, w: number, top: number, wall: string, ring: string, t = 0.12): Primitive[] {
  const r = w / 2, spring = top - r, out: Primitive[] = [];
  for (const [a, b] of [[x0, -r], [r, x1]]) out.push(box(wall, b - a, t, h, (a + b) / 2, y + t / 2, 0));
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = -r + (i * w) / n, b = a + w / n, z = (x: number) => spring + Math.sqrt(Math.max(0, r * r - x * x)), s = sheet(wall, [[a, y, z(a)], [b, y, z(b)], [b, y, h], [a, y, h]], t);
    if (s) out.push(s);
  }
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI, x = -Math.cos(a) * (r + 0.04), z = spring + Math.sin(a) * (r + 0.04); out.push(box(i % 2 ? ring : `${ring}^0.12`, 0.1, t + 0.05, 0.15, x, y + t / 2 - 0.02, z - 0.07, 0, 0, a - Q)); }
  for (const s of [-1, 1]) out.push(box(ring, 0.1, t + 0.05, spring, s * (r + 0.04), y + t / 2 - 0.02, 0), box(ring, 0.16, t + 0.09, 0.06, s * (r + 0.04), y + t / 2 - 0.02, spring - 0.04));
  return out;
}
/** The gate: in a row (Line) one walks through it from side to side; at an end its arch has two doors. */
export function gateModel(style: HallStyle, party: string, line: () => Primitive[], marks?: (r: Roof) => Primitive[]): Model {
  const m = joinedHall(style, party, marks);
  return { ...m, parts: { ...m.parts, Line: line } };
}
const gateStyle: HallStyle = { ...house, wall: (x0, x1, door, gable) => [...house.wall(x0, x1, false, gable), ...(door ? [...archN(0, -1.14, 0.8, 0, 0.94, "footP", "woodD", false, 0.06), box("oak", 0.03, 0.06, 0.8, 0, -1.2, 0)] : [])] };
/** Turned as the hall Line: the ridge along y, the passage along x. */
function passage3(): Primitive[] {
  const r = { ...HOUSE3, half: 1.18 }, out: Primitive[] = [box("sett", 2.6, 1.1, 0.02, 0, 0, 0), ...Array.from({ length: 14 }, (_, i) => box(i % 2 ? "settB" : "settC", 0.2, 0.17, 0.012, -1.1 + ((i * 0.618) % 1) * 2.2, -0.4 + ((i * 0.381) % 1) * 0.8, 0.018))];
  for (const s of [-1, 1]) out.push(box("brick", 2.2, 0.9, 1.0, 0, s * 1.05, 0));
  out.push(box("infill", 2.2, 3, 0.94, 0, 0, 1.06), box("oakB", 2.2, 3, 0.07, 0, 0, 1.0));
  const side = [...throughWall(-1.5, 1.5, -1.12, 1.0, 1.06, 0.93, "brick", "footP"), ...jetty(-1.5, 1.5, -1.12, 1.0), ...frame(-1.5, 1.5, -1.2, 1.07, 1.93, "infill", 2), ...[-0.94, 0.94].flatMap((x) => pane(x, -1.12, 0.42, { w: 0.24, h: 0.32, frame: "oak" })), ...[-0.75, 0, 0.75].flatMap((x) => pane(x, -1.22, 1.38, { w: 0.26, h: 0.36, frame: "oak", shutter: "green", flowers: true, lit: x < 0 })), ...dormer(0, r, "infill", "oak", 0.5, 0.42, true), rod([0.7, -1.14, 0.98], [0.7, -1.42, 0.98], 0.016, 0.016, "iron", 5), box("lit", 0.11, 0.11, 0.15, 0.7, -1.42, 0.8), box("iron", 0.15, 0.15, 0.03, 0.7, -1.42, 0.95)];
  out.push(...turned(side, Q), ...turned(side, 3 * Q), ...rowRoof(r, "infill", timbers));
  return [...out, ...chimney(0, 1.0, 3.0, 0.6, "brick", "brickP")];
}
/** The roof of a module in a row, closed at both joints. */
export const rowRoof = (r: Roof, party: string, marks?: (r: Roof) => Primitive[]): Primitive[] => [...roofY(r, -1.5, 1.5, false, false), ...[0, 2].flatMap((s) => turned([gableWall(party, r.half, r.z, r.rise - 0.05, -1.5, 0.06), ...marks?.(r) ?? []], s * Q))];
/** The bare timbers of a wall that stands over a lower neighbour. */
function timbers(r: Roof): Primitive[] {
  const y = -1.503, h = r.half, top = r.z + r.rise - 0.06, at = (x: number) => r.z + r.rise * (1 - Math.abs(x) / h) - 0.1;
  return [box("oak", h * 2 - 0.02, 0.03, 0.08, 0, y, r.z - 0.04), ...(r.z > 1.5 ? [box("oak", h * 2 - 0.02, 0.03, 0.07, 0, y, 1.04)] : []), ...[-0.75, -0.38, 0, 0.38, 0.75].map((x) => box("oak", 0.05, 0.03, (x ? at(x) : top - 0.05) - (r.z > 1.5 ? 1.04 : r.z), x, y, r.z > 1.5 ? 1.04 : r.z)), ...(r.z > 1.5 ? [-1, 1].map((s) => beam("oak", [s * (h - 0.05), y, 1.1], [s * 0.75, y, r.z - 0.05], 0.045)) : []), box("oak", h * 1.05, 0.03, 0.06, 0, y, r.z + r.rise * 0.44)];
}
/** A covered way of one tile between two houses, along y. */
export function gallery(tile: string, post: string, floor: string): Model {
  return { w: 1, d: 1, parts: { Lone: () => [box(floor, 0.84, 1, 0.05, 0, 0, 0), ...[-1, 1].flatMap((s) => [box(post, 0.07, 1, 0.08, s * 0.38, 0, 0.92), ...[-0.42, 0, 0.42].flatMap((y) => [box(post, 0.07, 0.07, 0.92, s * 0.38, y, 0.03)])]), ...roofY({ half: 0.42, z: 1.0, rise: 0.42, eave: 0.08, tiles: [tile, `${tile}B`], line: `${tile}D`, ridge: `${tile}D`, board: post, courses: 3, thick: 0.045 }, -0.5, 0.5, false, false)] } };
}

/** The corner turret: a stair in a round tower, framed above, under a tall plum cone. */
function turret3(rng: Rng): Primitive[] {
  const n = 12, r = 0.72, out: Primitive[] = [...spun([[r + 0.06, 0], [r + 0.04, 0.24]], n, (i) => i % 2 ? "foot" : "footP"), ...spun([[r, 0.22], [r, 1.5]], n, (i, k) => (i + k) % 3 ? "brick" : "brickP^-0.2"), ...spun([[r, 1.46], [r + 0.11, 1.56], [r + 0.11, 1.66]], n, () => "oak"), ...spun([[r + 0.08, 1.64], [r + 0.08, 2.62]], n, () => "infill"), ...spun([[r + 0.11, 2.52], [r + 0.11, 2.62]], n, () => "oak")];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, R = r + 0.09, p = (t: number, z: number): [number, number, number] => [Math.cos(t) * R, Math.sin(t) * R, z];
    out.push(beam("oak", p(a, 1.64), p(a, 2.56), 0.055), beam("oak", p(a, 1.66), p(b, 1.98), 0.04), beam("oak", p(a, 1.98), p(b, 1.98), 0.045));
  }
  for (let i = 0; i < n; i += 2) out.push(...turned(pane(0, -r - 0.07, 2.08, { w: 0.2, h: 0.32, frame: "oak", lit: i % 4 === 0 }), ((i + 0.5) / n) * TAU + Q));
  for (const [a, z] of [[0.4, 0.62], [1.3, 1.0], [-0.55, 0.95], [-1.4, 0.6], [2.6, 0.8]]) out.push(...turned(pane(0, -r + 0.01, z, { w: 0.13, h: 0.28, frame: "footP" }), a));
  out.push(...spun([[r + 0.3, 2.56], [0.72, 3.0], [0.34, 3.75], [0.02, 4.5]], n, (i, k) => (i + k) % 2 ? "tileH" : "tileHB"), ...spun([[r + 0.3, 2.53], [r + 0.3, 2.58]], n, () => "oak"), rock("gold", 0, 0, 4.52, 0.065, 0.065, 0.07, rng, 0, 1), rod([0, 0, 4.5], [0, 0, 4.78], 0.014, 0.014, "gold", 5));
  return [...out, ...archN(0, -r - 0.04, 0.4, 0, 0.8, "footP", "woodD", false, 0.05), box("footP", 0.56, 0.26, 0.07, 0, -r - 0.16, 0)];
}

/** An apple tree, beds, a bench: the trees of the garden court. */
function courtTree(rng: Rng): Primitive[] {
  const out: Primitive[] = [rod([-0.42, 0.42, 0], [-0.38, 0.4, 0.62], 0.07, 0.055, "bark", 7), ...[[0, 0, 0.98, 0.38], [0.24, -0.14, 0.86, 0.26], [-0.22, 0.12, 0.84, 0.26], [0.05, 0.06, 1.24, 0.24]].map(([x, y, z, s], i) => rock(i % 2 ? "leafC" : "leaf", x - 0.38, y + 0.4, z, s, s, s * 0.85, rng, 0.14, 1)), ...Array.from({ length: 7 }, (_, i) => rock("red", -0.4 + Math.cos(i * 1.1) * 0.33, 0.38 + Math.sin(i * 1.1) * 0.33, 0.82 + (i % 3) * 0.12, 0.04, 0.04, 0.04, rng, 0, 0))];
  for (const [x, y, c] of [[0.5, 0.45, "leafC"], [0.5, -0.08, "leaf"], [0.5, -0.6, "leafB"]] as [number, number, string][]) { out.push(box("soil", 0.74, 0.34, 0.06, x, y, 0, 0.04)); for (let i = 0; i < 4; i++) out.push(rock(c, x - 0.26 + i * 0.175, y, 0.11, 0.085, 0.085, 0.08, rng, 0.25, 0), ...(c === "leaf" ? [rock("yellow", x - 0.26 + i * 0.175, y, 0.2, 0.045, 0.045, 0.04, rng, 0.1, 0)] : [])); }
  return [...out, box("cut", 0.62, 0.18, 0.045, -0.42, -0.5, 0.2), ...[-0.65, -0.19].map((x) => box("oakB", 0.06, 0.16, 0.2, x, -0.5, 0)), ...bush(-0.8, -0.1, 0, 0.12, rng)];
}

/** The small orchard: a low wall of stones with a tiled gate, a red and a yellow apple tree, a path, beds, a bench, a straw hive. */
function orchard(rng: Rng): Primitive[] {
  const out: Primitive[] = [], stone = ["foot", "footP", "footD"];
  // the wall, open for the gate in front
  for (let s = 0; s < 4; s++) {
    const spans: [number, number][] = s ? [[-0.93, 0.81]] : [[-0.93, -0.25], [0.25, 0.81]], run: Primitive[] = [];
    for (const [a, b] of spans) {
      const n = Math.max(2, Math.round((b - a) / 0.2)), w = (b - a) / n;
      for (let j = 0; j < 2; j++) for (let i = 0; i < n + j; i++) { const l = Math.max(a, a + (i - j / 2) * w), r = Math.min(b, a + (i + 1 - j / 2) * w); run.push(box(stone[(i * 2 + j + s) % 3], r - l - 0.012, 0.12, 0.1, (l + r) / 2, -0.87, j * 0.1)); }
      run.push(box("footP", b - a + 0.012, 0.15, 0.04, (a + b) / 2, -0.87, 0.2));
    }
    out.push(...turned(run, s * Q));
  }
  for (const [x, y] of [[-0.86, -0.86], [0.86, -0.86], [0.86, 0.86], [-0.86, 0.86]]) out.push(box("foot", 0.16, 0.16, 0.3, x, y, 0), box("footP", 0.18, 0.18, 0.05, x, y, 0.3));
  // the gate under its little roof, the leaf half open
  for (const s of [-1, 1]) out.push(box("oak", 0.08, 0.08, 0.68, s * 0.27, -0.85, 0), beam("oak", [s * 0.27, -0.85, 0.47], [s * 0.13, -0.85, 0.64], 0.035));
  out.push(...moved(turned(roofY({ half: 0.09, z: 0.65, rise: 0.15, eave: 0.05, tiles: ["tileM", "tileMB"], line: "tileMD", ridge: "tileMD", board: "oak", courses: 3, thick: 0.045 }, -0.34, 0.34, true, true), Q), 0, -0.81), box("oak", 0.6, 0.06, 0.06, 0, -0.85, 0.62));
  out.push(...moved(turned([...[-0.1, 0, 0.1].map((x) => box("wood", 0.08, 0.035, 0.34, x + 0.14, 0, 0.04)), box("woodD", 0.3, 0.045, 0.045, 0.14, 0, 0.27)], Q * 0.8), -0.21, -0.82));
  // the way of stones, to the bench
  for (const [x, y] of [[0, -0.82], [0.02, -0.62], [-0.02, -0.42], [0.01, -0.22], [-0.04, -0.02], [-0.2, 0.06], [-0.4, 0.04], [0.02, 0.18]]) out.push(flat(stone[Math.floor(rng() * 2) * 1], 0.09 + rng() * 0.02, 0, 0.022, 8, x, y));
  // the two trees, their apples all round
  for (const [x, y, k, c] of [[-0.45, 0.43, 1, "red"], [0.47, 0.42, 0.92, "yellow"]] as [number, number, number, string][]) {
    out.push(rod([x, y, 0], [x + 0.02, y - 0.01, 0.7 * k], 0.085 * k, 0.055 * k, "bark", 7), beam("bark", [x, y, 0.45 * k], [x + 0.17, y, 0.8 * k], 0.04));
    for (const [i, [u, v, z, r]] of [[0, 0, 1.02, 0.36], [0.2, -0.08, 0.89, 0.24], [-0.19, 0.08, 0.9, 0.25], [0.03, 0.03, 1.29, 0.24]].entries()) out.push(rock(["leaf", "leafC", "leafB", "leafC"][i], x + u * k, y + v * k, z * k, r * k, r * k, r * k * 0.86, rng, 0.14, 1));
    for (let i = 0; i < 11; i++) { const [u, v] = polar((i % 4 === 3 ? 0.22 : 0.36) * k, i * 2.4); out.push(rock(c, x + u, y + v, (0.86 + (i % 4) * 0.13) * k, 0.052, 0.052, 0.052, rng, 0, 0)); }
  }
  // beds edged with boards: cabbages left, flowers right
  for (const [x, flower] of [[-0.48, false], [0.48, true]] as [number, boolean][]) {
    for (const y of [-0.6, -0.3]) {
      out.push(box("woodD", 0.64, 0.27, 0.07, x, y, 0), box("soil", 0.59, 0.22, 0.02, x, y, 0.065));
      for (let i = 0; i < (flower ? 5 : 3); i++) {
        const X = x - 0.2 + i * (flower ? 0.1 : 0.2);
        if (flower) out.push(rock("leaf", X, y, 0.11, 0.07, 0.08, 0.06, rng, 0.2, 0), rock(["rose", "ivory", "yellow", "red", "rose"][(i + (y < -0.5 ? 0 : 2)) % 5], X, y + (i % 2 ? 0.04 : -0.04), 0.18, 0.05, 0.05, 0.045, rng, 0.1, 0));
        else out.push(rock("leafB", X, y, 0.11, 0.1, 0.1, 0.05, rng, 0.25, 0), rock("leafC", X, y, 0.15, 0.07, 0.07, 0.065, rng, 0.12, 1));
      }
    }
  }
  // the bench under the red tree, a basket of apples, the hive on its stone
  out.push(box("cut", 0.54, 0.18, 0.045, -0.5, 0.04, 0.19), box("cut", 0.54, 0.035, 0.11, -0.5, 0.13, 0.29), ...[-0.71, -0.29].map((x) => box("oakB", 0.06, 0.17, 0.34, x, 0.06, 0)));
  out.push(cyl("reed", 0.09, 0.13, -0.12, 0.34, 0, 9, 0.125), cyl("reedB", 0.13, 0.025, -0.12, 0.34, 0.12, 9), ...[[0, 0], [0.06, 0.02], [-0.06, 0.01], [0.01, -0.06], [0, 0.06]].map(([u, v], i) => rock(i % 2 ? "yellow" : "red", -0.12 + u, 0.34 + v, 0.165 + (i ? 0 : 0.03), 0.045, 0.045, 0.045, rng, 0, 0)));
  out.push(box("foot", 0.36, 0.36, 0.15, 0.58, 0.0, 0), box("woodD", 0.4, 0.4, 0.035, 0.58, 0.0, 0.15), ...spun([[0.15, 0.185], [0.17, 0.27], [0.155, 0.36], [0.1, 0.45], [0.01, 0.5]], 10, (_, k) => k % 2 ? "strawB" : "straw", 0.58, 0.0), box("dark", 0.07, 0.03, 0.055, 0.58, -0.17, 0.2));
  return [...out, ...bush(0.14, 0.68, 0, 0.12, rng), ...bush(-0.66, -0.06, 0, 0.09, rng)];
}

/** The garden court of the longhouse: grass, a crooked way of flags, a well under a small tiled roof, two fruit trees. */
function plot(rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < 46; i++) {
    const t = i / 46, a = Math.floor(i / 2) % 2, [x, y] = i % 2 ? [Math.sin(t * 7) * 0.24 + (rng() - 0.5) * 0.4, -2.4 + t * 4.8] : [-2.4 + t * 4.8, Math.cos(t * 6) * 0.2 + (rng() - 0.5) * 0.4];
    out.push(box(["footP", "foot", "settC"][(i + a) % 3], 0.26 + rng() * 0.1, 0.24 + rng() * 0.08, 0.02, x, y, 0, rng() * 1.2));
  }
  out.push(flat("settB", 0.85, 0.002, 0.012, 13), ...spun([[0.42, 0], [0.42, 0.42]], 11, (i) => i % 3 ? "foot" : "footP"), cyl("footP", 0.47, 0.06, 0, 0, 0.42, 11), cyl("water", 0.34, 0.01, 0, 0, 0.475, 11));
  for (const s of [-1, 1]) {
    out.push(box("oak", 0.08, 0.08, 1.2, s * 0.44, 0, 0), beam("oak", [s * 0.44, 0, 0.85], [s * 0.2, 0, 1.2], 0.05));
    const p = sheet("tileM", s > 0 ? [[-0.66, 0.42, 1.14], [-0.66, 0, 1.5], [0.66, 0, 1.5], [0.66, 0.42, 1.14]] : [[-0.66, 0, 1.5], [-0.66, -0.42, 1.14], [0.66, -0.42, 1.14], [0.66, 0, 1.5]], 0.05);
    if (p) out.push(p);
  }
  out.push(rod([-0.7, 0, 1.51], [0.7, 0, 1.51], 0.04, 0.04, "tileMD", 6), rod([-0.44, 0, 1.0], [0.44, 0, 1.0], 0.04, 0.04, "oakB", 7), rod([0, 0, 1.0], [0, 0, 0.72], 0.01, 0.01, "rope", 4), cyl("wood", 0.08, 0.15, 0, 0, 0.58, 8, 0.1));
  for (const [x, y] of [[-1.45, 1.4], [1.5, 1.35]]) out.push(...moved(courtTree(rng).slice(0, 12), x + 0.4, y - 0.4));
  for (const [x, y] of [[1.4, -1.4], [-1.45, -1.35]]) out.push(...[0, 1].flatMap((j) => [box("soil", 1.1, 0.36, 0.06, x, y + j * 0.52 - 0.2, 0, 0.03), ...Array.from({ length: 6 }, (_, i) => rock(["leaf", "leafC", "leafB"][(i + j) % 3], x - 0.45 + i * 0.18, y + j * 0.52 - 0.2, 0.11, 0.085, 0.085, 0.085, rng, 0.25, 0))]));
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; out.push(rock(i % 3 ? "leaf" : ["rose", "yellow", "ivory"][i % 4 % 3], Math.cos(a) * 2.25 * (0.95 + rng() * 0.08), Math.sin(a) * 2.25, 0.06, 0.08, 0.08, 0.08, rng, 0.25, 0)); }
  return [...out, box("cut", 0.7, 0.2, 0.05, 0.2, 1.7, 0.2), ...[-0.05, 0.45].map((x) => box("oakB", 0.06, 0.18, 0.2, x, 1.7, 0))];
}
const barrels = (rng: Rng): Primitive[] => [...[[-0.18, 0.08, 1], [0.16, 0.14, 0.85]].flatMap(([x, y, k]) => [...spun([[0.12 * k, 0], [0.155 * k, 0.17 * k], [0.12 * k, 0.36 * k]], 10, (i) => i % 2 ? "wood" : "cut", x, y), cyl("woodD", 0.115 * k, 0.012, x, y, 0.35 * k, 10), cyl("iron", 0.15 * k, 0.03, x, y, 0.08 * k, 10), cyl("iron", 0.15 * k, 0.03, x, y, 0.25 * k, 10)]), ...bush(0.1, -0.24, 0, 0.11, rng)];
const bench = (rng: Rng): Primitive[] => [box("cut", 0.72, 0.2, 0.05, 0, 0.1, 0.21), ...[-0.27, 0.27].map((x) => box("oakB", 0.06, 0.18, 0.21, x, 0.1, 0)), cyl("clay", 0.1, 0.17, 0.32, -0.22, 0, 9, 0.13), rock("rose", 0.32, -0.22, 0.25, 0.13, 0.13, 0.11, rng, 0.2, 0)];
const lantern = (): Primitive[] => [box("oak", 0.08, 0.08, 1.2, 0, 0, 0), beam("oak", [0, 0, 1.1], [0, -0.3, 1.1], 0.05), beam("oak", [0, 0, 0.85], [0, -0.2, 1.08], 0.04), box("iron", 0.15, 0.15, 0.025, 0, -0.28, 1.03), box("lit", 0.11, 0.11, 0.15, 0, -0.28, 0.88), box("iron", 0.15, 0.15, 0.025, 0, -0.28, 0.86), box("footP", 0.24, 0.24, 0.07, 0, 0, 0)];
const sign = (): Primitive[] => [...[-0.3, 0.3].map((x) => box("oak", 0.07, 0.07, 0.95, x, 0, 0)), box("infill", 0.6, 0.05, 0.4, 0, -0.01, 0.42), box("oakB", 0.68, 0.07, 0.05, 0, -0.01, 0.82), ...[-1, 1].map((s) => box("tileM", 0.46, 0.2, 0.045, s * 0.2, 0, 0.98, 0, 0, s * 0.42)), box("green", 0.2, 0.03, 0.14, 0, -0.045, 0.52), gableWall("tileL", 0.14, 0.66, 0.1, -0.055, 0.02)];

const one = (w: number, d: number, draw: (rng: Rng) => Primitive[]): Model => ({ w, d, parts: { Lone: draw } });
const flowers = (rng: Rng, c: string[]): Primitive[] => Array.from({ length: 9 }, (_, i) => { const x = -0.3 + (i % 5) * 0.15, y = i > 4 ? 0.16 : -0.08; return [rock("leaf", x, y, 0.06, 0.09, 0.09, 0.08, rng, 0.2, 0), rock(c[i % c.length], x, y, 0.17, 0.05, 0.05, 0.05, rng, 0.1, 0)]; }).flat();
export const PLANTS: Model = { w: 1, d: 1, parts: { A: (r) => flowers(r, ["rose", "yellow", "ivory"]), B: (r) => [...bush(-0.12, 0.05, 0, 0.23, r), ...bush(0.24, -0.1, 0, 0.14, r, ["leafC", "leaf"])], C: (r) => flowers(r, ["red", "mustard"]) } };
export const HOMES3: Record<string, Model> = {
  cabin2: joinedHall(CABIN, "logB"), lodge2: joinedHall(LODGE, "woodD"),
  gallery2: gallery("shake", "logD", "wood"), gallery3: gallery("tileM", "oak", "foot"),
  wing3: joinedHall(wing, "infillL", timbers), house3: joinedHall(house, "infill", timbers), work3: joinedHall(work, "infill", timbers), gate3: gateModel(gateStyle, "infill", passage3, timbers), turret3: one(2, 2, turret3), orchard3: one(2, 2, orchard), plot: one(5, 5, plot), sign3: one(1, 1, sign), thing3: { w: 1, d: 1, parts: { A: barrels, B: bench, C: lantern } }, plants3: PLANTS, plants2: PLANTS,
};

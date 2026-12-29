/**
 * The buildings of the monorail: the station of 3 by 2 tiles (and the one at the end of the line) and the stop, in
 * the timber of the workshops: open bays, striped stall, tiled roof, the lift and its great wheel. Drawn along x,
 * the line at `y`, the building behind it. Pure.
 */
import { ball, buffer, FLOOR, place, pylon } from "./monorail.ts";
import { box, cyl, gableWall, type Primitive, rock, rod, sheet } from "./researchTools.ts";

const Q = Math.PI / 2;

/** A clock face on a wall along x at y, looking to -y. */
export const clock = (x: number, y: number, z: number, r: number): Primitive[] => [
  rod([x, y, z], [x, y - 0.02, z], r + 0.028, r + 0.028, "gold", 16), rod([x, y - 0.02, z], [x, y - 0.03, z], r, r, "marble", 16),
  ...Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6; return box("iron", 0.012, 0.008, 0.012, x + Math.cos(a) * r * 0.8, y - 0.033, z + Math.sin(a) * r * 0.8 - 0.006); }),
  rod([x, y - 0.036, z], [x, y - 0.036, z + r * 0.72], 0.01, 0.006, "iron", 4), rod([x, y - 0.038, z], [x + r * 0.5, y - 0.038, z - r * 0.18], 0.012, 0.008, "iron", 4), ball("gold", x, y - 0.042, z, 0.018),
];

export const noise = (n: number) => { const v = Math.sin(n * 91.7) * 24634.6; return v - Math.floor(v); };

/** A slope of square tiles along x from x0 to x1, from its eave (y0, z0) up to its ridge (y1, z1). */
export function tiles(x0: number, x1: number, y0: number, z0: number, y1: number, z1: number, seed: number): Primitive[] {
  const rows = 7, out: Primitive[] = [], len = x1 - x0, n = Math.round(len / 0.17), w = len / n;
  const at = (k: number, lift: number): [number, number] => [y0 + (y1 - y0) * k, z0 + (z1 - z0) * k + lift];
  const quad = (role: string, a: number, b: number, k0: number, k1: number, lift: number, thick: number) => {
    const [ya, za] = at(k0, lift), [yb, zb] = at(k1, 0.004);
    const face = sheet(role, [[a, ya, za], [b, ya, za], [b, yb, zb], [a, yb, zb]], thick);
    if (face) out.push(face);
  };
  quad("stWoodD", x0, x1, 0, 1, -0.05, 0.03);
  for (let i = 0; i < rows; i++) for (let j = -1; j < n; j++) {
    const a = Math.max(x0, x0 + (j + (i % 2) / 2) * w), b = Math.min(x1, x0 + (j + 1 + (i % 2) / 2) * w);
    if (b - a < 0.03) continue;
    const r = noise(seed + i * 37 + j * 5);
    quad(r < 0.45 ? "stTile" : r < 0.75 ? "stTileB" : "stTileC", a + 0.005, b - 0.005, i / rows, (i + 1.08) / rows, 0.028, 0.02);
  }
  return out;
}

export const bar = (a: [number, number, number], b: [number, number, number], r: number, role: string): Primitive => rod(a, b, r, r, role, 4);

/** A heavy post on its stone foot, iron bands round it. */
export const post = (x: number, y: number, z: number, h: number, foot = true): Primitive[] => [
  ...(foot ? [box("stStone", 0.14, 0.14, 0.09, x, y, z)] : []), box("stWood", 0.09, 0.09, h, x, y, z),
  box("iron", 0.1, 0.1, 0.022, x, y, z + h * 0.3), box("iron", 0.1, 0.1, 0.022, x, y, z + h * 0.78),
];

export const lamp = (x: number, y: number, z: number): Primitive[] => [box("iron", 0.075, 0.075, 0.018, x, y, z), box("lit", 0.055, 0.055, 0.08, x, y, z + 0.018), box("iron", 0.08, 0.08, 0.024, x, y, z + 0.098), bar([x, y, z + 0.122], [x, y, z + 0.17], 0.007, "iron")];

const bucket = (x: number, y: number, z: number, load: string): Primitive[] => [cyl("stOchre", 0.05, 0.085, x, y, z, 9, 0.066), cyl("iron", 0.068, 0.014, x, y, z + 0.055, 9), rock(load, x, y, z + 0.09, 0.055, 0.055, 0.035, () => 0.5, 0.2, 0)];

export const keg = (x: number, y: number, z: number): Primitive[] => [cyl("stWoodB", 0.075, 0.19, x, y, z, 10), cyl("iron", 0.083, 0.016, x, y, z + 0.035, 10), cyl("iron", 0.083, 0.016, x, y, z + 0.14, 10), cyl("stOchre", 0.06, 0.008, x, y, z + 0.19, 10)];

export const box3 = (x: number, y: number, z: number, s: number): Primitive[] => [box("stPlank", s, s, s * 0.8, x, y, z), box("stWoodD", s + 0.012, s + 0.012, 0.022, x, y, z + s * 0.6), box("stWoodD", s + 0.012, s + 0.012, 0.022, x, y, z + 0.015)];

/** A bay of a face along x at y = 0, looking to -y, 0.62 wide: what stands in it. */
const BAYS: Record<string, () => Primitive[]> = {
  // the stall: its counter, the goods, the striped awning
  stall: () => [
    box("stWoodD", 0.56, 0.02, 0.5, 0, 0.02, 0.3), box("stPlank", 0.56, 0.17, 0.035, 0, -0.07, 0.3), box("stOchre", 0.54, 0.04, 0.2, 0, -0.1, 0.08), ...[-0.27, 0, 0.27].map((x) => box("stWood", 0.035, 0.06, 0.24, x, -0.115, 0.07)),
    ...[[-0.18, "stOchre"], [-0.07, "stGood"], [0.05, "stGoodB"], [0.17, "stGood"]].map(([x, r], i) => rock(r as string, x as number, -0.08, 0.375 + (i % 2) * 0.012, 0.062, 0.06, 0.05, () => noise(i), 0.25, 0)),
    ...Array.from({ length: 6 }, (_, i) => { const x = -0.25 + i * 0.1, role = i % 2 ? "stWhite" : "stRed"; return [sheet(role, [[x - 0.05, -0.23, 0.63], [x + 0.05, -0.23, 0.63], [x + 0.05, -0.005, 0.8], [x - 0.05, -0.005, 0.8]], 0.022)!, box(role, 0.1, 0.014, 0.055, x, -0.232, 0.575)]; }).flat(),
  ],
  // the open bay: the dark inside, the windlass and its bucket
  winch: () => [
    box("stDark", 0.56, 0.02, 0.72, 0, 0.03, 0.08), rod([-0.2, -0.05, 0.46], [0.16, -0.05, 0.46], 0.075, 0.075, "stPlank", 10), ...[-0.14, -0.04, 0.06].map((x) => rod([x, -0.05, 0.46], [x + 0.025, -0.05, 0.46], 0.082, 0.082, "stWoodB", 10)),
    rod([0.19, -0.08, 0.46], [0.21, -0.08, 0.46], 0.085, 0.085, "iron", 10), bar([0.2, -0.11, 0.37], [0.2, -0.11, 0.55], 0.008, "stOchre"), bar([-0.04, -0.12, 0.46], [-0.04, -0.12, 0.2], 0.008, "stRope"), ...bucket(-0.04, -0.12, 0.11, "stOchre"),
    ...box3(0.19, -0.05, 0.08, 0.14),
  ],
  // the store: barrels, sacks, an axe on the wall
  store: () => [
    box("stDark", 0.56, 0.02, 0.72, 0, 0.03, 0.08), box("stPlank", 0.56, 0.05, 0.14, 0, -0.08, 0.08), ...keg(-0.15, -0.04, 0.09), ...keg(0.02, -0.02, 0.09),
    ...[0.15, 0.22].map((x, i) => rock("stGood", x, -0.05, 0.27 + i * 0.03, 0.08, 0.07, 0.07, () => noise(i + 4), 0.2, 0)),
    bar([0.08, -0.01, 0.46], [0.19, -0.01, 0.7], 0.012, "stPlank"), box("stStone", 0.09, 0.016, 0.07, 0.2, -0.01, 0.66), ...lamp(-0.18, -0.07, 0.52),
  ],
  // the double door and its step
  door: () => [
    box("stStone", 0.54, 0.16, 0.045, 0, -0.08, 0), box("stStoneB", 0.44, 0.08, 0.04, 0, -0.04, 0.045),
    box("stWoodB", 0.46, 0.03, 0.66, 0, -0.005, 0.085), ...[-0.15, -0.075, 0.075, 0.15].map((x) => box("stWoodD", 0.008, 0.036, 0.66, x, -0.007, 0.085)), box("stWoodD", 0.014, 0.04, 0.66, 0, -0.01, 0.085),
    ...[0.2, 0.6].map((z) => box("iron", 0.47, 0.044, 0.03, 0, -0.01, z)), ...[-0.045, 0.045].map((x) => ball("stOchre", x, -0.035, 0.42, 0.018)),
    ...lamp(-0.27, -0.09, 0.56), ...lamp(0.27, -0.09, 0.56),
  ],
  // the shuttered window over its crossed braces
  window: () => [
    box("stStone", 0.56, 0.02, 0.72, 0, 0.02, 0.08), ...[0, 1, 2, 3].map((i) => box("stStoneB", 0.14, 0.026, 0.09, -0.18 + (i % 3) * 0.17, 0.02, 0.1 + i * 0.17)),
    bar([-0.27, -0.005, 0.1], [0.27, -0.005, 0.32], 0.024, "stWood"), bar([-0.27, -0.005, 0.32], [0.27, -0.005, 0.1], 0.024, "stWood"), box("stWood", 0.56, 0.05, 0.05, 0, -0.005, 0.33),
    box("stWood", 0.3, 0.04, 0.3, 0, -0.005, 0.44), box("lit", 0.22, 0.046, 0.22, 0, -0.008, 0.48), box("stWoodD", 0.016, 0.052, 0.22, 0, -0.01, 0.48), box("stWoodD", 0.22, 0.052, 0.016, 0, -0.01, 0.58),
    ...[-0.2, 0.2].map((x) => box("stOrange", 0.09, 0.05, 0.3, x, -0.02, 0.44)), box("stPlank", 0.34, 0.08, 0.03, 0, -0.035, 0.41),
  ],
};

/** A face of the ground floor, `len` along x at y = 0 looking to -y: its bays between heavy posts, and its lintel. */
function face(len: number, bays: string[], wall: number): Primitive[] {
  const w = len / bays.length, out: Primitive[] = [box("stStoneB", len, 0.07, 0.08, 0, 0.01, 0)];
  bays.forEach((b, i) => out.push(...place(BAYS[b](), [-len / 2 + w * (i + 0.5), 0.02, 0])));
  for (let i = 0; i <= bays.length; i++) {
    const x = -len / 2 + 0.05 + ((len - 0.1) * i) / bays.length;
    out.push(...post(x, -0.005, 0, wall));
    for (const d of [-1, 1]) if (Math.abs(x + d * 0.14) < len / 2) out.push(bar([x, -0.02, wall - 0.19], [x + d * 0.14, -0.02, wall - 0.03], 0.022, "stWoodB"));
  }
  out.push(box("stWoodB", len + 0.02, 0.11, 0.07, 0, -0.005, wall - 0.035), box("stOrange", len + 0.04, 0.13, 0.04, 0, -0.01, wall + 0.035));
  for (let i = -len / 2 + 0.12; i < len / 2 - 0.05; i += 0.17) out.push(box("stOrangeD", 0.055, 0.06, 0.05, i, -0.06, wall - 0.02));
  return out;
}

/** The great wheel of the lift, seen across x at y = 0, its hub at z. */
function wheel(z: number, r: number): Primitive[] {
  const at = (i: number, k = 1): [number, number, number] => { const a = (i / 16) * Math.PI * 2; return [Math.cos(a) * r * k, 0, z + Math.sin(a) * r * k]; };
  const out: Primitive[] = [];
  for (let i = 0; i < 16; i++) out.push(bar(at(i), at(i + 1), 0.04, "stOrange"), bar(at(i, 0.8), at(i + 1, 0.8), 0.014, "stOrangeD"));
  for (let i = 0; i < 8; i++) out.push(bar(at(0, 0), at(i * 2, 0.98), 0.02, "stWood"));
  out.push(rod([0, -0.07, z], [0, 0.07, z], 0.055, 0.055, "iron", 8));
  return out;
}

/** The lift about (x, y): a shaft of planks braced in timber from `base` up, its windows, the great wheel on top. */
function hoist(x: number, y: number, base: number, top: number, floors: number[]): Primitive[] {
  const r = 0.27, out: Primitive[] = [];
  const side: Primitive[] = [];
  for (let i = 0; i < 6; i++) side.push(box(i % 2 ? "stPlank" : "stPlankB", 0.088, 0.03, top - base, -0.22 + i * 0.088, -r + 0.02, base));
  // a storey every half unit: its beam and a brace across, a lit window where somebody gets out
  const n = Math.max(1, Math.round((top - base) / 0.5)), h = (top - base) / n;
  for (let i = 0; i <= n; i++) side.push(box("stWoodB", 0.54, 0.055, 0.055, 0, -r, base + i * h - (i ? 0.055 : 0)));
  for (let i = 0; i < n; i++) {
    const z = base + i * h;
    if (floors.some((f) => f >= z - 0.05 && f < z + h - 0.05)) side.push(box("stOrange", 0.24, 0.02, 0.3, 0, -r - 0.004, z + 0.1), box("lit", 0.17, 0.026, 0.22, 0, -r - 0.004, z + 0.14), box("stWoodD", 0.016, 0.034, 0.22, 0, -r - 0.004, z + 0.14));
    else side.push(bar([-r + 0.03, -r - 0.005, z + 0.04], [r - 0.03, -r - 0.005, z + h - 0.08], 0.02, "stWoodB"));
  }
  for (let q = 0; q < 4; q++) out.push(...place(side, [x, y, 0], q * Q));
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) out.push(...post(x + sx * r, y + sy * r, base, top - base, false));
  out.push(box("stOrange", 0.7, 0.7, 0.05, x, y, top), box("stWoodD", 0.6, 0.6, 0.035, x, y, top + 0.05));
  // the trestle of the wheel, the wheel, a bucket hanging from it
  const hub = top + 0.46;
  for (const sy of [-0.13, 0.13]) out.push(bar([x - 0.24, y + sy, top + 0.08], [x, y + sy, hub], 0.036, "stWood"), bar([x + 0.24, y + sy, top + 0.08], [x, y + sy, hub], 0.036, "stWood"), box("stWood", 0.26, 0.04, 0.035, x, y + sy, top + 0.24));
  out.push(...place(wheel(hub, 0.33), [x, y, 0]), bar([x + 0.33, y, hub], [x + 0.33, y - 0.02, hub - 0.28], 0.008, "stRope"), ...bucket(x + 0.33, y - 0.02, hub - 0.37, "stOchre"));
  return out;
}

/** A railing of timber along x on y. */
const rail = (x0: number, x1: number, y: number, z: number): Primitive[] => {
  const n = Math.max(1, Math.round((x1 - x0) / 0.2));
  return [box("stOrange", x1 - x0, 0.05, 0.035, (x0 + x1) / 2, y, z + 0.24), box("stWood", x1 - x0, 0.03, 0.025, (x0 + x1) / 2, y, z + 0.12), ...Array.from({ length: n + 1 }, (_, i) => box("stWood", 0.04, 0.04, 0.25, x0 + (i * (x1 - x0)) / n, y, z))];
};

/** A deck of planks on a beam, from the under side z up to the floor f. */
function deck(x0: number, x1: number, y0: number, y1: number, z: number, f: number): Primitive[] {
  const w = x1 - x0, n = Math.round(w / 0.17), x = (x0 + x1) / 2, y = (y0 + y1) / 2;
  return [box("stWoodB", w, y1 - y0, f - z - 0.02, x, y, z), box("stOrange", w + 0.02, 0.05, 0.05, x, y0 + 0.025, f - 0.05), box("stOrange", w + 0.02, 0.05, 0.05, x, y1 - 0.025, f - 0.05),
    ...Array.from({ length: n }, (_, i) => box(i % 3 ? "stPlank" : "stPlankB", w / n - 0.008, y1 - y0, 0.03, x0 + (w / n) * (i + 0.5), y, f - 0.02))];
}

/** A roof of tiles on posts over the floor f: two slopes along x, the gables in timber, lamps under the front eave. */
function shelter(r0: number, r1: number, front: number, backY: number, f: number, height: number, rise: number): Primitive[] {
  const e0 = front - 0.2, e1 = backY + 0.18, ry = (e0 + e1) / 2, eave = f + height, ridge = eave + rise, cx = (r0 + r1) / 2, out: Primitive[] = [];
  const spots = r1 - r0 > 1.5 ? [r0 + 0.12, cx, r1 - 0.12] : [r0 + 0.12, r1 - 0.12];
  for (const px of spots) for (const py of [front, backY]) {
    out.push(...post(px, py, f, height - 0.02, false));
    for (const d of [-0.2, 0.2]) if (px + d > r0 && px + d < r1) out.push(bar([px, py, eave - 0.27], [px + d, py, eave - 0.05], 0.02, "stWoodB"));
  }
  for (const py of [front, backY]) out.push(box("stWoodB", r1 - r0 - 0.1, 0.09, 0.08, cx, py, eave - 0.09));
  out.push(...tiles(r0, r1, e0, eave - 0.04, ry, ridge, 3), ...tiles(r0, r1, e1, eave - 0.04, ry, ridge, 71));
  out.push(box("stOrange", r1 - r0 + 0.08, 0.11, 0.08, cx, ry, ridge - 0.01), box("stOrange", r1 - r0 + 0.04, 0.06, 0.075, cx, e0, eave - 0.09), box("stOrange", r1 - r0 + 0.04, 0.06, 0.075, cx, e1, eave - 0.09));
  for (const gx of [r0, r1]) {
    out.push(bar([gx, e0 - 0.03, eave - 0.05], [gx, ry, ridge + 0.04], 0.045, "stOrange"), bar([gx, e1 + 0.03, eave - 0.05], [gx, ry, ridge + 0.04], 0.045, "stOrange"));
    const tx = gx === r0 ? gx + 0.08 : gx - 0.08;
    out.push(box("stWoodB", 0.07, e1 - e0 - 0.1, 0.07, tx, ry, eave - 0.07), bar([tx, ry, eave], [tx, ry, ridge - 0.05], 0.03, "stWood"), ...[-1, 1].map((d) => bar([tx, ry, eave + 0.04], [tx, ry + d * (e1 - e0) * 0.23, eave + rise * 0.5], 0.026, "stWood")));
  }
  for (const px of [r0 + 0.4, r1 - 0.4]) out.push(bar([px, e0 + 0.06, eave - 0.1], [px, e0 + 0.06, eave - 0.18], 0.008, "iron"), ...lamp(px, e0 + 0.06, eave - 0.35));
  return out;
}

/** The clock's dormer on the front slope: a little gable looking to -y, its face at y. */
function dormer(x: number, y: number, z: number, depth: number): Primitive[] {
  const half = 0.23, h = 0.3, top = z + h + 0.12, out: Primitive[] = [box("stWood", 0.34, depth, h, x, y + depth / 2, z), box("stOrange", 0.38, 0.06, 0.035, x, y + 0.01, z), ...place([gableWall("stPlank", half - 0.03, z + h, 0.1, 0, 0.03)], [x, y, 0]), ...clock(x, y - 0.005, z + h * 0.55, 0.11)];
  for (const s of [-1, 1]) {
    const face = sheet("stOrange", [[x + s * (half + 0.05), y - 0.06, z + h - 0.04], [x + s * (half + 0.05), y + depth, z + h - 0.04], [x, y + depth, top], [x, y - 0.06, top]], 0.035);
    if (face) out.push(face);
    out.push(bar([x + s * (half + 0.06), y - 0.07, z + h - 0.04], [x, y - 0.07, top], 0.028, "stOrange"));
  }
  out.push(bar([x, y - 0.07, top], [x, y + depth, top], 0.028, "stOrange"), ball("stOchre", x, y - 0.07, top + 0.05, 0.035, 0.045));
  return out;
}

/**
 * The station, 3 tiles along the line by 2 across: a timber house with its stall and open bays below, the platform
 * under a roof of tiles upstairs, the hoist of the lift with its great wheel. The line stays in the open in front.
 * `x, y`: the middle tile on the line; `z`: under the beam.
 */
export function station(x: number, y: number, z: number, terminus = false): Primitive[] {
  const f = z + FLOOR, y0 = y - 0.44, y1 = y + 1.42, mid = (y0 + y1) / 2, deep = y1 - y0, w = 2.9, wall = z - 0.11;
  const out: Primitive[] = [
    box("stStoneB", w + 0.08, deep + 0.08, 0.03, x, mid, 0), box("stDark", w - 0.14, deep - 0.14, wall, x, mid, 0),
    ...place(face(w, ["stall", "winch", "door", "store", "window"], wall), [x, y0, 0]),
    ...place(face(w, ["window", "store", "window", "stall", "window"], wall), [x, y1, 0], Math.PI),
    ...place(face(deep, ["stall", "door", "window"], wall), [x - w / 2, mid, 0], -Q),
    ...place(face(deep, ["window", "winch", "window"], wall), [x + w / 2, mid, 0], Q),
    box("stWoodB", w, deep, 0.05, x, mid, wall + 0.02),
  ];
  // the deck of planks behind the line, and what waits on it
  const back = y + 0.4;
  out.push(...deck(x - w / 2, x + w / 2, back, y1, z, f));
  out.push(...rail(x - 0.62, x + 1.38, y1 - 0.05, f), ...box3(x + 1.22, back + 0.24, f + 0.01, 0.2), ...box3(x + 1.22, back + 0.25, f + 0.17, 0.14), ...keg(x + 1.24, back + 0.56, f + 0.01), ...keg(x + 1.06, back + 0.66, f + 0.01),
    box("stPlank", 0.44, 0.13, 0.03, x + 0.3, y1 - 0.2, f + 0.11), box("stPlank", 0.44, 0.025, 0.11, x + 0.3, y1 - 0.13, f + 0.16), ...[-0.18, 0.18].map((d) => box("iron", 0.03, 0.11, 0.11, x + 0.3 + d, y1 - 0.19, f)));
  // the roof over the platform, its clock in a dormer, the lift and its wheel
  const roofY0 = back + 0.06, roofY1 = y1 - 0.08;
  out.push(...shelter(x - 0.62, x + 1.5, roofY0, roofY1, f, 1.2, 0.68), ...dormer(x + 0.5, roofY0 - 0.14, f + 1.2, 0.5));
  out.push(...hoist(x - 1.04, y + 1.02, f, f + 1.62, [f]));
  // the end of the line: a wall of planks upstairs, its clock, the stops
  if (terminus) {
    for (let i = 0; i < 10; i++) out.push(box(i % 2 ? "stPlank" : "stPlankB", 0.07, (back - y0) / 10 - 0.006, 0.75, x + w / 2 - 0.06, y0 + ((back - y0) / 10) * (i + 0.5), f - 0.02));
    out.push(box("stOrange", 0.11, back - y0, 0.06, x + w / 2 - 0.06, (y0 + back) / 2, f + 0.73), ...place(clock(0, 0, 0, 0.13), [x + w / 2 - 0.1, y, f + 0.48], -Q), ...place(clock(0, 0, 0, 0.13), [x + w / 2 - 0.02, y, f + 0.48], Q), ...buffer(x + w / 2 - 0.36, y, z));
  }
  return out;
}

/**
 * A stop: the lift on the tile beside the line at (x, y + 1), the deck beside the line and on the next tile under a
 * small roof of tiles, a trestle holding it. The ground stays free under the line. `g`: the ground; `z`: under the beam.
 */
export function stop(x: number, y: number, g: number, z: number): Primitive[] {
  const f = z + FLOOR, back = y + 0.4, y1 = y + 1.36, x0 = x - 0.4, x1 = x + 1.45;
  return [
    ...pylon(x + 1.02, y + 0.92, g, z - 0.08),
    box("stWoodD", x1 - x0, 0.09, 0.08, (x0 + x1) / 2, back + 0.1, z - 0.08), box("stWoodD", x1 - x0, 0.09, 0.08, (x0 + x1) / 2, y1 - 0.1, z - 0.08),
    ...deck(x0, x1, back, y1, z, f),
    ...rail(x + 0.36, x1 - 0.04, y1 - 0.04, f), ...box3(x1 - 0.18, back + 0.2, f + 0.01, 0.17), ...keg(x1 - 0.2, y1 - 0.24, f + 0.01),
    ...shelter(x + 0.34, x1 - 0.02, back + 0.14, y1 - 0.14, f, 1.14, 0.44),
    box("stStoneB", 0.66, 0.66, 0.06, x, y + 0.95, g), ...hoist(x, y + 0.95, g + 0.06, f + 1.5, [f]),
    ...place(BAYS.door().slice(0, 9), [x, y + 0.95 - 0.3, g + 0.02]),
  ];
}

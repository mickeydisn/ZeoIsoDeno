/**
 * Storage halls of the quarter "Les entrepots": age 5 warehouses of brick with straight zinc gables and a glass monitor
 * (dock5, the passage of gate5), age 6 racks as towers of ivory and glass with goods in their colours (rack6). Pure.
 */
import { beam, box, cyl, JOINS, layer, type Model, moved, type Primitive, Q, ribbon, rock, rod, round, type Rect, runs, type Rng, sheet, sides, slab, spun, TAU, turned, type Vec3, vault } from "../../quarters/electricTools.ts";
import { crate, flywheel } from "../../crafts/age5/crafts5Tools.ts";
import { ringOf } from "../../research/age56/research5Halls.ts";

export type Ax = "x" | "y";
const H = 1.2, M = 1.5, TOP = 1.8;
const pl = (ridge: Ax, nu: number, nv: number, nz: number, c: number): [number, number, number, number] => (ridge === "x" ? [nu, nv, nz, c] : [nv, nu, nz, c]);
const W = (ridge: Ax, u: number, v: number, z: number): Vec3 => (ridge === "x" ? [u, v, z] : [v, u, z]);

/** A straight gabled shed over rect, from z0 to its ridge at z0 + rise along `ridge`; brick or cap at the free ends. */
export function shed(rect: Rect, z0: number, rise: number, ridge: Ax, roof: string, cap: string, c0 = true, c1 = true): Primitive[] {
  const [x0, x1, y0, y1] = rect, [u0, u1, v0, v1] = ridge === "x" ? [x0, x1, y0, y1] : [y0, y1, x0, x1];
  const vc = (v0 + v1) / 2, s = rise / ((v1 - v0) / 2), Hh = z0 + rise;
  const hull = (role: string, ua: number, ub: number): Primitive => ({ shape: "hull", role, planes: [pl(ridge, 0, 0, -1, -z0), pl(ridge, -1, 0, 0, -ua), pl(ridge, 1, 0, 0, ub), pl(ridge, 0, -1, 0, -v0), pl(ridge, 0, 1, 0, v1), pl(ridge, 0, -s, 1, Hh - s * vc), pl(ridge, 0, s, 1, Hh + s * vc)] });
  const ua = u0 + (c0 ? 0.14 : 0), ub = u1 - (c1 ? 0.14 : 0), out: Primitive[] = [hull(roof, ua, ub)];
  if (c0) out.push(hull(cap, u0, ua));
  if (c1) out.push(hull(cap, ub, u1));
  out.push(beam("zinc5D", W(ridge, u0, vc, Hh + 0.02), W(ridge, u1, vc, Hh + 0.02), 0.06));
  return out;
}
/** A monitor: a glass lantern along a ridge along y, one band of constant section, closed at its free ends; bars every third of a tile. */
function monitor(rect: Rect, z0: number, rise: number, c0: boolean, c1: boolean): Primitive[] {
  const [x0, x1, y0, y1] = rect, vc = (x0 + x1) / 2, s = rise / ((x1 - x0) / 2), Hh = z0 + rise, zb = Hh - s * 0.22;
  const a = y0 + (c0 ? 0.25 : 0), b = y1 - (c1 ? 0.25 : 0), mid = (a + b) / 2, L = b - a, hg = Hh + 0.3 - zb;
  const out: Primitive[] = [-0.23, 0.23].map((dx) => box("sky5", 0.03, L, hg, vc + dx, mid, zb));
  out.push(box("zinc5D", 0.56, L, 0.06, vc, mid, Hh + 0.3), box("steel5", 0.5, L, 0.03, vc, mid, zb - 0.02));
  for (const e of [a + 0.015, b - 0.015]) out.push(box("sky5", 0.46, 0.03, hg, vc, e, zb));
  for (let k = 0; k < 9; k++) { const u = -1.5 + 1 / 6 + k / 3; if (u > a + 0.1 && u < b - 0.1) out.push(box("steel5", 0.5, 0.03, hg, vc, u, zb)); }
  for (const [free, e] of [[c0, a], [c1, b]] as const) if (free) out.push(box("steel5", 0.04, 0.04, hg, vc, e, zb));
  return out;
}

const roller = (x: number, y: number, w: number, h: number, z = 0.2, frame = "cem"): Primitive[] => [box(frame, w + 0.12, 0.06, h + 0.08, x, y, z), box("gre6", w, 0.07, h, x, y - 0.01, z), ...Array.from({ length: Math.round(h / 0.1) }, (_, i) => box("gre6B", w, 0.08, 0.02, x, y - 0.01, z + 0.05 + i * 0.1)), ...[-1, 1].map((s) => box("och6", 0.06, 0.09, h, x + s * (w / 2 + 0.03), y - 0.015, z)), box("och6", w * 0.36, 0.09, w * 0.24, x, y - 0.012, z + h * 0.55)];
/** A small square window of brick: a stone sill, a frame of stone, its panes. */
const sq = (x: number, y: number, z: number, s: number, pane = "pane5"): Primitive[] => [box("cem", s + 0.08, 0.05, s + 0.08, x, y, z), box(pane, s, 0.06, s, x, y - 0.01, z), box("cem", 0.02, 0.07, s, x, y - 0.012, z), box("cem", s, 0.07, 0.02, x, y - 0.012, z), box("cemB", s + 0.14, 0.09, 0.04, x, y - 0.02, z - s / 2 - 0.04)];

// ---------- age 5: the warehouse that joins ----------
/** A wooden barrel on the ground with two iron hoops. */
const barrel = (x: number, y: number, z = 0): Primitive[] => [cyl("wood6", 0.09, 0.18, x, y, z, 10, 0.095), cyl("steel5", 0.097, 0.025, x, y, z + 0.04, 10, 0.097), cyl("steel5", 0.097, 0.025, x, y, z + 0.13, 10, 0.097)];
/** A pile of wide crates on the ground against the front wall: two side by side, one on top; plain boxes with darker edge slats. */
const widePile = (x: number): Primitive[] => {
  const out: Primitive[] = [], y = -1.33;
  for (const [cx, z] of [[x - 0.13, 0], [x + 0.13, 0], [x, 0.24]]) {
    out.push(box("crate5", 0.26, 0.26, 0.24, cx, y, z));
    for (const s of [-1, 1]) out.push(box("crate5B", 0.04, 0.02, 0.24, cx + s * 0.1, y - 0.13, z));
  }
  return out;
};
/** A striped awning over the doors, stripes about `w` wide. */
function awning(x0: number, x1: number, w: number): Primitive[] {
  const n = Math.round((x1 - x0) / w), d = (x1 - x0) / n;
  return Array.from({ length: n }, (_, i) => sheet(i % 2 ? "cem" : "och6", [[x0 + i * d, -1.46, 0.7], [x0 + (i + 1) * d, -1.46, 0.7], [x0 + (i + 1) * d, -H, 0.84], [x0 + i * d, -H, 0.84]], 0.02)).filter((p): p is Primitive => !!p);
}
const sack = (x: number, y = -1.4): Primitive => rock("shell6B", x, y, 0.06, 0.07, 0.06, 0.06, () => 0.5, 0.2, 0);
/** A long side of End or Line: everything stands inside one of the three rows (centres -1, 0, 1), the awning is one band. */
function longSide(x0: number, x1: number, door: boolean): Primitive[] {
  const out: Primitive[] = [];
  if (door) {
    for (const x of [-0.78, 0, 0.78]) out.push(...roller(x, -H, 0.42, 0.5, 0.12));
    out.push(...roller(0, -H, 0.42, 0.5, 0.95), box("och6", 0.06, 0.26, 0.06, 0, -1.33, 1.7), rod([0, -H - 0.05, 1.55], [0, -1.4, 1.7], 0.025, 0.02, "och6", 6), rod([0, -1.42, 1.66], [0, -1.42, 1.1], 0.01, 0.01, "steel5D", 4), box("chr6", 0.1, 0.1, 0.06, 0, -1.42, 1.68), ...crate(0, -1.36, 0.98, 0.24, 0.22));
    out.push(...awning(x0, x1, 0.25));
    for (const x of [-1.22, -0.78, 0.78, 1.22]) out.push(...sq(x, -H, 1.0, 0.22));
    // on the ground: barrels and a sack, then a barrel and a small crate by the middle door, then the crate pile
    out.push(...barrel(-1.37, -1.3), ...barrel(-1.17, -1.33), sack(-1.25, -1.45), ...barrel(-0.39, -1.3), ...crate(0.39, -1.32, 0, 0.18, 0.18), ...widePile(1.23));
    return out;
  }
  // the windows and goods of each row; the row at a free end is drawn a little inward
  const c = (r: number) => r < 0 && x0 > -M ? -0.85 : r > 0 && x1 < M ? 0.85 : r;
  const pair = (x: number, z: number) => [...sq(x - 0.17, -H, z, 0.2), ...sq(x + 0.17, -H, z, 0.2)];
  const a = c(-1), b = c(0), d = c(1);
  out.push(...pair(a, 1.0), ...pair(a, 0.35), ...barrel(a - 0.1, -1.31), ...barrel(a + 0.11, -1.31));
  out.push(...sq(b, -H, 1.0, 0.3), ...widePile(b));
  out.push(...pair(d, 1.0), ...sq(d, -H, 0.35, 0.3), ...crate(d + 0.23, -1.33, 0, 0.2, 0.2), sack(d - 0.25), sack(d - 0.13, -1.34));
  return out;
}
/** The front of a warehouse seen along N at y = -H: a green loading door at the foot and above it, an ochre hoist, awnings. */
function quayFront(x0: number, x1: number, door: boolean): Primitive[] {
  const out: Primitive[] = [];
  if (door) {
    for (const x of [-0.7, 0, 0.7]) out.push(...roller(x, -H, 0.42, 0.5, 0.12));
    // the upper door over the middle one, its ochre hoist beam, rope and a crate
    out.push(...roller(0, -H, 0.42, 0.5, 0.95), box("och6", 0.06, 0.26, 0.06, 0, -1.33, 1.7), rod([0, -H - 0.05, 1.55], [0, -1.4, 1.7], 0.025, 0.02, "och6", 6), rod([0, -1.42, 1.66], [0, -1.42, 1.1], 0.01, 0.01, "steel5D", 4), box("chr6", 0.1, 0.1, 0.06, 0, -1.42, 1.68));
    out.push(...crate(0, -1.36, 0.98, 0.24, 0.22));
    // the awning of ochre stripes over the lower doors
    out.push(...awning(x0 + 0.02, x1 - 0.02, (x1 - x0 - 0.04) / 8));
    // the lower window at the right end is dropped: the crate pile stands there
    out.push(...sq(x0 + 0.25, -H, 1.0, 0.22), ...sq(x0 + 0.25, -H, 0.35, 0.22), ...sq(x1 - 0.25, -H, 1.0, 0.22));
    // beside the doors on the ground: the crate pile at the right end, a barrel and a sack at the left end
    out.push(...widePile(1.23), ...barrel(x0 + 0.1, -1.3), rock("shell6B", x0 + 0.21, -1.44, 0.06, 0.07, 0.06, 0.06, () => 0.5, 0.2, 0));
  } else {
    // no door: three rows of windows, and a pile of crates at the foot between the two left windows
    const cx = (x0 + x1) / 2;
    for (const x of [x0 + 0.3, cx, x1 - 0.3]) out.push(...sq(x, -H, 1.0, 0.22), ...sq(x, -H, 0.35, 0.22));
    out.push(...widePile((x0 + 0.3 + cx) / 2));
  }
  return out;
}
/** One module of the warehouse of age 5: a foot of stone, two storeys of brick with a stone band, a zinc gable per run and a monitor. */
export function warehouse5(part: string): Primitive[] {
  const [n, e, s, w] = JOINS[part], out: Primitive[] = [...layer(part, "base5", 0, 0.12, 0.03, 0), ...layer(part, "red5", 0.12, TOP, 0, 0), ...layer(part, "cem", 0.9, 0.97, 0.03, 0), ...layer(part, "cem", TOP - 0.08, TOP, 0.04, 0)];
  const rs = runs(part, 0);
  rs.forEach((r, i) => {
    if (r.along === "y" || i === 0) out.push(...shed(r.rect, TOP, 0.7, "y", "zinc5C", "red5", !n, !s), ...monitor(r.rect, TOP, 0.7, !n, !s));
    else out.push(box("zinc5C", r.rect[1] - r.rect[0], r.rect[3] - r.rect[2], 0.06, (r.rect[0] + r.rect[1]) / 2, (r.rect[2] + r.rect[3]) / 2, TOP));
  });
  // a flat roof with a water tank on iron legs where the rows cross
  if ((e || w) && part !== "Turn") out.push(box("tar5", 0.9, 0.9, 0.04, 1.0, -0.4, TOP + 0.02), ...[[0.6, -0.8], [1.4, -0.8], [0.6, 0], [1.4, 0]].map(([x, y]) => beam("steel5", [x, y, TOP], [x, y, TOP + 0.5], 0.04)), cyl("zinc5", 0.3, 0.5, 1.0, -0.4, TOP + 0.5, 12), cyl("zinc5D", 0.32, 0.08, 1.0, -0.4, TOP + 1.0, 12, 0.02));
  // a square stair tower with a pyramid roof, at the back corner of a turn
  if (part === "Turn") {
    const cx = -0.75, cy = 0.75, T = 3.3, k = 0.72;
    out.push(box("red5", 0.7, 0.7, T - 0.1, cx, cy, 0.1), box("cem", 0.78, 0.78, 0.08, cx, cy, T - 0.1), box("base5", 0.78, 0.78, 0.1, cx, cy, 0));
    out.push({ shape: "hull", role: "zinc5D", planes: [[0, 0, -1, -T], [1, 0, k, 2.736 + cx], [-1, 0, k, 2.736 - cx], [0, 1, k, 2.736 + cy], [0, -1, k, 2.736 - cy]] });
    for (let f = 0; f < 3; f++) for (const [dx, dy] of [[0, -0.36], [0.36, 0], [0, 0.36], [-0.36, 0]]) out.push(box("pane5", dy === 0 ? 0.04 : 0.2, dy === 0 ? 0.2 : 0.04, 0.22, cx + dx, cy + dy, 1.0 + f * 0.7));
    out.push(rod([cx, cy, 3.8], [cx, cy, 4.1], 0.02, 0.01, "brass5", 5));
  }
  // the two storeys of the front on each free side; the walls of the joints stay open
  for (const { d, x0, x1, door } of sides(part)) out.push(...turned((part === "Line" || (part === "End" && d % 2) ? longSide : quayFront)(x0, x1, door), d * Q));
  return out;
}

// ---------- age 6: the high-bay rack, a dark glass tower of goods for each module ----------
const GOODS6 = ["cor6", "crate5", "chr6", "min6", "azu6", "shell6C", "crate5B", "och6"];
const GL = 0.14, POST = 0.125, SH0 = 0.78, SHELF = 0.45, LIFT_H = [1.4, 2.9, 4.4, 2.2];

/** One face of a rack block, drawn on its -y side and turned to the others: a gate in the plinth, goods on each shelf, uprights, a lift column when `lift`. */
function rackFace(len: number, hd: number, TOP: number, rng: Rng, lift: boolean, hl: number, long = false): Primitive[] {
  const out: Primitive[] = [], gd = hd - GL, y = -(gd + 0.06), m = Math.max(1, Math.round((len - 0.6) / 0.32)), bw = long ? 0.28 : (len - 0.6) / m, a = -(len - 0.6) / 2;
  // a long side has three bays in each row, between two ivory piers
  const xs = long ? [-1, 0, 1].flatMap((r) => [-0.28, 0, 0.28].map((o) => r + o)) : Array.from({ length: m }, (_, i) => a + (i + 0.5) * bw), n = xs.length;
  const lc = lift ? (long ? 7 : Math.min(n - 1, Math.floor(n * 0.68))) : -1;
  out.push(box("gre6", 0.4, 0.04, 0.5, 0, -(hd - 0.02), 0.05));
  if (len > 1) out.push(box("lit6", 0.2, 0.03, 0.22, -len * 0.3, -(hd - 0.02), 0.24), box("lit6", 0.2, 0.03, 0.22, len * 0.3, -(hd - 0.02), 0.24));
  if (long) for (const r of [-1, 0, 1]) out.push(...[-0.46, 0.46].map((o) => box("shell6C", 0.08, GL, TOP - 1, r + o, -(hd - GL / 2), 0.7)), ...[-0.14, 0.14].map((o) => box("shell6C", 0.035, 0.07, TOP - 1, r + o, -(gd + 0.05), 0.7)));
  else for (let i = 0; i <= n; i++) out.push(box("shell6C", 0.035, 0.07, TOP - 1, a + i * bw, -(gd + 0.05), 0.7));
  let k = 0;
  for (let zs = SH0; zs < TOP - 0.6; zs += SHELF, k++) {
    out.push(box("chr6", long ? len : len - 0.6, 0.12, 0.03, 0, y, zs));
    const hmax = (k + 1) % 3 === 0 ? 0.32 : 0.38;
    for (let i = 0; i < n; i++) {
      if (i === lc || rng() > 0.85) continue;
      const h = 0.26 + rng() * (hmax - 0.26);
      out.push(box(GOODS6[Math.floor(rng() * GOODS6.length)], bw - 0.06, 0.14, h, xs[i], y, zs + 0.015));
    }
  }
  if (lc >= 0) { const x = xs[lc]; out.push(box("och6", 0.09, 0.09, TOP - 1, x, -(hd - 0.05), 0.7), box("och6", 0.36, 0.22, 0.3, x, -(hd - 0.11), hl), box("glow6", 0.24, 0.01, 0.14, x, -(hd - 0.001), hl + 0.08)); }
  return out;
}
/** A block of racks centred on (cx, cy), W by D, TOP high, corners r: ivory plinth with gates, dark glass with goods on every shelf, ivory corner posts and cap, a lift on each free side. `long`: its two ends at y are joints, straight to the last bit so two slices touch. */
function rackBox(cx: number, cy: number, W: number, D: number, TOP: number, r: number, rng: Rng, free: number[], long = false): Primitive[] {
  const hw = W / 2, hd = D / 2, rect: Rect = [-hw, hw, -hd, hd], out: Primitive[] = [];
  const plan = (g: number) => long ? round([-hw - g, hw + g, -hd, hd], 0) : round(rect, r, g);
  out.push(slab("shell6", plan(0), 0, 0.66), slab("och6", plan(0.02), 0.66, 0.7), slab("pane6", round([-hw + GL, hw - GL, -hd + GL, hd - GL], long ? 0 : Math.max(0.05, r - GL)), 0.7, TOP - 0.3));
  out.push(slab("och6", plan(0.03), TOP - 0.36, TOP - 0.3), slab("shell6C", plan(0), TOP - 0.3, TOP), slab("slab6B", plan(0.05), TOP, TOP + 0.04));
  for (let k = 3; SH0 + k * SHELF < TOP - 0.6; k += 3) { const zs = SH0 + k * SHELF; out.push(slab("shell6C", plan(0), zs - 0.1, zs - 0.05), slab("och6", plan(0.01), zs - 0.14, zs - 0.1)); }
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(long ? box("pane6", 0.16, GL, TOP - 1, sx * (hw - GL - 0.08), sy * (hd - GL / 2), 0.7) : cyl("shell6C", POST, TOP - 1, sx * (hw - POST), sy * (hd - POST), 0.7, 8));
  for (let d = 0; d < 4; d++) { const odd = d % 2 === 1; out.push(...turned(rackFace(odd ? D : W, odd ? hw : hd, TOP, rng, free.includes(d), Math.min(LIFT_H[d], TOP - 0.9), long && odd), d * Q)); }
  return moved(out, cx, cy);
}
/** A roof fan at x, y on a roof at TOP: a drum, a ring of blades, a hub. */
const fanOn = (x: number, y: number, TOP: number): Primitive[] => [cyl("shell6C", 0.3, 0.12, x, y, TOP + 0.04, 14), cyl("nav6", 0.24, 0.02, x, y, TOP + 0.16, 14), ...[0, 1, 2].map((i) => box("chr6", 0.44, 0.06, 0.03, x, y, TOP + 0.17, (i * Math.PI) / 3)), cyl("och6", 0.06, 0.06, x, y, TOP + 0.17, 8)];
/** The dock hall in front of the lone rack: an ivory shell with an ochre band, three roller doors, a glass canopy, pallets on the ground and on its flat roof. */
function dockHall(): Primitive[] {
  const out: Primitive[] = [box("shell6", 2.4, 0.7, 1.15, 0, -0.65, 0), box("och6", 2.42, 0.72, 0.08, 0, -0.65, 0.85)];
  for (const x of [-0.8, 0, 0.8]) out.push(...roller(x, -1.0, 0.42, 0.6, 0.1));
  out.push(box("glass6", 2.2, 0.2, 0.03, 0, -1.1, 0.8), ...[-1.1, 1.1].map((x) => box("chr6", 0.04, 0.2, 0.1, x, -1.1, 0.7)));
  // on the ground: pallets with crates in the gaps between the doors
  for (const x of [-0.4, 0.4]) out.push(box("wood6", 0.32, 0.34, 0.05, x, -1.18, 0), ...crate(x, -1.18, 0.05, 0.26, 0.2));
  // on the roof: three pallets with crates, barrels and sacks
  out.push(box("wood6", 0.34, 0.34, 0.05, -0.8, -0.65, 1.15), ...crate(-0.8, -0.65, 1.2, 0.26, 0.22), box("wood6", 0.34, 0.34, 0.05, 0, -0.65, 1.15), ...barrel(-0.05, -0.7, 1.2), ...barrel(0.08, -0.6, 1.2));
  out.push(box("wood6", 0.34, 0.34, 0.05, 0.8, -0.65, 1.15), rock("shell6B", 0.74, -0.6, 1.2, 0.1, 0.09, 0.09, () => 0.5, 0.2, 0), rock("shell6B", 0.86, -0.72, 1.2, 0.1, 0.09, 0.09, () => 0.5, 0.2, 0));
  return out;
}
/** The jib crane of the lone rack: a yellow post on the roof, an arm toward the front, a cable and a hanging crate over the dock. */
function jibCrane(): Primitive[] {
  return [box("och6", 0.12, 0.12, 0.6, -0.6, 0.2, 4.0), beam("och6", [-0.6, 0.2, 4.6], [-0.6, -1.1, 4.6], 0.04), rod([-0.6, -1.1, 4.6], [-0.6, -0.95, 2.1], 0.012, 0.012, "nav6", 4), ...crate(-0.6, -0.95, 1.74, 0.36, 0.36, 0, "cor6")];
}
/** A round tank on the plinth of the end rack: a shell, a rounded lid, three hoops, a gauge strip and a small ladder. */
function tank(x: number, y: number, h: number, role: string): Primitive[] {
  const R = 0.44, z0 = 0.66, top = z0 + h, lx = x - R - 0.04;
  const out: Primitive[] = [cyl(role, R, h - 0.25, x, y, z0, 20), ...spun([[R, top - 0.25], [R - 0.04, top - 0.02], [0.3, top + 0.1], [0, top + 0.16]], 20, () => role, x, y)];
  for (let k = 0; k < 3; k++) out.push(cyl("shell6C", R + 0.03, 0.05, x, y, z0 + 0.5 + k * 0.6, 20));
  out.push(box("amb6", 0.06, 0.02, 0.6, x + 0.2, y - Math.sqrt(R * R - 0.04), z0 + 0.9), rod([lx, y - 0.07, z0], [lx, y - 0.07, z0 + 1.8], 0.015, 0.015, "chr6", 5), rod([lx, y + 0.07, z0], [lx, y + 0.07, z0 + 1.8], 0.015, 0.015, "chr6", 5));
  for (let k = 1; k <= 4; k++) out.push(rod([lx, y - 0.07, z0 + k * 0.4], [lx, y + 0.07, z0 + k * 0.4], 0.012, 0.012, "chr6", 4));
  return out;
}
/** The open depot on the roof of the low block of the fork: 4 posts and a striped awning 0.7 above the roof, under it barrels, crates and sacks. */
function depot(x: number, z: number): Primitive[] {
  const out: Primitive[] = [], x0 = x - 0.525, x1 = x + 0.525;
  for (const px of [x0 + 0.07, x1 - 0.07]) for (const py of [-1.05, 1.05]) out.push(cyl("chr6", 0.05, 0.68, px, py, z, 8));
  for (let i = 0; i < 5; i++) out.push(box(i % 2 ? "shell6C" : "cor6", 0.2, 2.3, 0.04, x0 + 0.105 + i * 0.21, 0, z + 0.68));
  out.push(...barrel(x0 + 0.2, -0.6, z), ...barrel(x0 + 0.42, -0.6, z), ...crate(x0 + 0.2, 0.5, z, 0.3, 0.26), ...crate(x1 - 0.2, 0.4, z, 0.26, 0.22), rock("shell6B", x1 - 0.3, -0.5, z, 0.1, 0.09, 0.09, () => 0.5, 0.2, 0));
  return out;
}
/** A ribbed container along x, its foot at z. */
const container = (role: string, x: number, y: number, z: number): Primitive[] => [box(role, 0.9, 0.42, 0.4, x, y, z), ...[-0.3, 0.3].map((o) => box(role === "shell6C" ? "shell6B" : `${role}B`, 0.04, 0.43, 0.41, x + o, y, z))];
/** The container yard on the roof of the high-bay rack: two different groups in rows 0 and 2; in row 1 a whole small gantry across, its hook and container. */
function yardRoof(z: number): Primitive[] {
  const out: Primitive[] = [], stacks: [number, number, string[]][] = [
    [-0.6, -1.0, ["cor6", "min6", "azu6"]], [0.5, -1.22, ["och6"]], [0.5, -0.78, ["shell6C", "cor6"]],
    [-0.55, 0.78, ["azu6"]], [-0.55, 1.22, ["shell6C", "och6"]], [0.55, 1.0, ["min6", "azu6"]],
  ];
  for (const [x, y, roles] of stacks) roles.forEach((role, k) => out.push(...container(role, x, y, z + k * 0.4)));
  const g = z + 1.7;
  for (const x of [-1.08, 1.08]) out.push(...[-0.26, 0.26].flatMap((d) => [beam("yel5", [x, d, z], [x, d * 0.2, g], 0.06), box("steel5", 0.12, 0.14, 0.05, x, d, z)]), box("yel5", 0.05, 0.34, 0.05, x, 0, z + 0.7));
  out.push(box("yel5", 2.4, 0.13, 0.13, 0, 0, g), box("yel5B", 2.4, 0.17, 0.03, 0, 0, g + 0.13), box("steel5", 0.24, 0.24, 0.12, 0.3, 0, g - 0.07));
  out.push(rod([0.3, 0, g - 0.06], [0.3, 0, z + 1.0], 0.014, 0.014, "steel5D", 5), ...[-0.3, 0.3].map((o) => rod([0.3, 0, z + 1.0], [0.3 + o, 0, z + 0.8], 0.01, 0.01, "steel5D", 4)), ...container("azu6", 0.3, 0, z + 0.4));
  out.push(...container("och6", -0.5, -0.02, z));
  return out;
}
/** A round tower of goods on a podium, radius 1.15: a crate on each shelf all round, rings of enamel, a spiral ramp, a wide crown. */
function towerRound(TOP: number, rng: Rng): Primitive[] {
  const R = 1.15, out: Primitive[] = [...layer("Turn", "shell6", 0, 1.6, 0, 0.2), ...layer("Turn", "och6", 1.6, 1.68, 0.02, 0.2)];
  // its podium: green gates, a ribbon of windows over them, on the joints too
  for (let d = 0; d < 4; d++) { const y = JOINS.Turn[d] ? -1.5 : -1.2; out.push(...turned([...[-0.7, 0, 0.7].flatMap((x) => roller(x, y, 0.46, 0.6, 0.1, "och6")), box("pane6", 2, 0.03, 0.4, 0, y, 1.0), ...ribbon(-1, 1, y - 0.02, 1.0, 0.4, 0.33, 0.5, d + 3)], d * Q)); }
  out.push(cyl("pane6", R - 0.02, TOP - 2, 0, 0, 1.68, 24), cyl("shell6C", R, 0.3, 0, 0, TOP - 0.3, 24), cyl("och6", R + 0.03, 0.07, 0, 0, TOP - 0.36, 24));
  for (let k = 0; 1.9 + k * SHELF < TOP - 0.6; k++) {
    const zs = 1.9 + k * SHELF, hmax = (k + 1) % 3 === 0 ? 0.32 : 0.38;
    out.push(cyl("chr6", R + 0.07, 0.03, 0, 0, zs - 0.03, 24));
    for (let j = 0; j < 12; j++) { if (rng() > 0.85) continue; const a = (j / 12) * TAU, h = 0.26 + rng() * (hmax - 0.26); out.push(box(GOODS6[Math.floor(rng() * GOODS6.length)], 0.1, 0.2, h, Math.cos(a) * (R + 0.06), Math.sin(a) * (R + 0.06), zs + 0.015, a)); }
    if (k > 0 && k % 3 === 0) out.push(cyl("shell6C", R + 0.1, 0.05, 0, 0, zs - 0.1, 24), cyl("och6", R + 0.11, 0.04, 0, 0, zs - 0.14, 24));
  }
  for (let t = 0; t < 72; t++) { const a = (t / 72) * 3 * TAU, z = 1.9 + (t / 72) * (TOP - 2.5), c = Math.cos(a), s = Math.sin(a); out.push(box("shell6C", 0.08, 0.3, 0.06, c * (R + 0.16), s * (R + 0.16), z, a), box("glow6", 0.02, 0.3, 0.02, c * (R + 0.19), s * (R + 0.19), z + 0.04, a)); }
  out.push(cyl("och6", R + 0.2, 0.18, 0, 0, TOP, 24), cyl("shell6C", R - 0.1, 0.25, 0, 0, TOP + 0.18, 24), cyl("glass6", 0.95, 0.2, 0, 0, TOP + 0.43, 24), cyl("och6", 0.05, 0.35, 0, 0, TOP + 0.63, 8), beam("och6", [0, 0, TOP + 0.98], [1.1, 0, TOP + 0.98], 0.04), rod([1.1, 0, TOP + 0.98], [1.1, 0, TOP + 0.6], 0.01, 0.01, "steel5D", 4), ...crate(1.1, 0, TOP + 0.4, 0.2, 0.2, 0, "cor6"));
  return out;
}

/** The rack of one part: Lone 6.5 round corners with a half vault; End 5 with a drone disc; Line 7.5 high-bay with a glass vault and a crane; Turn a round tower of 9; Fork two blocks, 6 and 4.5, with two glass tubes. */
export function rackTall(part: string, rng: Rng): Primitive[] {
  if (part === "Lone") return [...rackBox(0, 0.45, 2.4, 1.5, 4.0, 0.3, rng, [1, 3]), ...dockHall(), ...jibCrane(), ...fanOn(0.5, 0.7, 4.0)];
  if (part === "End") {
    // a plinth with a green gate; row 0: the green tank and a slim rack tower, whole; behind them the gold tank and a second block
    const pipe = (y: number, z: number): Primitive[] => [rod([-0.6, y, z], [-0.6, y, z + 0.45], 0.06, 0.06, "cop6", 8), rod([-0.6, y, z + 0.45], [0.02, y, z + 0.45], 0.06, 0.06, "cop6", 8)];
    return [slab("shell6", round([-1.2, 1.2, -1.45, 1.5], [0.3, 0, 0, 0.3]), 0, 0.66), ...roller(-0.6, -1.45, 0.42, 0.45, 0.1),
      ...rackBox(0.6, -0.99, 1.2, 0.9, 3.7, 0.2, rng, [0, 2]), ...rackBox(0.6, 0.5, 1.2, 1.9, 3.1, 0.2, rng, [2]), ...tank(-0.6, -0.98, 2.3, "tea6"), ...tank(-0.6, 0.45, 2.9, "och6"), ...container("min6", -0.62, 1.2, 0.66), ...container("cor6", -0.62, 1.2, 1.06),
      // a thick pipe with an elbow from each lid to its rack, and a red valve wheel on the front tank
      ...pipe(-0.98, 2.95), ...pipe(0.45, 3.45), box("cop6", 0.12, 0.12, 0.6, 0, 0.45, 3.1), rod([-0.6, -1.4, 1.3], [-0.6, -1.46, 1.3], 0.1, 0.1, "red6", 10)];
  }
  if (part === "Line") return [...rackBox(0, 0, 2.4, 3, 3.3, 0, rng, [1, 3], true), ...yardRoof(3.34)];
  if (part === "Turn") return towerRound(5.2, rng);
  // Fork: two blocks of racks with two glass tubes between them
  const out = [...rackBox(-0.75, 0, 0.8, 2.3, 4.4, 0.2, rng, [0, 2, 3]), ...rackBox(0.875, 0, 1.05, 2.3, 3.0, 0.2, rng, [0, 1, 2])];
  // the roof of the tall block: the yellow vault; the low block: an open depot under a striped awning
  out.push(...moved(vault({ half: 0.3, z: 4.44, rise: 0.4, b0: -1.0, b1: 1.0, axis: "y", role: "och6", rib: "chr6", ribs: 4 }), -0.75, 0), ...depot(0.875, 3.04));
  for (const z of [2.9, 1.9]) { out.push(rod([-0.36, 0, z], [0.36, 0, z], 0.2, 0.2, "glass6C", 12)); for (const x of [-0.25, 0, 0.25]) out.push(...ringOf([x, 0, z], 0.21, [1, 0, 0], "och6", 0.03)); }
  return out;
}

/** The dock of age 5 that joins (dock5). */
export const DOCK5: Model = { w: 3, d: 3, parts: Object.fromEntries(Object.keys(JOINS).map((p) => [p, () => warehouse5(p)])) };
/** The storey of brick over the arch of gate5: a wheel hoist on its front, a zinc gable on top (about 3.8). */
export function passageStorey(): Primitive[] {
  return [box("red5", 2.4, 1.9, 1.44, 0, 0, 1.36), box("cem", 2.46, 1.96, 0.06, 0, 0, 2.78), ...shed([-1.2, 1.2, -0.95, 0.95], 2.8, 1.0, "x", "zinc5C", "red5", true, true), ...flywheel([0, -0.97, 2.1], 0.5, 0.12, "y", "och6", "steel5", 6), box("och6", 0.08, 0.08, 0.5, 0, -0.97, 2.1), ...crate(0.2, -1.0, 1.0, 0.26)];
}

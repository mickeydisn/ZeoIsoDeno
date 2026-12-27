/**
 * Storage halls of the quarter "Les entrepots": age 5 warehouses of brick with straight zinc gables and a glass monitor
 * (dock5, the passage of gate5), age 6 racks as towers of ivory and glass with goods in their colours (rack6). Pure.
 */
import { beam, box, cyl, JOINS, layer, type Model, moved, type Primitive, Q, ribbon, rod, round, type Rect, runs, type Rng, sheet, sides, slab, spun, TAU, turned, type Vec3, vault } from "./electricTools.ts";
import { crate, flywheel, gantry } from "./crafts5Tools.ts";
import { ringOf } from "./research5Halls.ts";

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
/** A monitor: a raised glass lantern along the ridge of a shed, its cap and its iron bars. */
function monitor(rect: Rect, z0: number, rise: number, ridge: Ax): Primitive[] {
  const [x0, x1, y0, y1] = rect, [u0, u1, v0, v1] = ridge === "x" ? [x0, x1, y0, y1] : [y0, y1, x0, x1];
  const vc = (v0 + v1) / 2, s = rise / ((v1 - v0) / 2), Hh = z0 + rise, L = u1 - u0 - 0.7, uc = (u0 + u1) / 2, zb = Hh - s * 0.22;
  const bx = (su: number, sv: number, sz: number, u: number, v: number, z: number): Primitive => (ridge === "x" ? box("", su, sv, sz, u, v, z) : box("", sv, su, sz, v, u, z));
  const pick = (role: string, p: Primitive): Primitive => ({ ...p, role });
  const out: Primitive[] = [];
  for (const sv of [-0.23, 0.23]) out.push(pick("sky5", bx(L, 0.03, Hh + 0.3 - zb, uc, vc + sv, zb)));
  out.push(pick("zinc5D", bx(L + 0.08, 0.56, 0.06, uc, vc, Hh + 0.3)), pick("steel5", bx(L + 0.06, 0.5, 0.03, uc, vc, zb - 0.02)));
  for (let k = 0; k <= 4; k++) out.push(pick("steel5", bx(0.03, 0.5, Hh + 0.3 - zb, u0 + 0.35 + (k * L) / 4, vc, zb)));
  return out;
}

const roller = (x: number, y: number, w: number, h: number, z = 0.2, frame = "cem"): Primitive[] => [box(frame, w + 0.12, 0.06, h + 0.08, x, y, z), box("gre6", w, 0.07, h, x, y - 0.01, z), ...Array.from({ length: Math.round(h / 0.1) }, (_, i) => box("gre6B", w, 0.08, 0.02, x, y - 0.01, z + 0.05 + i * 0.1)), ...[-1, 1].map((s) => box("och6", 0.06, 0.09, h, x + s * (w / 2 + 0.03), y - 0.015, z)), box("och6", w * 0.36, 0.09, w * 0.24, x, y - 0.012, z + h * 0.55)];
/** A small square window of brick: a stone sill, a frame of stone, its panes. */
const sq = (x: number, y: number, z: number, s: number, pane = "pane5"): Primitive[] => [box("cem", s + 0.08, 0.05, s + 0.08, x, y, z), box(pane, s, 0.06, s, x, y - 0.01, z), box("cem", 0.02, 0.07, s, x, y - 0.012, z), box("cem", s, 0.07, 0.02, x, y - 0.012, z), box("cemB", s + 0.14, 0.09, 0.04, x, y - 0.02, z - s / 2 - 0.04)];

// ---------- age 5: the warehouse that joins ----------
/** The front of a warehouse seen along N at y = -H: a green loading door at the foot and above it, an ochre hoist, awnings. */
function quayFront(x0: number, x1: number, door: boolean): Primitive[] {
  const out: Primitive[] = [];
  if (door) {
    for (const x of [-0.72, 0, 0.72]) out.push(...roller(x, -H, 0.42, 0.5, 0.12));
    // the upper door over the middle one, its ochre hoist beam, rope and a crate
    out.push(...roller(0, -H, 0.42, 0.5, 0.95), box("och6", 0.06, 0.26, 0.06, 0, -1.33, 1.7), rod([0, -H - 0.05, 1.55], [0, -1.4, 1.7], 0.025, 0.02, "och6", 6), rod([0, -1.42, 1.66], [0, -1.42, 1.1], 0.01, 0.01, "steel5D", 4), box("chr6", 0.1, 0.1, 0.06, 0, -1.42, 1.68));
    out.push(...crate(0, -1.4, 0.98, 0.24, 0.22));
    // the awning of ochre stripes over the lower doors
    for (let i = 0; i < 8; i++) {
      const a = x0 + 0.02 + (i * (x1 - x0 - 0.04)) / 8, w = (x1 - x0 - 0.04) / 8, role = i % 2 ? "cem" : "och6", s = sheet(role, [[a, -1.46, 0.7], [a + w, -1.46, 0.7], [a + w, -H, 0.84], [a, -H, 0.84]], 0.02);
      if (s) out.push(s);
    }
    for (const x of [x0 + 0.25, x1 - 0.25]) out.push(...sq(x, -H, 1.0, 0.22), ...sq(x, -H, 0.35, 0.22));
  } else {
    for (const x of [x0 + 0.3, (x0 + x1) / 2, x1 - 0.3]) out.push(...sq(x, -H, 1.0, 0.22), ...sq(x, -H, 0.35, 0.22));
  }
  return out;
}
/** One module of the warehouse of age 5: a foot of stone, two storeys of brick with a stone band, a zinc gable per run and a monitor. */
export function warehouse5(part: string): Primitive[] {
  const [n, e, s, w] = JOINS[part], out: Primitive[] = [...layer(part, "base5", 0, 0.12, 0.03, 0), ...layer(part, "red5", 0.12, TOP, 0, 0), ...layer(part, "cem", 0.9, 0.97, 0.03, 0), ...layer(part, "cem", TOP - 0.08, TOP, 0.04, 0)];
  const rs = runs(part, 0);
  rs.forEach((r, i) => {
    if (r.along === "y" || i === 0) out.push(...shed(r.rect, TOP, 0.7, "y", "zinc5C", "red5", !n, !s), ...monitor(r.rect, TOP, 0.7, "y"));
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
  for (const { d, x0, x1, door } of sides(part)) out.push(...turned(quayFront(x0, x1, door), d * Q));
  return out;
}

// ---------- age 6: the high-bay rack, a dark glass tower of goods for each module ----------
const GOODS6 = ["cor6", "crate5", "chr6", "min6", "azu6", "shell6C", "crate5B", "och6"];
const GL = 0.14, POST = 0.125, SH0 = 0.78, SHELF = 0.45, LIFT_H = [1.4, 2.9, 4.4, 2.2];

/** One face of a rack block, drawn on its -y side and turned to the others: a gate in the plinth, goods on each shelf, uprights, a lift column when `lift`. */
function rackFace(len: number, hd: number, TOP: number, rng: Rng, lift: boolean, hl: number): Primitive[] {
  const out: Primitive[] = [], gd = hd - GL, y = -(gd + 0.06), n = Math.max(1, Math.round((len - 0.6) / 0.32)), bw = (len - 0.6) / n, a = -(len - 0.6) / 2;
  const lc = lift ? Math.min(n - 1, Math.floor(n * 0.68)) : -1;
  out.push(box("gre6", 0.4, 0.04, 0.5, 0, -(hd - 0.02), 0.05));
  if (len > 1) out.push(box("lit6", 0.2, 0.03, 0.22, -len * 0.3, -(hd - 0.02), 0.24), box("lit6", 0.2, 0.03, 0.22, len * 0.3, -(hd - 0.02), 0.24));
  for (let i = 0; i <= n; i++) out.push(box("shell6C", 0.035, 0.07, TOP - 1, a + i * bw, -(gd + 0.05), 0.7));
  let k = 0;
  for (let zs = SH0; zs < TOP - 0.6; zs += SHELF, k++) {
    out.push(box("chr6", len - 0.6, 0.12, 0.03, 0, y, zs));
    const hmax = (k + 1) % 3 === 0 ? 0.32 : 0.38;
    for (let i = 0; i < n; i++) {
      if (i === lc || rng() > 0.85) continue;
      const h = 0.26 + rng() * (hmax - 0.26);
      out.push(box(GOODS6[Math.floor(rng() * GOODS6.length)], bw - 0.06, 0.14, h, a + (i + 0.5) * bw, y, zs + 0.015));
    }
  }
  if (lc >= 0) { const x = a + (lc + 0.5) * bw; out.push(box("och6", 0.09, 0.09, TOP - 1, x, -(hd - 0.05), 0.7), box("och6", 0.36, 0.22, 0.3, x, -(hd - 0.11), hl), box("glow6", 0.24, 0.01, 0.14, x, -(hd - 0.001), hl + 0.08)); }
  return out;
}
/** A block of racks centred on (cx, cy), W by D, TOP high, corners r: ivory plinth with gates, dark glass with goods on every shelf, ivory corner posts and cap, a lift on each free side. */
function rackBox(cx: number, cy: number, W: number, D: number, TOP: number, r: number, rng: Rng, free: number[]): Primitive[] {
  const hw = W / 2, hd = D / 2, rect: Rect = [-hw, hw, -hd, hd], out: Primitive[] = [];
  out.push(slab("shell6", round(rect, r), 0, 0.66), slab("och6", round(rect, r, 0.02), 0.66, 0.7), slab("pane6", round([-hw + GL, hw - GL, -hd + GL, hd - GL], Math.max(0.05, r - GL)), 0.7, TOP - 0.3));
  out.push(slab("och6", round(rect, r, 0.03), TOP - 0.36, TOP - 0.3), slab("shell6C", round(rect, r), TOP - 0.3, TOP), slab("slab6B", round(rect, r, 0.05), TOP, TOP + 0.04));
  for (let k = 3; SH0 + k * SHELF < TOP - 0.6; k += 3) { const zs = SH0 + k * SHELF; out.push(slab("shell6C", round(rect, r), zs - 0.1, zs - 0.05), slab("och6", round(rect, r, 0.01), zs - 0.14, zs - 0.1)); }
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(cyl("shell6C", POST, TOP - 1, sx * (hw - POST), sy * (hd - POST), 0.7, 8));
  for (let d = 0; d < 4; d++) { const odd = d % 2 === 1; out.push(...turned(rackFace(odd ? D : W, odd ? hw : hd, TOP, rng, free.includes(d), Math.min(LIFT_H[d], TOP - 0.9)), d * Q)); }
  return moved(out, cx, cy);
}
/** A roof fan at x, y on a roof at TOP: a drum, a ring of blades, a hub. */
const fanOn = (x: number, y: number, TOP: number): Primitive[] => [cyl("shell6C", 0.3, 0.12, x, y, TOP + 0.04, 14), cyl("nav6", 0.24, 0.02, x, y, TOP + 0.16, 14), ...[0, 1, 2].map((i) => box("chr6", 0.44, 0.06, 0.03, x, y, TOP + 0.17, (i * Math.PI) / 3)), cyl("och6", 0.06, 0.06, x, y, TOP + 0.17, 8)];
/** The roof of the lone rack: two fans and a yellow half vault. */
function roofKit(TOP: number): Primitive[] {
  const out: Primitive[] = [];
  for (const [x, y] of [[-0.55, -0.5], [0.35, -0.5]]) out.push(...fanOn(x, y, TOP));
  return [...out, ...vault({ half: 0.4, z: TOP + 0.04, rise: 0.4, b0: -0.95, b1: 0.95, axis: "x", c: 0.45, role: "och6", rib: "chr6", ribs: 4 })];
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
  out.push(cyl("och6", R + 0.2, 0.18, 0, 0, TOP, 24), cyl("shell6C", R - 0.1, 0.25, 0, 0, TOP + 0.18, 24), cyl("glass6", 0.95, 0.2, 0, 0, TOP + 0.43, 24), cyl("glow6", 0.12, 0.2, 0, 0, TOP + 0.63, 8));
  return out;
}

/** The rack of one part: Lone 6.5 round corners with a half vault; End 5 with a drone disc; Line 7.5 high-bay with a glass vault and a crane; Turn a round tower of 9; Fork two blocks, 6 and 4.5, with two glass tubes. */
export function rackTall(part: string, rng: Rng): Primitive[] {
  if (part === "Lone") return [...rackBox(0, 0, 2.4, 2.4, 4.72, 0.45, rng, [0, 1, 2, 3]), ...roofKit(4.72)];
  if (part === "End") {
    return [...rackBox(0, 0, 2.4, 2.4, 3.95, 0.3, rng, [0, 1, 2, 3]), cyl("nav6", 0.9, 0.04, 0, 0, 3.95, 24), ...ringOf([0, 0, 4.05], 0.9, [0, 0, 1], "och6", 0.05), box("shell6C", 1.6, 0.08, 0.05, 0, 0, 4.05), box("shell6C", 0.08, 1.6, 0.05, 0, 0, 4.05), cyl("glow6", 0.05, 0.25, 0, 0, 3.99, 8), box("chr6", 0.42, 0.42, 0.1, 0, 0, 4.25), ...[[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]].map(([x, y]) => cyl("shell6C", 0.1, 0.03, x, y, 4.35, 8))];
  }
  if (part === "Line") return [...rackBox(0, 0, 2.4, 3, 5.2, 0.08, rng, [1, 3]), ...gantry(0, -1.1, 1.1, 5.7, 0.5, 0.7, "och6"), ...gantry(0.9, -1.1, 1.1, 5.7, 0.5, 0.7, "chr6"), ...vault({ half: 0.7, z: 5.24, rise: 0.5, b0: -1.35, b1: 1.35, axis: "y", role: "glass6", rib: "och6", ribs: 4, glass: false })];
  if (part === "Turn") return towerRound(5.75, rng);
  // Fork: two blocks of racks with two glass tubes between them
  const out = [...rackBox(-0.75, 0, 0.8, 2.3, 4.8, 0.2, rng, [0, 2, 3]), ...rackBox(0.875, 0, 1.05, 2.3, 3.8, 0.2, rng, [0, 1, 2])];
  // the roof of the tall block: a glass vault like the lone rack; the low block: two fans
  out.push(...moved(vault({ half: 0.3, z: 4.84, rise: 0.4, b0: -1.0, b1: 1.0, axis: "y", role: "och6", rib: "chr6", ribs: 4 }), -0.75, 0), ...moved([...fanOn(0, -0.6, 3.8), ...fanOn(0, 0.6, 3.8)], 0.875, 0));
  for (const z of [2.9, 1.9]) { out.push(rod([-0.36, 0, z], [0.36, 0, z], 0.2, 0.2, "glass6C", 12)); for (const x of [-0.25, 0, 0.25]) out.push(...ringOf([x, 0, z], 0.21, [1, 0, 0], "och6", 0.03)); }
  return out;
}

/** The dock of age 5 that joins (dock5). */
export const DOCK5: Model = { w: 3, d: 3, parts: Object.fromEntries(Object.keys(JOINS).map((p) => [p, () => warehouse5(p)])) };
/** The storey of brick over the arch of gate5: a wheel hoist on its front, a zinc gable on top (about 3.8). */
export function passageStorey(): Primitive[] {
  return [box("red5", 2.4, 1.9, 1.44, 0, 0, 1.36), box("cem", 2.46, 1.96, 0.06, 0, 0, 2.78), ...shed([-1.2, 1.2, -0.95, 0.95], 2.8, 1.0, "x", "zinc5C", "red5", true, true), ...flywheel([0, -0.97, 2.1], 0.5, 0.12, "y", "och6", "steel5", 6), box("och6", 0.08, 0.08, 0.5, 0, -0.97, 2.1), ...crate(0.2, -1.0, 1.0, 0.26)];
}

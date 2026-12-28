/**
 * Halls of age 6 that join, the factory city: hall6, an ordinary factory of ivory and glass on a plinth, its top different
 * for each way it joins; hangar6, the assembly hangar under shells of ivory, its gate of blue panels. Pure.
 */
import { box, crate, curve, cyl, drawn, fan, H, joined, layer, M, type Model, moved, portal, type Primitive, Q, rod, ribbon, sheet, sides, turned, vault, type Vec3 } from "./electricTools.ts";

/** A flat piece seen from both faces. */
const leaf = (role: string, pts: Vec3[], t = 0.02): Primitive[] => [sheet(role, pts, t), sheet(role, [...pts].reverse(), t)].filter((p): p is Primitive => !!p);

/** A sawtooth roof over x0..x1 and y0..y1 at z, n teeth along y (fewer if a tooth would be under 0.55 deep): each a solid ivory wedge,
 * a vertical front 0.5 high and a slope down to the back; on the front one glass pane, four chrome bars, and a copper edge at the ridge. */
export function sheds(x0: number, x1: number, y0: number, y1: number, z: number, n0: number): Primitive[] {
  const n = Math.max(1, Math.min(n0, Math.floor((y1 - y0) / 0.55) || 1)), out: Primitive[] = [], dy = (y1 - y0) / n, w = x1 - x0, mx = (x0 + x1) / 2;
  for (let i = 0; i < n; i++) {
    const ya = y0 + i * dy, yb = ya + dy;
    out.push(drawn("tea6", [[ya, z], [ya, z + 0.5], [yb, z]], "x", x0, x1), box("glass6C", w - 0.1, 0.03, 0.36, mx, ya - 0.02, z + 0.07));
    for (let k = 0; k < 4; k++) out.push(box("chr6", 0.05, 0.05, 0.36, x0 + ((k + 1) * w) / 5, ya - 0.035, z + 0.07));
    out.push(box("cop6", w, 0.06, 0.04, mx, ya - 0.02, z + 0.46));
  }
  return out;
}
/** An emblem of copper on a front wall, centred on (x, z), its face at y: a disc, eight teeth, a disc of enamel, a hub of azure. */
export function gear(x: number, z: number, r: number, y = -1.26): Primitive[] {
  const out: Primitive[] = [rod([x, y, z], [x, y - 0.06, z], r, r, "cop6", 14)];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; out.push(box("cop6", 0.12, 0.06, 0.12, x + Math.cos(a) * r * 1.05, y - 0.03, z + Math.sin(a) * r * 1.05)); }
  out.push(rod([x, y - 0.06, z], [x, y - 0.09, z], 0.6 * r, 0.6 * r, "shell6C", 14), rod([x, y - 0.09, z], [x, y - 0.12, z], 0.25 * r, 0.25 * r, "azu6", 10));
  return out;
}

/** The walls of a part from z0 to z1 on all four sides: copper ribs every 0.6, per floor a tall window with bars, lit panes and
 * a sill, and one band of enamel. The door side keeps its door free below z 1. Joint sides sit at y -1.49. */
export function dressing(part: string, z0: number, z1: number, floors: number, seed: number): Primitive[] {
  const out: Primitive[] = [], fh = (z1 - z0) / floors, free = sides(part);
  for (let d = 0; d < 4; d++) {
    const f = free.find((s) => s.d === d), x0 = f ? f.x0 : -1.15, x1 = f ? f.x1 : 1.15, y = f ? -H - 0.03 : -1.49, door = !!f?.door, p: Primitive[] = [];
    const n = Math.max(1, Math.round((x1 - x0 - 0.6) / 0.6)), xs = Array.from({ length: n + 1 }, (_, i) => x0 + 0.3 + ((x1 - x0 - 0.6) * i) / n);
    const low = (x: number, z: number) => door && Math.abs(x) < 0.45 && z < 1.0;
    if (door) p.push(...portal(0, -H, 0.62, 0.9, "cop6"));
    for (const x of xs) { const zs = door && Math.abs(x) < 0.45 ? 1.0 : z0; if (zs < z1) p.push(box("cop6", 0.08, 0.07, z1 - zs, x, y, zs)); }
    for (let i = 0; i < n; i++) {
      const bx0 = xs[i] + 0.05, bx1 = xs[i + 1] - 0.05, bc = (bx0 + bx1) / 2, bw = bx1 - bx0;
      for (let j = 0; j < floors; j++) {
        const zf = z0 + j * fh;
        if (!low(bc, zf)) p.push(box("glass6B", bw, 0.03, fh - 0.26, bc, y, zf + 0.14), box("shell6C", bw + 0.04, 0.06, 0.05, bc, y - 0.02, zf + 0.12), ...ribbon(bx0 + 0.03, bx1 - 0.03, y - 0.02, zf + 0.2, fh - 0.44, 0.17, 0.4, seed + d * 7 + i + j * 3));
      }
    }
    for (let j = 0; j < floors; j++) {
      // one band of enamel per floor, cut round the door
      const zb = z0 + j * fh + fh - 0.1, role = j % 2 ? "azu6" : "tea6";
      const segs: [number, number][] = door && zb < 1.0 ? [[x0 + 0.03, -0.45], [0.45, x1 - 0.03]] : [[x0 + 0.03, x1 - 0.03]];
      for (const [a, b] of segs) p.push(box(role, b - a, 0.05, 0.08, (a + b) / 2, y - 0.01, zb));
    }
    out.push(...turned(p, d * Q));
  }
  return out;
}
/** A flat roof: a rim of ivory round its edge, a floor of pale slab inside it. */
const roof = (part: string, z: number): Primitive[] => [...layer(part, "shell6C", z, z + 0.08), ...layer(part, "slab6B", z + 0.08, z + 0.1, -0.12)];
/** Vents on a flat roof: a short stack with a cap of ivory. */
const vents = (pts: [number, number][], z: number, r = 0.12): Primitive[] => pts.flatMap(([x, y]) => [cyl("chr6", r, 0.22, x, y, z, 8), cyl("shell6C", r + 0.03, 0.04, x, y, z + 0.22, 8)]);

/** The walls up to 1.6 that follow the part: a plinth, an ivory shell, a band of glass, and the dressing of every side. */
export function base(part: string): Primitive[] {
  return [...layer(part, "slab6D", 0, 0.1, 0.03), ...layer(part, "shell6", 0.1, 1.6), ...layer(part, "glass6B", 0.45, 1.15, 0.02), ...layer(part, "shell6C", 1.52, 1.6, 0.03), ...dressing(part, 0.1, 1.6, 2, 1)];
}
/** Walls and glass that rise above 1.6 on every side of the part: a shell, a band of glass, a flat roof. */
function skin(part: string, z0: number, z1: number, role = "shell6"): Primitive[] {
  return [...layer(part, role, z0, z1), ...layer(part, "glass6", z0 + 0.3, z1 - 0.3, 0.02), ...roof(part, z1)];
}

// ---------- hall6 ----------
/** The swooping roof of the Lone hall: low in front (-y), high at the back, copper ribs under it, a window at each end. */
const ROOF: [number, number][] = [[-1.22, 1.5], [-1.22, 2.0], [-0.7, 2.8], [0, 3.3], [0.7, 3.7], [1.22, 3.9], [1.22, 1.5]];
function lone(): Primitive[] {
  const out: Primitive[] = [drawn("shell6", ROOF, "x", -H, H)];
  for (const b of [-0.9, -0.45, 0, 0.45, 0.9]) out.push(drawn("cop6", ROOF.map(([a, z]): [number, number] => [a, z + 0.05]), "x", b - 0.03, b + 0.03));
  // the enamel band along the eaves, and the glass of each end
  out.push(drawn("tea6", ROOF.map(([a, z]): [number, number] => [a, z - 0.05]), "x", -H - 0.01, H + 0.01));
  for (const x of [1.235, -1.235]) {
    out.push(...leaf("glass6", [[x, -0.95, 1.8], [x, 0.95, 1.8], [x, 0.95, 2.9], [x, -0.95, 2.05]]));
    // ivory bars on the glass, and glass eyes along the curve of the roof
    for (const y of [-0.6, -0.2, 0.2, 0.6]) out.push(rod([x, y, 1.8], [x, y, 2.05 + ((y + 0.95) / 1.9) * 0.85], 0.025, 0.025, "chr6", 4));
    for (const [a, z] of ROOF.slice(2, 5)) out.push(rod([x * 1.01, a, z - 0.1], [x * 1.03, a, z - 0.1], 0.07, 0.07, "glass6C", 8));
  }
  return out;
}
/** The two roof pipes of the halls, over y0..y1 at x = ±0.55. */
const pipes = (y0: number, y1: number): Primitive[] => [-0.55, 0.55].map((x) => rod([x, y0, 3.75], [x, y1, 3.75], 0.2, 0.2, "cop6", 10));
/** A thin wall closing a tile across the hall at y, from the ground to `top`, with two bands: hidden where the next tile is as high. */
const cutWall = (y: number, top: number): Primitive[] => ([["shell6", 0.1, 1.52], ["tea6", 1.52, 1.6], ["shell6", 1.6, 2.45], ["azu6", 2.45, 2.55], ["shell6", 2.55, top]] as const).map(([role, z0, z1]) => box(role, 2.36, 0.05, z1 - z0, 0, y, z0));
/** The end of a row: two factory floors with round corners, the upper set back, a round control room on a corner; on its front
 * tile a whole shed, and the closing frame where the pipes of the line come home. */
function end(): Primitive[] {
  const out: Primitive[] = [...skin("End", 1.6, 2.6), ...layer("End", "shell6B", 2.66, 3.6, -0.12, 0.4), ...layer("End", "glass6", 2.95, 3.4, -0.1, 0.4), ...dressing("End", 1.6, 2.6, 1, 2), ...roof("End", 3.6)];
  const [cx, cy] = [0.7, -0.88];
  // its foot is the rounded corner of the set-back floor: the same rims and blue band, at the same heights
  out.push(cyl("shell6C", 0.38, 0.08, cx, cy, 2.6, 16), cyl("shell6B", 0.36, 0.92, cx, cy, 2.68, 16), cyl("glass6", 0.375, 0.45, cx, cy, 2.95, 16), cyl("shell6C", 0.38, 0.08, cx, cy, 3.6, 16), cyl("shell6C", 0.34, 0.32, cx, cy, 3.68, 16), cyl("glass6", 0.35, 0.45, cx, cy, 4.0, 16), cyl("cop6", 0.37, 0.06, cx, cy, 4.45, 16), cyl("glow6", 0.2, 0.08, cx, cy, 4.51, 12, 0.14));
  // bars of the control room, and the glass of its cabin
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; out.push(rod([cx + 0.36 * Math.cos(a), cy + 0.36 * Math.sin(a), 4.0], [cx + 0.36 * Math.cos(a), cy + 0.36 * Math.sin(a), 4.45], 0.02, 0.02, "chr6", 4)); }
  // one shed of glass on the front tile, a second behind
  out.push(...sheds(-1.0, 0.25, -1.1, -0.55, 3.7, 1), ...sheds(-1.0, 0.3, 0.15, 0.75, 3.7, 1));
  // the frame that closes the upper floor where the line begins: two posts, a lintel, the heads of the pipes
  for (const x of [-1.1, 1.1]) out.push(box("cop6", 0.1, 0.08, 1.12, x, -0.54, 2.6));
  out.push(box("shell6C", 2.3, 0.08, 0.1, 0, -0.54, 3.62));
  for (const x of [-0.55, 0.55]) out.push(box("shell6C", 0.46, 0.14, 0.42, x, -0.57, 3.6), box("cop6", 0.5, 0.1, 0.05, x, -0.57, 4.02));
  out.push(...pipes(-0.5, 1.3), ...cutWall(-0.53, 2.6), box("shell6B", 2.14, 0.05, 0.92, 0, -0.53, 2.68), box("glass6", 2.14, 0.06, 0.45, 0, -0.53, 2.95));
  return out;
}
/** The line of halls: a flat roof 3.3 high with two copper pipes all along, a collar, vents or a tank, and a skylight on each tile. */
function line(): Primitive[] {
  const out: Primitive[] = [...skin("Line", 1.6, 3.3), ...dressing("Line", 1.6, 3.3, 1, 3), ...pipes(-M, M)];
  for (const y of [-1, 0, 1]) {
    for (const x of [-0.55, 0.55]) out.push(rod([x, y + 0.03, 3.75], [x, y - 0.03, 3.75], 0.24, 0.24, "shell6C", 10));
    // a framed skylight between the pipes
    const d = y === 0 ? 0.7 : 0.56;
    out.push(box("glass6C", 0.3, d, 0.05, 0, y, 3.38), box("chr6", 0.04, d, 0.06, -0.17, y, 3.4), box("chr6", 0.04, d, 0.06, 0.17, y, 3.4));
    for (const e of [-d / 2, 0, d / 2]) out.push(box("chr6", 0.36, 0.04, 0.06, 0, y + e, 3.4));
  }
  for (const x of [-1, 1]) {
    out.push(...vents([[x, -1.2], [x, -0.8]], 3.4, 0.11), ...vents([[x, 1]], 3.4, 0.16));
    // on the middle tile, a tank of enamel
    out.push(cyl("tea6", 0.15, 0.3, x, 0, 3.4, 10), cyl("shell6C", 0.17, 0.05, x, 0, 3.7, 10), cyl("cop6", 0.05, 0.08, x, 0, 3.75, 6));
  }
  for (const y of [-0.53, -0.47, 0.47, 0.53]) out.push(...cutWall(y, 3.3));
  return out;
}
/** The corner hall: a block of 2.6 with a squat round process tower of ivory on the NW corner, copper bands, platforms and a light. */
function turn(): Primitive[] {
  const out: Primitive[] = [...skin("Turn", 1.6, 2.6), ...dressing("Turn", 1.6, 2.6, 1, 4), cyl("cor6", 0.3, 0.6, 0.6, 0.6, 2.6, 12)];
  // the corner rises as a block of offices, three floors of glass with fins of copper, a lantern of glass along its roof
  const c = -0.42, h = 0.78;
  for (let f = 0; f < 3; f++) {
    const z = 2.68 + f * 0.8;
    out.push(box(f % 2 ? "glass6B" : "glass6", 2 * h - 0.12, 2 * h - 0.12, 0.8, c, c, z), box("shell6", 2 * h, 2 * h, 0.16, c, c, z), box("tea6", 2 * h + 0.04, 2 * h + 0.04, 0.05, c, c, z + 0.16));
    for (let d = 0; d < 4; d++) out.push(...moved(turned(ribbon(-h + 0.08, h - 0.08, -h + 0.04, z + 0.21, 0.59, 0.28, 0.4, f * 3 + d), d * Q), c, c));
  }
  // a gear on the two front faces of the offices, over the middle floor
  for (const d of [0, 3]) out.push(...moved(turned(gear(0, 3.88, 0.34, -h - 0.04), d * Q), c, c));
  for (const [x, y] of [[-h, -h], [h, -h], [h, h], [-h, h]]) out.push(box("cop6", 0.12, 0.12, 2.5, c + x, c + y, 2.6));
  out.push(box("shell6C", 2 * h + 0.16, 2 * h + 0.16, 0.12, c, c, 5.08), ...moved(vault({ half: 0.42, z: 5.2, rise: 0.4, b0: -0.6, b1: 0.6, axis: "x" }), c, c));
  out.push(...vents([[0.8, -0.6]], 2.6));
  return out;
}
/** The fork: a wide drum hall of ivory with copper ribs, a band of glass, a low glass cone on its roof. */
function fork(): Primitive[] {
  const out: Primitive[] = [...layer("Fork", "shell6", 1.6, 2.2), ...dressing("Fork", 1.6, 2.2, 1, 5), ...roof("Fork", 2.2), cyl("shell6", 1.05, 1.9, 0, 0, 1.6, 22), cyl("glass6", 1.065, 0.9, 0, 0, 2.6, 22), cyl("cop6", 1.075, 0.06, 0, 0, 2.5, 22), cyl("shell6C", 1.1, 0.08, 0, 0, 3.5, 22)];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; out.push(rod([1.06 * Math.cos(a), 1.06 * Math.sin(a), 1.6], [1.06 * Math.cos(a), 1.06 * Math.sin(a), 3.5], 0.03, 0.03, "cop6", 4)); }
  // bars round the drum at the height of the glass
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * Math.PI; out.push(rod([1.07 * Math.cos(a), 1.07 * Math.sin(a), 2.6], [1.07 * Math.cos(a), 1.07 * Math.sin(a), 3.1], 0.018, 0.018, "chr6", 4)); }
  // a low glass cone on the drum, with a copper apex and its lamp
  out.push(cyl("glass6C", 1.0, 0.5, 0, 0, 3.58, 22, 0.12), cyl("cop6", 0.16, 0.05, 0, 0, 4.6, 10), cyl("glow6", 0.1, 0.04, 0, 0, 4.65, 10));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; out.push(rod([Math.cos(a), Math.sin(a), 3.58], [0.12 * Math.cos(a), 0.12 * Math.sin(a), 4.6], 0.025, 0.025, "cop6", 4)); }
  // four small tanks at the corners of the roof
  for (const [x, y] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) out.push(cyl("tea6", 0.14, 0.34, x, y, 2.2, 10), cyl("shell6C", 0.16, 0.05, x, y, 2.54, 10));
  return out;
}
const TOP: Record<string, () => Primitive[]> = { Lone: lone, End: end, Line: line, Turn: turn, Fork: fork };
export const hall6: Model = joined((part) => [...base(part), ...TOP[part]()]);

// ---------- hangar6 ----------
/** The top of the shell over the foot at 2.2: its height at a across the middle (at x = a). */
const zc = (a: number): number => 2.2 + 2.8 * (1 - (Math.abs(a) / H) ** 2.3);
/** A panel of the gate on the front of a shell, from x0 to x1 under its arch. */
const panel = (role: string, x0: number, x1: number): Primitive[] => leaf(role, [[x0, -H - 0.03, 2.3], [x1, -H - 0.03, 2.3], [x1, -H - 0.03, zc(x1) - 0.2], [x0, -H - 0.03, zc(x0) - 0.2]], 0.04);
/** Ivory cross bars on a gate panel, at each height z, over the part of the arch that is high enough. */
const crossBars = (x0: number, x1: number, zs: number[]): Primitive[] => zs.flatMap((z) => {
  const xs = Array.from({ length: 21 }, (_, i) => x0 + ((x1 - x0) * i) / 20).filter((x) => zc(x) - 0.2 > z + 0.05);
  return xs.length < 2 ? [] : [box("shell6C", xs[xs.length - 1] - xs[0], 0.05, 0.05, (xs[0] + xs[xs.length - 1]) / 2, -H - 0.05, z)];
});
/** The lone hangar: a parabolic shell, its gate of two blue panels half open on a lit inside, a red locomotive nose coming out. */
function hangarLone(): Primitive[] {
  const out: Primitive[] = [...layer("Lone", "shell6", 1.6, 2.2), ...dressing("Lone", 1.6, 2.2, 1, 3), ...vault({ half: H, z: 2.2, rise: 2.8, b0: -H, b1: H, axis: "y", stripe: "azu6", ribs: 4 })];
  out.push(...leaf("lit6", [[-1.0, -H - 0.005, 2.3], [1.0, -H - 0.005, 2.3], [1.0, -H - 0.005, zc(1) - 0.2], [-1.0, -H - 0.005, zc(-1) - 0.2]], 0.02));
  out.push(...panel("azu6", -1.1, -0.1), ...panel("azu6", 0.1, 1.1), ...crossBars(-1.1, -0.1, [2.7, 3.5, 4.3]), ...crossBars(0.1, 1.1, [2.7, 3.5, 4.3]));
  // the nose of the locomotive: red, a ring of ivory, a lamp on top
  out.push(rod([0, -H - 0.01, 2.4], [0, -H - 0.12, 2.4], 0.36, 0.34, "red6", 12), rod([0, -H - 0.12, 2.4], [0, -H - 0.15, 2.4], 0.37, 0.37, "shell6C", 12), cyl("lit6", 0.1, 0.05, 0, -H - 0.12, 2.76, 8), rod([0, -H - 0.15, 2.4], [0, -H - 0.16, 2.4], 0.1, 0.1, "chr6", 8));
  // the back of the hangar: a big fan of glass under the arch
  out.push(...fan(H, 2.2, 2.6, H + 0.06));
  // round portholes on each flank, lying across the shell
  for (const s of [-1, 1]) for (const y of [-0.9, -0.3, 0.3, 0.9]) out.push(rod([s * H, y, 1.9], [s * (H + 0.07), y, 1.9], 0.15, 0.15, "chr6", 8), rod([s * (H + 0.07), y, 1.9], [s * (H + 0.09), y, 1.9], 0.1, 0.1, "lit6", 8));
  return out;
}
/** The shell of the joined hangars over b0..b1: ivory, a ridge of glass, a copper rib every half tile, a joint between. */
export function hull(b0: number, b1: number, axis: "x" | "y", ribs: number[]): Primitive[] {
  const k = curve(H, 2.2, 2.8), out = vault({ half: H, z: 2.2, rise: 2.8, b0, b1, axis, stripe: "azu6", ribs: 0, glass: false });
  const p = (a: number, b: number, z: number): Vec3 => axis === "y" ? [a, b, z] : [b, a, z];
  for (const i of [4, 5, 6, 7]) {
    const [a, q] = [k[i], k[i + 1]], pts = [p(a[0], b0, a[1] + 0.02), p(q[0], b0, q[1] + 0.02), p(q[0], b1, q[1] + 0.02), p(a[0], b1, a[1] + 0.02)];
    const s = sheet(i % 2 ? "glass6" : "glass6C", axis === "y" ? pts : [...pts].reverse(), 0.02);
    if (s) out.push(s);
  }
  for (const i of [4, 6, 8]) out.push(rod(p(k[i][0], b0, k[i][1] + 0.03), p(k[i][0], b1, k[i][1] + 0.03), 0.022, 0.022, "chr6", 4));
  for (const b of ribs) out.push(drawn("cop6", curve(H + 0.05, 2.18, 2.87), axis, b - 0.04, b + 0.04));
  for (let b = -1; b <= 1; b += 0.5) if (b > b0) out.push(drawn("shell6D", curve(H + 0.008, 2.2, 2.808), axis, b - 0.01, b + 0.01));
  return out;
}
/** The end hangar: the same shell running on to the joint, its front a round glass apse. */
function hangarEnd(): Primitive[] {
  return [...layer("End", "shell6", 1.6, 2.2), ...dressing("End", 1.6, 2.2, 1, 6), ...hull(-H, M, "y", [-1.16, -0.75, -0.25, 0.25, 0.75, 1.25]), ...fan(H, 2.2, 2.6, -H - 0.02)];
}
/** The blue gate of the line, a tall front on the long side (drawn on N, one tile wide): arched hood, bars, its whole cog. */
function frontGate(): Primitive[] {
  return [box("shell6", 0.86, 0.66, 1.6, 0, -0.93, 2.2), ...vault({ half: 0.43, z: 3.8, rise: 0.46, b0: -1.28, b1: -0.5, axis: "y", ribs: 0, glass: false }),
    drawn("cop6", curve(0.47, 3.78, 0.53), "y", -1.33, -1.25), drawn("cop6", curve(0.46, 3.79, 0.51), "y", -0.92, -0.86), drawn("azu6", curve(0.4, 3.8, 0.42), "y", -1.34, -1.28),
    box("azu6", 0.82, 0.07, 2.1, 0, -1.29, 1.7), box("shell6C", 0.05, 0.08, 1.5, 0, -1.31, 1.7), ...[2.05, 2.75, 3.2].map((z) => box("shell6C", 0.82, 0.08, 0.05, 0, -1.31, z)),
    box("lit6", 0.82, 0.04, 0.06, 0, -1.32, 1.8), ...[-0.43, 0.43].map((x) => box("cop6", 0.07, 0.1, 2.12, x, -1.29, 1.7)), ...gear(0, 3.68, 0.3, -1.34)];
}
/** A small glazed bay on a flank (drawn on N), under its own little arch. */
function bay(): Primitive[] {
  return [box("shell6", 0.66, 0.5, 0.75, 0, -1.02, 2.2), ...vault({ half: 0.33, z: 2.95, rise: 0.34, b0: -1.3, b1: -0.7, axis: "y", ribs: 0, glass: false }),
    drawn("cop6", curve(0.37, 2.93, 0.4), "y", -1.34, -1.27), box("glass6C", 0.52, 0.03, 0.6, 0, -1.28, 2.3), ...[-0.26, 0, 0.26].map((x) => box("chr6", 0.035, 0.04, 0.66, x, -1.3, 2.28)), box("lit6", 0.22, 0.03, 0.34, 0.13, -1.29, 2.34)];
}
/** The line of hangars: the same long shell, the blue gate on the middle tile of each flank, glazed bays on the first, exhaust
 * stacks and the travelling crane with its crate on the last. */
function hangarLine(): Primitive[] {
  const out: Primitive[] = [...layer("Line", "shell6", 1.6, 2.2), ...dressing("Line", 1.6, 2.2, 1, 5), ...hull(-M, M, "y", [-1.25, -0.75, -0.25, 0.25, 0.75, 1.25])];
  for (const s of sides("Line")) out.push(...turned(frontGate(), s.d * Q), ...moved(turned(bay(), s.d * Q), 0, -1));
  for (const x of [-1.2, 1.2]) for (const y of [0.78, 1.22]) out.push(cyl("cor6", 0.13, 1.5, x, y, 2.2, 10), cyl("shell6C", 0.15, 0.1, x, y, 3.1, 10), cyl("chr6", 0.16, 0.06, x, y, 3.7, 10));
  // a ventilator on the ridge of the first tile
  out.push(cyl("chr6", 0.2, 0.4, 0, -1, 4.85, 10), cyl("shell6C", 0.26, 0.07, 0, -1, 5.25, 10), cyl("cop6", 0.08, 0.1, 0, -1, 5.32, 8));
  // the crane astride the ridge: two legs, the bridge and its cab, the crate hung over the east flank
  for (const x of [-0.6, 0.6]) out.push(box("och6", 0.14, 0.16, 1.1, x, 1, 4.2));
  out.push(box("och6B", 1.9, 0.24, 0.2, 0.15, 1, 5.3), box("och6", 0.4, 0.36, 0.26, -0.1, 1, 5.5), box("glow6", 0.3, 0.04, 0.12, -0.1, 0.8, 5.55));
  out.push(rod([0.96, 1, 5.3], [0.96, 1, 4.45], 0.02, 0.02, "chr6", 4), ...crate(0.96, 1, 4.12, 0.34, 0.34));
  return out;
}
/** Two short stacks of enamel and copper bands on a roof, a rim of chrome on top (under 6.4). */
const stack = (x: number, y: number): Primitive[] => [...[0, 1, 2, 3].map((i) => cyl(i % 2 ? "shell6C" : "cor6", 0.17, 0.23, x, y, 5.28 + i * 0.23, 12)), cyl("chr6", 0.18, 0.04, x, y, 6.16, 12)];
/** A tall blue gate on a free side, its face at y -1.3, standing on the foot at z 1.7 and h high: two leaves on a shell post, two
 * bars, a strip of light low on the door, and a gear centred on the upper third. */
function gate(h: number): Primitive[] {
  const y = -1.3, z0 = 1.7, zg = z0 + (5 * h) / 6;
  return [box("azu6", 1.3, 0.06, h, 0, y, z0), box("shell6C", 0.06, 0.08, h, 0, y - 0.01, z0), ...[z0 + 0.35, z0 + h / 2].map((z) => box("shell6C", 1.3, 0.08, 0.05, 0, y - 0.01, z)), box("lit6", 1.3, 0.04, 0.06, 0, y - 0.01, z0 + 0.1), ...gear(0, zg, 0.36, y - 0.01)];
}
/** The corner hangar: a block of 5.2 with a glazed corner, a roof of sheds, stacks, and a blue gate on each free side. */
function hangarTurn(): Primitive[] {
  const out: Primitive[] = [...layer("Turn", "shell6", 1.6, 5.2), ...dressing("Turn", 1.6, 5.2, 2, 7), ...roof("Turn", 5.2), cyl("glass6C", 0.5, 3.2, -0.7, -0.7, 2.0, 12)];
  out.push(...sheds(-1.0, 1.05, -0.3, 1.05, 5.28, 3), ...stack(-0.75, -0.75), ...stack(-0.2, -0.85));
  for (const s of sides("Turn")) out.push(...turned(gate(2.5), s.d * Q));
  return out;
}
/** The fork hangar: a cross of two shells, the one running on, the other ending in a glass apse on the free side; tall windows
 * on the joint faces. */
function hangarFork(): Primitive[] {
  const out: Primitive[] = [...layer("Fork", "shell6", 1.6, 2.2), ...dressing("Fork", 1.6, 2.2, 1, 8), ...hull(-M, M, "y", [-1.25, -0.75, 0.75, 1.25]), ...hull(-H, M, "x", [-1.16, -0.75, 0.75, 1.25]), ...turned(fan(H, 2.2, 2.8, -H - 0.02), 3 * Q)];
  for (const d of [0, 1, 2]) out.push(...turned([-0.9, -0.3, 0.3, 0.9].flatMap((x) => box("glass6", 0.36, 0.03, 1.0, x, -M - 0.02, 1.8)), d * Q));
  return out;
}
const HANGAR: Record<string, () => Primitive[]> = { Lone: hangarLone, End: hangarEnd, Line: hangarLine, Turn: hangarTurn, Fork: hangarFork };
export const hangar6: Model = joined((part) => [...base(part), ...HANGAR[part]()]);

export const CRAFTS6_HALLS: Record<string, Model> = { hangar6 };

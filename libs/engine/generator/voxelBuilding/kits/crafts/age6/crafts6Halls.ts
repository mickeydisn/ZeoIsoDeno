/** Halls of age 6 that join: hall6 (its top differs for each way it joins) and what its flanks share. Pure. */
import { box, cyl, drawn, H, joined, layer, M, type Model, moved, portal, type Primitive, Q, rod, ribbon, sides, turned, vault } from "../../quarters/electricTools.ts";
import { leaf } from "../../drawing/shapes.ts";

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
export function gear(x: number, z: number, r: number, y = -1.26): Primitive[] {
  const out: Primitive[] = [rod([x, y, z], [x, y - 0.06, z], r, r, "cop6", 14)];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; out.push(box("cop6", 0.12, 0.06, 0.12, x + Math.cos(a) * r * 1.05, y - 0.03, z + Math.sin(a) * r * 1.05)); }
  out.push(rod([x, y - 0.06, z], [x, y - 0.09, z], 0.6 * r, 0.6 * r, "shell6C", 14), rod([x, y - 0.09, z], [x, y - 0.12, z], 0.25 * r, 0.25 * r, "azu6", 10));
  return out;
}

/** The walls of a part from z0 to z1 on all four sides: copper ribs every 0.6, per floor a tall window with bars, lit panes and a sill, and one band of enamel. */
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
      const zb = z0 + j * fh + fh - 0.1, role = j % 2 ? "azu6" : "tea6";
      const segs: [number, number][] = door && zb < 1.0 ? [[x0 + 0.03, -0.45], [0.45, x1 - 0.03]] : [[x0 + 0.03, x1 - 0.03]];
      for (const [a, b] of segs) p.push(box(role, b - a, 0.05, 0.08, (a + b) / 2, y - 0.01, zb));
    }
    out.push(...turned(p, d * Q));
  }
  return out;
}
const roof = (part: string, z: number): Primitive[] => [...layer(part, "shell6C", z, z + 0.08), ...layer(part, "slab6B", z + 0.08, z + 0.1, -0.12)];
const vents = (pts: [number, number][], z: number, r = 0.12): Primitive[] => pts.flatMap(([x, y]) => [cyl("chr6", r, 0.22, x, y, z, 8), cyl("shell6C", r + 0.03, 0.04, x, y, z + 0.22, 8)]);

/** The walls up to 1.6 that follow the part: a plinth, an ivory shell, a band of glass, and the dressing of every side. */
export function base(part: string): Primitive[] {
  return [...layer(part, "slab6D", 0, 0.1, 0.03), ...layer(part, "shell6", 0.1, 1.6), ...layer(part, "glass6B", 0.45, 1.15, 0.02), ...layer(part, "shell6C", 1.52, 1.6, 0.03), ...dressing(part, 0.1, 1.6, 2, 1)];
}
/** Walls and glass that rise above 1.6 on every side of the part: a shell, a band of glass, a flat roof. */
function skin(part: string, z0: number, z1: number, role = "shell6"): Primitive[] {
  return [...layer(part, role, z0, z1), ...layer(part, "glass6", z0 + 0.3, z1 - 0.3, 0.02), ...roof(part, z1)];
}

const ROOF: [number, number][] = [[-1.22, 1.5], [-1.22, 2.0], [-0.7, 2.8], [0, 3.3], [0.7, 3.7], [1.22, 3.9], [1.22, 1.5]];
function lone(): Primitive[] {
  const out: Primitive[] = [drawn("shell6", ROOF, "x", -H, H)];
  for (const b of [-0.9, -0.45, 0, 0.45, 0.9]) out.push(drawn("cop6", ROOF.map(([a, z]): [number, number] => [a, z + 0.05]), "x", b - 0.03, b + 0.03));
  out.push(drawn("tea6", ROOF.map(([a, z]): [number, number] => [a, z - 0.05]), "x", -H - 0.01, H + 0.01));
  for (const x of [1.235, -1.235]) {
    out.push(...leaf("glass6", [[x, -0.95, 1.8], [x, 0.95, 1.8], [x, 0.95, 2.9], [x, -0.95, 2.05]]));
    for (const y of [-0.6, -0.2, 0.2, 0.6]) out.push(rod([x, y, 1.8], [x, y, 2.05 + ((y + 0.95) / 1.9) * 0.85], 0.025, 0.025, "chr6", 4));
    for (const [a, z] of ROOF.slice(2, 5)) out.push(rod([x * 1.01, a, z - 0.1], [x * 1.03, a, z - 0.1], 0.07, 0.07, "glass6C", 8));
  }
  return out;
}
/** The two roof pipes of the halls, over y0..y1 at x = ±0.55. */
const pipes = (y0: number, y1: number): Primitive[] => [-0.55, 0.55].map((x) => rod([x, y0, 3.75], [x, y1, 3.75], 0.2, 0.2, "cop6", 10));
const cutWall = (y: number, top: number): Primitive[] => ([["shell6", 0.1, 1.52], ["tea6", 1.52, 1.6], ["shell6", 1.6, 2.45], ["azu6", 2.45, 2.55], ["shell6", 2.55, top]] as const).map(([role, z0, z1]) => box(role, 2.36, 0.05, z1 - z0, 0, y, z0));
/** The end of a row: two factory floors with round corners, the upper set back, a round control room on a corner; on its front
 * tile a whole shed, and the closing frame where the pipes of the line come home. */
function end(): Primitive[] {
  const out: Primitive[] = [...skin("End", 1.6, 2.6), ...layer("End", "shell6B", 2.66, 3.6, -0.12, 0.4), ...layer("End", "glass6", 2.95, 3.4, -0.1, 0.4), ...dressing("End", 1.6, 2.6, 1, 2), ...roof("End", 3.6)];
  const [cx, cy] = [0.7, -0.88];
  // its foot is the rounded corner of the set-back floor: the same rims and blue band, at the same heights
  out.push(cyl("shell6C", 0.38, 0.08, cx, cy, 2.6, 16), cyl("shell6B", 0.36, 0.92, cx, cy, 2.68, 16), cyl("glass6", 0.375, 0.45, cx, cy, 2.95, 16), cyl("shell6C", 0.38, 0.08, cx, cy, 3.6, 16), cyl("shell6C", 0.34, 0.32, cx, cy, 3.68, 16), cyl("glass6", 0.35, 0.45, cx, cy, 4.0, 16), cyl("cop6", 0.37, 0.06, cx, cy, 4.45, 16), cyl("glow6", 0.2, 0.08, cx, cy, 4.51, 12, 0.14));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; out.push(rod([cx + 0.36 * Math.cos(a), cy + 0.36 * Math.sin(a), 4.0], [cx + 0.36 * Math.cos(a), cy + 0.36 * Math.sin(a), 4.45], 0.02, 0.02, "chr6", 4)); }
  out.push(...sheds(-1.0, 0.25, -1.1, -0.55, 3.7, 1), ...sheds(-1.0, 0.3, 0.15, 0.75, 3.7, 1));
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
    const d = y === 0 ? 0.7 : 0.56;
    out.push(box("glass6C", 0.3, d, 0.05, 0, y, 3.38), box("chr6", 0.04, d, 0.06, -0.17, y, 3.4), box("chr6", 0.04, d, 0.06, 0.17, y, 3.4));
    for (const e of [-d / 2, 0, d / 2]) out.push(box("chr6", 0.36, 0.04, 0.06, 0, y + e, 3.4));
  }
  for (const x of [-1, 1]) {
    out.push(...vents([[x, -1.2], [x, -0.8]], 3.4, 0.11), ...vents([[x, 1]], 3.4, 0.16));
    out.push(cyl("tea6", 0.15, 0.3, x, 0, 3.4, 10), cyl("shell6C", 0.17, 0.05, x, 0, 3.7, 10), cyl("cop6", 0.05, 0.08, x, 0, 3.75, 6));
  }
  for (const y of [-0.53, -0.47, 0.47, 0.53]) out.push(...cutWall(y, 3.3));
  return out;
}
/** The corner hall: a block of 2.6 with a squat round process tower of ivory on the NW corner, copper bands, platforms and a light. */
function turn(): Primitive[] {
  const out: Primitive[] = [...skin("Turn", 1.6, 2.6), ...dressing("Turn", 1.6, 2.6, 1, 4), cyl("cor6", 0.3, 0.6, 0.6, 0.6, 2.6, 12)];
  const c = -0.42, h = 0.78;
  for (let f = 0; f < 3; f++) {
    const z = 2.68 + f * 0.8;
    out.push(box(f % 2 ? "glass6B" : "glass6", 2 * h - 0.12, 2 * h - 0.12, 0.8, c, c, z), box("shell6", 2 * h, 2 * h, 0.16, c, c, z), box("tea6", 2 * h + 0.04, 2 * h + 0.04, 0.05, c, c, z + 0.16));
    for (let d = 0; d < 4; d++) out.push(...moved(turned(ribbon(-h + 0.08, h - 0.08, -h + 0.04, z + 0.21, 0.59, 0.28, 0.4, f * 3 + d), d * Q), c, c));
  }
  for (const d of [0, 3]) out.push(...moved(turned(gear(0, 3.88, 0.34, -h - 0.04), d * Q), c, c));
  for (const [x, y] of [[-h, -h], [h, -h], [h, h], [-h, h]]) out.push(box("cop6", 0.12, 0.12, 2.5, c + x, c + y, 2.6));
  out.push(box("shell6C", 2 * h + 0.16, 2 * h + 0.16, 0.12, c, c, 5.08), ...moved(vault({ half: 0.42, z: 5.2, rise: 0.4, b0: -0.6, b1: 0.6, axis: "x" }), c, c));
  out.push(...vents([[0.8, -0.6]], 2.6));
  return out;
}
function fork(): Primitive[] {
  const out: Primitive[] = [...layer("Fork", "shell6", 1.6, 2.2), ...dressing("Fork", 1.6, 2.2, 1, 5), ...roof("Fork", 2.2), cyl("shell6", 1.05, 1.9, 0, 0, 1.6, 22), cyl("glass6", 1.065, 0.9, 0, 0, 2.6, 22), cyl("cop6", 1.075, 0.06, 0, 0, 2.5, 22), cyl("shell6C", 1.1, 0.08, 0, 0, 3.5, 22)];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; out.push(rod([1.06 * Math.cos(a), 1.06 * Math.sin(a), 1.6], [1.06 * Math.cos(a), 1.06 * Math.sin(a), 3.5], 0.03, 0.03, "cop6", 4)); }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * Math.PI; out.push(rod([1.07 * Math.cos(a), 1.07 * Math.sin(a), 2.6], [1.07 * Math.cos(a), 1.07 * Math.sin(a), 3.1], 0.018, 0.018, "chr6", 4)); }
  out.push(cyl("glass6C", 1.0, 0.5, 0, 0, 3.58, 22, 0.12), cyl("cop6", 0.16, 0.05, 0, 0, 4.6, 10), cyl("glow6", 0.1, 0.04, 0, 0, 4.65, 10));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; out.push(rod([Math.cos(a), Math.sin(a), 3.58], [0.12 * Math.cos(a), 0.12 * Math.sin(a), 4.6], 0.025, 0.025, "cop6", 4)); }
  for (const [x, y] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) out.push(cyl("tea6", 0.14, 0.34, x, y, 2.2, 10), cyl("shell6C", 0.16, 0.05, x, y, 2.54, 10));
  return out;
}
const TOP: Record<string, () => Primitive[]> = { Lone: lone, End: end, Line: line, Turn: turn, Fork: fork };
export const hall6: Model = joined((part) => [...base(part), ...TOP[part]()]);


/**
 * What the rail trades of age 6 are built of: rails, wheels, the floor, the closed end and the bare copper ribs of the
 * hangar. Pure.
 */
import { beam, box, coil, curve, drawn, fan, type Primitive, rock, rod, sheet, type Vec3 } from "./electricTools.ts";
import { gear } from "./crafts6Halls.ts";

const ball = (role: string, x: number, y: number, z: number, r: number): Primitive => rock(role, x, y, z, r, r, r, () => 0.5, 0, 1);
/** A wheel on an axle along x or y: its tyre, its hub. */
export const wheel = (x: number, y: number, z: number, r: number, axis: "x" | "y", w = 0.07): Primitive[] => {
  const p = (d: number): Vec3 => axis === "x" ? [x + d, y, z] : [x, y + d, z];
  return [rod(p(-w / 2), p(w / 2), r, r, "nav6", 12), rod(p(-w / 2 - 0.012), p(w / 2 + 0.012), r * 0.66, r * 0.66, "chr6", 12), rod(p(-w / 2 - 0.028), p(w / 2 + 0.028), r * 0.22, r * 0.22, "nav6B", 8)];
};
/** Rails along y from a to b, their middle at x, on sleepers laid on a floor at 0.055. */
export const track = (a: number, b: number, x: number): Primitive[] => {
  const n = Math.round((b - a) / 0.22);
  return [
    ...Array.from({ length: n }, (_, i) => box("slab6D", 0.8, 0.09, 0.03, x, a + ((i + 0.5) * (b - a)) / n, 0.055)),
    ...[-1, 1].flatMap((s) => [box("chr6B", 0.05, b - a, 0.05, x + s * 0.28, (a + b) / 2, 0.085), ...Array.from({ length: n }, (_, i) => box("nav6", 0.025, 0.035, 0.02, x + s * 0.32, a + ((i + 0.5) * (b - a)) / n, 0.083))]),
  ];
};
/** The floor of the works from y0 to y1, as wide as the hall, its plinth edge round it. */
export const floor = (y0: number, y1: number): Primitive[] => [box("slab6D", 2.46, y1 - y0, 0.035, 0, (y0 + y1) / 2, 0), box("shell6", 2.28, y1 - y0 - 0.1, 0.055, 0, (y0 + y1) / 2, 0)];
/** The end of the shell closed across at y (0.06 thick, back from y): foot walls and arch in one piece. */
const cap = (role: string, y: number): Primitive => drawn(role, [[-1.19, 0], [1.19, 0], ...curve(1.19, 2.2, 2.78).reverse()], "y", y, y + 0.06);
/** A band following the arch of the shell, between an outer and an inner curve, over y0..y1. */
const arch = (role: string, out: number, top: number, inn: number, low: number, y0: number, y1: number): Primitive[] => {
  const o = curve(out, 2.2, top - 2.2), n = curve(inn, 2.2, low - 2.2);
  return Array.from({ length: 12 }, (_, i) => drawn(role, [o[i], o[i + 1], n[i + 1], n[i]], "y", y0, y1));
};

export function gateway(): Primitive[] {
  // the dark inside, its strips of light
  const out: Primitive[] = [cap("nav6", 0.486), ...[[2.25, 1.8], [2.95, 1.5], [3.6, 1.2]].map(([z, w]) => box("lit6", w, 0.03, 0.06, 0, 0.47, z))];
  for (const x of [-0.88, 0.65, 0.92]) out.push(box("lit6", 0.06, 0.03, 1.5, x, 0.47, 0.35), box("glass6B", 0.14, 0.02, 1.62, x, 0.478, 0.29));
  // the frame of copper: foot posts and the arch, a line of light inside it, rivets
  out.push(...arch("cop6", 1.3, 5.08, 1.08, 4.82, 0.38, 0.52), ...arch("glow6", 1.085, 4.828, 1.04, 4.78, 0.42, 0.5));
  for (const s of [-1, 1]) {
    out.push(box("cop6", 0.22, 0.14, 2.2, s * 1.19, 0.45, 0), box("glow6", 0.045, 0.08, 2.16, s * 1.06, 0.46, 0.04), box("cop6B", 0.3, 0.2, 0.16, s * 1.19, 0.43, 0), box("shell6C", 0.28, 0.18, 0.08, s * 1.19, 0.44, 2.16));
    for (let i = 0; i < 6; i++) out.push(box("cop6C", 0.06, 0.03, 0.06, s * 1.19, 0.368, 0.3 + i * 0.34));
    // the tall leaf folded out against the side: blue, ivory bars, hinges, its handle
    const x = s * 1.35;
    out.push(drawn("azu6", [[0.04, 0.04], [0.38, 0.04], [0.38, 2.7], [0.04, 2.55]], "x", x - 0.03, x + 0.03));
    for (const z of [0.25, 0.95, 1.65, 2.35]) out.push(box("shell6C", 0.025, 0.34, 0.06, x + s * 0.04, 0.21, z), ball("chr6", x + s * 0.055, 0.08, z + 0.03, 0.018));
    out.push(box("shell6C", 0.025, 0.05, 2.2, x + s * 0.042, 0.21, 0.2), box("chr6", 0.03, 0.03, 0.3, x + s * 0.045, 0.1, 1.15));
    for (const z of [0.4, 1.5, 2.4]) out.push(box("cop6B", 0.14, 0.07, 0.12, s * 1.28, 0.415, z));
  }
  return [...out, ...gear(0, 4.45, 0.27, 0.38)];
}
/** The quay on the east: a light canopy of glass on one row of blue posts, copper bobbins and wheel sets. */
export function quay(): Primitive[] {
  const out: Primitive[] = [box("slab6D", 0.7, 3.3, 0.18, 0.95, -1.65, 0), box("slab6C", 0.68, 3.26, 0.04, 0.95, -1.65, 0.18), box("glow6", 0.02, 3.2, 0.03, 0.585, -1.65, 0.12)];
  for (let i = 0; i < 11; i++) out.push(box("och6", 0.06, 0.16, 0.012, 0.66, -3.1 + i * 0.3, 0.22));
  const zc = (x: number) => 1.5 + ((x - 0.6) / 0.75) * 0.25;
  for (let i = 0; i < 6; i++) {
    const a = -3.15 + i * 0.51, b = a + 0.47, pts: Vec3[] = [[0.6, a, zc(0.6)], [1.35, a, zc(1.35)], [1.35, b, zc(1.35)], [0.6, b, zc(0.6)]];
    for (const q of [pts, [...pts].reverse()]) { const s = sheet(i % 2 ? "glass6" : "glass6C", q, 0.012); if (s) out.push(s); }
    out.push(beam("chr6", [0.6, a - 0.02, zc(0.6)], [1.35, a - 0.02, zc(1.35)], 0.03));
  }
  for (const x of [0.6, 1.35]) out.push(beam("cop6", [x, -3.18, zc(x)], [x, -0.1, zc(x)], 0.04));
  for (const y of [-2.9, -2.0, -1.1, -0.2]) out.push(box("azu6", 0.07, 0.07, 1.5, 1.25, y, 0.22), box("azu6B", 0.14, 0.14, 0.06, 1.25, y, 0.22), beam("azu6", [1.25, y, 1.35], [0.85, y, zc(0.85) - 0.02], 0.035), ball("amb6", 1.25, y, 1.77, 0.04));
  for (const [y, h] of [[-2.55, 0.36], [-2.05, 0.26], [-0.45, 0.4]]) out.push(...coil(0.92, y, 0.22, 0.19, h, "cop6", 3));
  for (const y of [-1.45, -0.95]) out.push(rod([0.72, y, 0.42], [1.12, y, 0.42], 0.035, 0.035, "chr6", 8), ...wheel(0.76, y, 0.42, 0.2, "x"), ...wheel(1.08, y, 0.42, 0.2, "x"));
  return out;
}

// ---------- the bare ribs of the hangar ----------
const RIBS = [-2.38, -1.68, -0.98, -0.28, 0.42];
export function skeleton(): Primitive[] {
  const out: Primitive[] = [];
  for (const s of [-1, 1]) {
    out.push(box("shell6", 0.14, 2.94, 0.45, s * 1.14, -0.97, 0), box("shell6C", 0.2, 2.96, 0.06, s * 1.14, -0.97, 0.45), box("tea6", 0.025, 2.9, 0.06, s * 1.222, -0.97, 0.28));
  }
  for (const y of RIBS) {
    out.push(...arch("cop6", 1.25, 5.0, 1.13, 4.88, y - 0.06, y + 0.06), box("cop6B", 0.13, 0.08, 0.19, 0, y, 4.71));
    for (const s of [-1, 1]) {
      out.push(box("cop6", 0.12, 0.12, 2.2, s * 1.19, y, 0), box("cop6B", 0.19, 0.17, 0.14, s * 1.19, y, 0), box("shell6C", 0.17, 0.16, 0.08, s * 1.19, y, 2.16));
      for (const z of [0.75, 1.2, 1.65]) out.push(box("cop6C", 0.02, 0.05, 0.05, s * 1.258, y, z));
    }
  }
  const k = curve(1.17, 2.2, 2.74);
  for (const i of [2, 4, 6, 8, 10]) out.push(rod([k[i][0], -2.38, k[i][1]], [k[i][0], 0.44, k[i][1]], 0.028, 0.028, "chr6", 6));
  // the crane beam of ochre under the top
  out.push(box("och6", 0.16, 2.9, 0.18, 0, -0.99, 4.55), box("och6B", 0.24, 2.9, 0.04, 0, -0.99, 4.52), box("nav6", 0.26, 0.08, 0.26, 0, -2.45, 4.5), ball("amb6", 0, -2.45, 4.8, 0.06));
  return out;
}
/** The end wall of the shell: closed, a fan of glass under the arch, lit panes below. */
export function back(): Primitive[] {
  const out: Primitive[] = [cap("shell6", 0.486), ...fan(1.08, 2.2, 2.56, 0.486), box("tea6", 2.2, 0.02, 0.09, 0, 0.475, 1.92)];
  for (let i = 0; i < 6; i++) {
    const x = -0.85 + i * 0.34;
    out.push(box(i % 3 === 1 ? "lit6" : "glass6B", 0.26, 0.02, 1.2, x, 0.475, 0.55), box("chr6", 0.26, 0.035, 0.035, x, 0.462, 1.13), box("shell6C", 0.3, 0.06, 0.06, x, 0.455, 0.49));
  }
  return out;
}


/**
 * The rail trades of age 6 as the end of a wing of the hangar (`Head`): the engine leaving through the great gate, and
 * the shell stripped to its copper ribs where a tram wagon hangs over its bogies. Pure.
 */
import { beam, box, cable, coil, curve, drawn, fan, flywheel, type Model, type Primitive, rock, rod, round, sheet, slab, type Vec3 } from "./electricTools.ts";
import { CRAFTS6_HALLS, gear } from "./crafts6Halls.ts";
import { head, hallRows } from "./headTools.ts";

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

// ---------- loco6: the hangar opens its great gate, the long red engine comes out under the wire ----------
const X = -0.2;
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
/** The long red engine: bogies, a rounded nose striped with ivory, lamp and buffers, two pantographs on the wire. */
function engine(): Primitive[] {
  const out: Primitive[] = [];
  const body = (role: string, hw: number, y0: number, z0: number, z1: number, r = 0.34) => slab(role, round([X - hw, X + hw, y0, 0.56], [r, 0.08, 0.08, r]), z0, z1);
  for (const c of [-2.27, -0.33]) {
    out.push(box("nav6B", 0.5, 0.74, 0.1, X, c, 0.27));
    for (const s of [-1, 1]) out.push(...wheel(X + s * 0.3, c - 0.18, 0.29, 0.16, "x", 0.08), ...wheel(X + s * 0.3, c + 0.18, 0.29, 0.16, "x", 0.08), box("chr6B", 0.04, 0.6, 0.06, X + s * 0.375, c, 0.27));
  }
  out.push(body("nav6", 0.36, -2.73, 0.29, 0.41), body("red6B", 0.44, -2.89, 0.38, 0.48), body("red6", 0.46, -2.95, 0.48, 0.72), body("shell6C", 0.475, -2.93, 0.72, 0.83), body("red6", 0.46, -2.87, 0.83, 0.92));
  out.push(body("pane6", 0.42, -2.69, 0.92, 1.15, 0.3), body("red6", 0.44, -2.59, 1.15, 1.24, 0.3), body("shell6B", 0.34, -2.37, 1.24, 1.31, 0.26));
  for (let i = 0; i < 7; i++) {
    const y = -2.13 + i * 0.4;
    for (const s of [-1, 1]) out.push(box("red6", 0.04, 0.07, 0.24, X + s * 0.425, y, 0.92), box("chr6", 0.03, 0.2, 0.1, X + s * 0.465, y + 0.17, 0.54), box("shell6C", 0.02, 0.26, 0.04, X + s * 0.467, y + 0.17, 0.66));
    if (i < 6 && i % 2 === 0) out.push(box("lit6", 0.02, 0.24, 0.18, X - 0.425, y + 0.2, 0.95));
  }
  out.push(box("chr6", 0.03, 0.06, 0.23, X, -2.695, 0.92), ...[-1, 1].map((s) => box("chr6", 0.025, 0.04, 0.23, X + s * 0.24, -2.67, 0.92, s * 0.3)));
  // the ivory stripes of the nose, headlamp, buffers, tail lamps
  out.push(box("shell6C", 0.07, 0.03, 0.2, X - 0.11, -2.955, 0.5), box("shell6C", 0.07, 0.03, 0.2, X + 0.11, -2.955, 0.5));
  out.push(rod([X, -2.93, 0.78], [X, -3.0, 0.78], 0.14, 0.13, "chr6", 12), rod([X, -2.98, 0.78], [X, -3.03, 0.78], 0.095, 0.08, "lit6", 12));
  for (const s of [-1, 1]) out.push(rod([X + s * 0.26, -2.83, 0.43], [X + s * 0.26, -3.03, 0.43], 0.035, 0.035, "chr6B", 8), rod([X + s * 0.26, -3.03, 0.43], [X + s * 0.26, -3.06, 0.43], 0.075, 0.075, "chr6", 10), ball("amb6", X + s * 0.28, -2.89, 0.6, 0.045));
  // roof vents, pantographs
  for (const y of [-1.35, -1.05]) out.push(box("chr6B", 0.36, 0.2, 0.06, X, y, 1.3), box("nav6", 0.28, 0.04, 0.02, X, y, 1.355));
  for (const y of [-1.9, -0.35]) {
    out.push(box("cop6", 0.34, 0.3, 0.04, X, y, 1.3), box("nav6", 0.56, 0.07, 0.035, X, y, 2.055), box("cop6", 0.3, 0.09, 0.015, X, y, 2.075));
    for (const s of [-1, 1]) out.push(beam("nav6", [X + s * 0.14, y, 1.33], [X + s * 0.14, y - 0.3, 1.7], 0.035), beam("nav6", [X + s * 0.14, y - 0.3, 1.7], [X + s * 0.14, y, 2.07], 0.035), ball("chr6", X + s * 0.14, y - 0.3, 1.7, 0.03));
  }
  return out;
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
function loco(): Primitive[] {
  const out: Primitive[] = [...floor(-3.46, 0.5), ...track(-3.4, 0.5, X), ...quay(), ...engine(), ...gateway()];
  // the two slim portals of the line, the wire
  out.push(beam("nav6", [X, -3.2, 2.1], [X, 0.5, 2.1], 0.022));
  for (const y of [-2.7, -0.9]) {
    for (const x of [-1.04, 0.47]) out.push(cyl6(x, y, 0.055, 0.1), rod([x, y, 0.08], [x, y, 2.3], 0.035, 0.028, "cop6", 8), ball("amb6", x, y, 2.35, 0.055));
    out.push(beam("cop6", [-1.04, y, 2.27], [0.47, y, 2.27], 0.04), beam("cop6B", [-1.04, y, 1.9], [-0.75, y, 2.27], 0.025), beam("cop6B", [0.47, y, 1.9], [0.18, y, 2.27], 0.025), rod([X, y, 2.27], [X, y, 2.1], 0.012, 0.012, "nav6", 4), rod([X, y, 2.2], [X, y, 2.16], 0.04, 0.04, "shell6C", 8));
  }
  // by the open side: a signal and a cable drum
  out.push(rod([-1.05, -1.8, 0.05], [-1.05, -1.8, 0.75], 0.025, 0.025, "chr6", 6), box("nav6", 0.14, 0.1, 0.28, -1.05, -1.8, 0.7), ball("amb6", -1.05, -1.86, 0.91, 0.035), ball("glow6", -1.05, -1.86, 0.78, 0.035), ...coil(-0.96, -0.3, 0.055, 0.15, 0.22, "cop6", 2));
  return [...out, ...hallRows(CRAFTS6_HALLS.hangar6, [0, 1, 2], 0.5)];
}
/** The ivory foot of a mast. */
const cyl6 = (x: number, y: number, r: number, h: number): Primitive => rod([x, y, 0.03], [x, y, 0.03 + h], r, r, "shell6C", 10);

// ---------- wagon6: the bare ribs of the hangar, the tram wagon hung over its bogies ----------
const RIBS = [-2.38, -1.68, -0.98, -0.28, 0.42], C = -1.0;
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
function tram(): Primitive[] {
  const out: Primitive[] = [];
  const b = (role: string, l: number, hw: number, z0: number, z1: number, r = 0.3) => slab(role, round([-hw, hw, C - l, C + l], r), z0, z1);
  out.push(b("nav6", 1.04, 0.37, 1.7, 1.79), b("red6", 1.15, 0.45, 1.79, 2.08), b("shell6C", 1.163, 0.463, 2.08, 2.16), b("glass6B", 1.12, 0.415, 2.16, 2.44), b("shell6C", 1.158, 0.458, 2.44, 2.52), b("red6", 1.08, 0.38, 2.52, 2.6), b("shell6", 0.88, 0.27, 2.6, 2.7, 0.22));
  for (let i = 0; i < 7; i++) {
    const y = C - 0.84 + i * 0.28;
    for (const s of [-1, 1]) {
      out.push(box("red6", 0.03, 0.05, 0.28, s * 0.424, y, 2.16), box("chr6", 0.02, 0.16, 0.05, s * 0.458, y + 0.1, 1.9));
      if (i < 6 && (i + s) % 3) out.push(box("lit6", 0.02, 0.19, 0.2, s * 0.421, y + 0.14, 2.2));
    }
  }
  // its front: a lit pane, a lamp, bumper
  out.push(box("lit6", 0.34, 0.02, 0.2, 0, C - 1.128, 2.2), box("chr6", 0.025, 0.03, 0.24, 0, C - 1.14, 2.18), ball("amb6", -0.2, C - 1.14, 1.95, 0.05), ball("amb6", 0.2, C - 1.14, 1.95, 0.05), box("chr6B", 0.5, 0.06, 0.07, 0, C - 1.14, 1.79));
  // the two trolleys on the beam, their spreaders, the chains
  for (const y of [C - 0.62, C + 0.62]) {
    out.push(box("nav6", 0.3, 0.3, 0.14, 0, y, 4.38), box("och6B", 0.2, 0.2, 0.12, 0, y, 3.27), rod([0, y, 4.4], [0, y, 3.37], 0.018, 0.018, "nav6", 6), box("och6", 0.94, 0.09, 0.09, 0, y, 3.2));
    for (const s of [-1, 1]) {
      out.push(...wheel(s * 0.14, y, 4.5, 0.06, "x", 0.04), rod([s * 0.43, y, 3.22], [s * 0.36, y, 2.57], 0.016, 0.016, "chr6B", 6), box("cop6", 0.09, 0.09, 0.05, s * 0.36, y, 2.58));
      for (let i = 1; i < 5; i++) out.push(ball("chr6", s * (0.43 - 0.014 * i), y, 3.22 - 0.13 * i, 0.03));
    }
  }
  // the two blue bogies waiting on the track
  for (const c of [C - 0.65, C + 0.65]) {
    for (const s of [-1, 1]) for (const d of [-0.19, 0.19]) out.push(...wheel(s * 0.28, c + d, 0.27, 0.15, "x"));
    out.push(box("nav6", 0.44, 0.66, 0.09, 0, c, 0.3), box("azu6", 0.58, 0.56, 0.08, 0, c, 0.39), rod([0, c, 0.47], [0, c, 0.55], 0.12, 0.12, "chr6", 12), ...[-1, 1].map((s) => box("azu6B", 0.05, 0.66, 0.11, s * 0.36, c, 0.26)));
  }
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
function wagon(): Primitive[] {
  const out: Primitive[] = [...floor(-2.46, 0.5), ...track(-2.4, 0.45, 0), ...skeleton(), ...tram(), ...back(), ...cable([0.1, C - 0.62, 4.4], [1.07, C - 0.28, 2.2], 0.25, "nav6", 0.014, 8), box("och6", 0.1, 0.16, 0.22, 1.08, C - 0.28, 2.0)];
  // the wheel lathe at the front east corner: its bed, two bearings, the grey wheel, its motor
  const y = -2.03;
  out.push(box("slab6D", 0.46, 0.8, 0.13, 0.76, y, 0.055), ...flywheel([0.76, y, 0.55], 0.36, 0.12, "x", "chr6B", "chr6", 6), rod([0.6, y, 0.55], [0.94, y, 0.55], 0.06, 0.06, "nav6", 10));
  for (const x of [0.63, 0.89]) out.push(box("tea6", 0.08, 0.16, 0.4, x, y, 0.18));
  out.push(box("tea6B", 0.22, 0.22, 0.26, 0.82, y + 0.56, 0.055), ball("amb6", 0.82, y + 0.56, 0.35, 0.04), rod([0.82, y + 0.45, 0.22], [0.76, y + 0.2, 0.3], 0.03, 0.03, "cop6", 6));
  // spare wheel sets and a bobbin along the west wall, low
  for (const v of [-0.55, -0.1]) out.push(rod([-0.95, v, 0.23], [-0.55, v, 0.23], 0.03, 0.03, "chr6", 8), ...wheel(-0.91, v, 0.23, 0.17, "x"), ...wheel(-0.59, v, 0.23, 0.17, "x"));
  out.push(...coil(-0.82, -1.9, 0.055, 0.17, 0.26, "cop6", 2));
  return [...out, ...hallRows(CRAFTS6_HALLS.hangar6, [0, 2], 0.5)];
}

export const CRAFTS6_RAIL_HEADS: Record<string, Model> = { loco6: head(7, loco), wagon6: head(5, wagon) };

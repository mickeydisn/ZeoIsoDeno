/**
 * Homes, stair towers in the inner corner of an L (2x2, its middle at 0,0): one wing stands on the W side, one on the N
 * side. `turret4`: a round tower of the plaster of town4 under a slate cone. `turret3`: an eight-sided tower, brick below,
 * jettied half timber above, under a flared roof with its lantern. Door on S, free sides E and S. Pure.
 */
import { archN, beam, box, gableWall, type Model, moved, pane, polar, type Primitive, Q, type Rng, rock, rod, spun, TAU, turned } from "./homesTools.ts";

/** Middle of both towers, drawn towards the wings. */
const C = -0.25;
/** A drawing made on the face N, turned to the face that looks at angle `a`, about the tower. */
const onFace = (p: Primitive[], a: number): Primitive[] => moved(turned(p, a + Q), C, C);
/** A box from its edges. */
const slab = (role: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Primitive => box(role, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, z0);
/** The wall filling the corner up to both wings (walls at `w`), from the tower out to `end`; `grow` for bands. */
const corner = (role: string, w: number, end: number, z0: number, z1: number, grow = 0): Primitive[] => [
  slab(role, w - grow, C, w - grow, C, z0, z1),
  slab(role, w - grow, -0.7, C, end + grow, z0, z1),
  slab(role, C, end + grow, w - grow, -0.7, z0, z1),
];

// ---------- age 4: round, honey plaster, slate cone ----------

function turret4(rng: Rng): Primitive[] {
  const n = 12, r = 0.95, ap = r * Math.cos(Math.PI / n), top = 3.1, W = -1.32, end = 0.45, half = TAU / 24;
  const ring = (profile: [number, number][], role: (i: number, k: number) => string) => spun(profile, n, role, C, C, half);
  // stone foot, plaster, the bands at the floors of the wings, the cornice
  const out: Primitive[] = [
    ...ring([[r + 0.05, 0], [r + 0.04, 0.16]], () => "honeyD"),
    ...ring([[r, 0.14], [r, 0.9], [r, 1.75], [r, top]], () => "honey"),
    ...[0.86, 1.72].flatMap((z) => ring([[r + 0.04, z], [r + 0.04, z + (z > 1 ? 0.1 : 0.06)], [r, z + (z > 1 ? 0.11 : 0.07)]], () => "cream")),
    ...ring([[r + 0.01, top - 0.14], [r + 0.11, top], [r + 0.11, top + 0.08]], () => "cream"),
    // the walls to the wings, under a small course of tiles
    ...corner("honey", W, end, 0.16, 0.86), ...corner("honey", W, end, 0.92, 1.72), ...corner("honeyD", W, end, 0, 0.16, 0.03), ...corner("cream", W, end, 0.86, 0.92, 0.035), ...corner("cream", W, end, 1.72, 1.82, 0.05),
    ...corner("roofT", W, end, 1.82, 1.88, 0.02), ...corner("roofTB", W + 0.08, end - 0.08, 1.88, 1.93),
  ];
  // plaster flecks and dressed stones round the tower
  for (let i = 0; i < 34; i++) {
    const a = ((i % 7) - 1) * (TAU / n), z = 0.24 + ((i * 0.381) % 1) * 2.0;
    out.push(...onFace([box(["honeyB", "honeyC", "cream"][i % 3], 0.13, 0.02, 0.06, ((i * 0.618) % 1) * 0.3 - 0.15, -ap - 0.002, z)], a));
  }
  // the ring of six arched windows under the cone, and slate corbels
  for (let i = 0; i < 6; i++) out.push(...onFace(pane(0, -ap - 0.005, 2.45, { w: 0.17, h: 0.38, frame: "cream", arch: true, lit: true, shutter: "green" }), Q + (i * TAU) / 6));
  for (let i = 0; i < n; i++) out.push(...onFace([box("creamB", 0.07, 0.1, 0.09, -0.12, -ap - 0.02, top - 0.13), box("creamB", 0.07, 0.1, 0.09, 0.12, -ap - 0.02, top - 0.13)], (i * TAU) / n));
  // the stair windows climb round the free side
  for (const [deg, z] of [[120, 0.36], [90, 1.14], [60, 1.24], [30, 1.34], [0, 1.99], [-30, 2.13]]) out.push(...onFace(pane(0, -ap - 0.005, z, { w: 0.15, h: 0.3, frame: "cream", arch: true, lit: deg % 60 === 0, flowers: deg === 60 }), (deg / 180) * Math.PI));
  // the green door, its steps and its lamp, on S
  out.push(...onFace([
    ...archN(0, -ap - 0.03, 0.4, 0, 0.8, "cream", "green", false, 0.05), ...[-0.09, 0, 0.09].map((x) => box("greenB", 0.015, 0.05, 0.58, x, -ap - 0.065, 0.02)),
    rock("gold", 0.11, -ap - 0.1, 0.38, 0.022, 0.022, 0.022, () => 0.5, 0, 0), box("creamB", 0.64, 0.24, 0.06, 0, -ap - 0.13, 0), box("creamB", 0.52, 0.13, 0.06, 0, -ap - 0.075, 0.06),
    rod([0.3, -ap + 0.02, 0.84], [0.3, -ap - 0.15, 0.84], 0.014, 0.014, "iron", 5), box("iron", 0.11, 0.11, 0.025, 0.3, -ap - 0.14, 0.82), box("lit", 0.08, 0.08, 0.13, 0.3, -ap - 0.14, 0.69), box("iron", 0.11, 0.11, 0.025, 0.3, -ap - 0.14, 0.67),
  ], Q));
  // a rose climbing on E
  out.push(...onFace([
    box("clay", 0.18, 0.12, 0.14, 0.14, -ap - 0.07, 0), rod([0.14, -ap - 0.02, 0.1], [0.02, -ap - 0.02, 0.8], 0.018, 0.014, "woodD", 5), rod([0.02, -ap - 0.02, 0.8], [0.14, -ap - 0.02, 1.62], 0.014, 0.01, "woodD", 5),
    ...Array.from({ length: 18 }, (_, i) => rock(i % 4 === 1 ? "rose" : i % 2 ? "leaf" : "leafB", 0.08 + Math.sin(i * 1.9) * 0.11, -ap - 0.035, 0.18 + i * 0.083, 0.065, 0.045, 0.06, rng, 0.2, 0)),
  ], 0));
  // the slate cone, its gold ball and flag
  out.push(
    ...ring([[r + 0.14, top + 0.06], [0.74, top + 0.42], [0.36, top + 1.0], [0.02, top + 1.6]], (i, k) => (i + k) % 2 ? "slate" : "slateC"),
    ...ring([[r + 0.14, top + 0.03], [r + 0.145, top + 0.08]], () => "slateD"),
    rock("gold", C, C, top + 1.62, 0.08, 0.08, 0.09, rng, 0, 1), rod([C, C, top + 1.6], [C, C, top + 2.05], 0.016, 0.016, "gold", 5), box("wine", 0.28, 0.018, 0.14, C + 0.15, C, top + 1.88), box("gold", 0.07, 0.022, 0.141, C + 0.05, C, top + 1.88),
  );
  return out;
}

// ---------- age 3: eight-sided, brick and jettied half timber ----------

/** A panel of oak frame on a face N at y (copied from the house of homes3.ts). */
function frame(x0: number, x1: number, y: number, z0: number, z1: number, pattern: number): Primitive[] {
  const n = Math.max(1, Math.round((x1 - x0) / 0.375)), w = (x1 - x0) / n, f = y - 0.012, out: Primitive[] = [box("infill", x1 - x0, 0.08, z1 - z0, (x0 + x1) / 2, y + 0.04, z0)];
  for (const z of [z0, z1 - 0.075]) out.push(box("oak", x1 - x0 + 0.03, 0.05, 0.075, (x0 + x1) / 2, f, z));
  for (let i = 0; i <= n; i++) out.push(box("oak", i % n ? 0.05 : 0.08, 0.05, z1 - z0, x0 + i * w, f, z0));
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w + 0.03, b = a + w - 0.06, lo = z0 + 0.07, hi = z1 - 0.08, up = (i + pattern) % 2 === 0;
    out.push(beam("oak", [up ? a : b, f, lo], [up ? b : a, f, hi], 0.042));
  }
  return out;
}

function turret3(rng: Rng): Primitive[] {
  const n = 8, cos = Math.cos(Math.PI / n), low = 0.82, up = 0.92, R = low / cos, U = up / cos, half = TAU / 16, end = 0.3;
  const ring = (profile: [number, number][], role: (i: number, k: number) => string) => spun(profile, n, role, C, C, half);
  // the stone foot and the brick floor, its corners in stone
  const out: Primitive[] = [...ring([[R + 0.05, 0], [R + 0.04, 0.2]], (i) => i % 2 ? "footD" : "foot"), ...ring([[R + 0.06, 0.19], [R + 0.05, 0.24], [R, 0.25]], () => "footP"), ...ring([[R, 0.22], [R, 1.0]], () => "brick")];
  for (let i = 0; i < n; i++) {
    const a = half + (i * TAU) / n, [x, y] = polar(R - 0.02, a);
    for (let k = 0; k < 5; k++) out.push(box(k % 2 ? "foot" : "footP", k % 2 ? 0.1 : 0.14, k % 2 ? 0.14 : 0.1, 0.13, C + x, C + y, 0.25 + k * 0.145, a));
    for (let k = 0; k < 4; k++) out.push(...onFace([box(k % 2 ? "brickP" : "brickP^-0.2", 0.14, 0.02, 0.05, ((k * 0.618 + i * 0.3) % 1) * 0.36 - 0.18, -low - 0.003, 0.32 + k * 0.16)], (i * TAU) / n));
  }
  out.push(...corner("brick", -1.4, end, 0.25, 0.99), ...corner("foot", -1.4, end, 0, 0.2, 0.035), ...corner("footP", -1.4, end, 0.2, 0.25, 0.045));
  // the jetty: its carved beam and the joist ends
  out.push(...ring([[R, 0.95], [U + 0.025, 1.0], [U + 0.025, 1.075], [U - 0.04, 1.08]], () => "oakB"));
  for (let i = 0; i < n; i++) out.push(...onFace([-0.22, 0, 0.22].map((x) => box("oak", 0.06, 0.17, 0.08, x, -up + 0.06, 0.92)), (i * TAU) / n));
  // two floors of half timber
  for (let i = 0; i < n; i++) for (const [z0, z1, p] of [[1.07, 1.95, i], [2.02, 2.86, i + 1]]) out.push(...onFace(frame(-U * Math.sin(half), U * Math.sin(half), -up, z0, z1, p), (i * TAU) / n));
  out.push(...ring([[U, 1.93], [U + 0.04, 1.95], [U + 0.04, 2.03], [U, 2.05]], () => "oak"), ...ring([[U, 2.84], [U + 0.06, 2.88], [U + 0.06, 2.94]], () => "oak"));
  // the walls to the wings, framed on their free faces, a course of tiles over them
  out.push(
    ...corner("infill", -1.32, end - 0.02, 1.075, 1.95), ...corner("oakB", -1.34, end, 0.99, 1.075, 0.02),
    ...turned(frame(0.85, 1.32, -end, 1.07, 1.95, 0), Math.PI), ...turned(frame(-1.32, -0.85, -end, 1.07, 1.95, 1), Q),
    ...corner("oak", -1.32, end, 1.95, 2.02, 0.025), ...corner("tileM", -1.32, end, 2.02, 2.08, 0.04), ...corner("tileMB", -1.24, end - 0.08, 2.08, 2.13),
  );
  // small leaded windows, lit
  const lead = (deg: number, z: number, flowers = false) => onFace([
    ...pane(0, -up - 0.045, z, { w: 0.2, h: 0.32, frame: "oak", bar: "iron", lit: true, flowers }),
    ...[-1, 1].map((s) => beam("iron", [-0.09 * s, -up - 0.066, z + 0.02], [0.09 * s, -up - 0.066, z + 0.19], 0.012)),
  ], (deg / 180) * Math.PI);
  out.push(...[0, 45, 90].flatMap((d) => lead(d, 1.36, d === 90)), ...[0, 90, 180, 270, 135, -45].flatMap((d) => lead(d, 2.3, d === 0)));
  out.push(...onFace(pane(0, -low - 0.01, 0.5, { w: 0.14, h: 0.24, frame: "footP", lit: true }), 0));
  // the pointed oak door, its step and lantern, on S
  out.push(...onFace([
    box("footP", 0.48, 0.06, 0.56, 0, -low - 0.01, 0), gableWall("footP", 0.24, 0.56, 0.32, -low - 0.01, 0.06),
    box("woodD", 0.36, 0.06, 0.56, 0, -low - 0.03, 0), gableWall("woodD", 0.18, 0.56, 0.24, -low - 0.03, 0.06),
    ...[-0.09, 0, 0.09].map((x) => box("oakB", 0.015, 0.03, 0.64, x, -low - 0.06, 0.02)), ...[0.16, 0.48].map((z) => box("iron", 0.3, 0.02, 0.03, 0, -low - 0.075, z)),
    rock("gold", 0.11, -low - 0.09, 0.36, 0.022, 0.022, 0.022, () => 0.5, 0, 0), box("footP", 0.62, 0.26, 0.07, 0, -low - 0.14, 0),
    rod([0.29, -low + 0.02, 0.82], [0.29, -low - 0.13, 0.82], 0.014, 0.014, "iron", 5), box("iron", 0.1, 0.1, 0.025, 0.29, -low - 0.12, 0.8), box("lit", 0.075, 0.075, 0.12, 0.29, -low - 0.12, 0.68), box("iron", 0.1, 0.1, 0.025, 0.29, -low - 0.12, 0.66),
  ], Q));
  // the flared bell roof
  out.push(
    ...ring([[U + 0.11, 2.91], [U + 0.11, 2.96]], () => "oak"),
    ...ring([[U + 0.12, 2.95], [0.9, 3.1], [0.73, 3.28], [0.64, 3.52], [0.56, 3.76], [0.4, 3.98], [0.24, 4.18], [0.2, 4.36]], (i, k) => (i + k) % 2 ? "tileM" : "tileMB"),
  );
  for (let i = 0; i < n; i++) {
    const a = half + (i * TAU) / n, p = [[U + 0.12, 2.96], [0.9, 3.11], [0.73, 3.29], [0.64, 3.53], [0.56, 3.77], [0.4, 3.99], [0.24, 4.19], [0.2, 4.37]].map(([r, z]): [number, number, number] => { const [x, y] = polar(r, a); return [C + x, C + y, z]; });
    out.push(...p.slice(1).map((q, k) => rod(p[k], q, 0.022, 0.022, "tileMD", 5)));
  }
  // the open lantern, its cap and gold ball
  out.push(
    ...ring([[0.26, 4.34], [0.26, 4.4], [0.02, 4.41]], () => "oak"), box("lit", 0.11, 0.11, 0.18, C, C, 4.39),
    ...[0, 1, 2, 3].map((i) => { const [x, y] = polar(0.17, Q / 2 + i * Q); return rod([C + x, C + y, 4.38], [C + x, C + y, 4.62], 0.022, 0.022, "oak", 5); }),
    ...ring([[0.27, 4.59], [0.27, 4.62], [0.13, 4.7], [0.02, 4.83]], (i, k) => (i + k) % 2 ? "tileM" : "tileMB"),
    rock("gold", C, C, 4.86, 0.065, 0.065, 0.07, rng, 0, 1), rod([C, C, 4.85], [C, C, 5.0], 0.012, 0.012, "gold", 5),
  );
  return out;
}

const tower = (draw: (rng: Rng) => Primitive[]): Model => ({ w: 2, d: 2, parts: { Lone: draw } });
export const HOMES_HEADS: Record<string, Model> = { turret4: tower(turret4), turret3: tower(turret3) };

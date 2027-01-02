/**
 * Works, age 6: the dynamo and the battery as the end of a wing of the factory halls (`hall6`), three tiles wide. The hall
 * stands astride its giant dynamo; the giant battery is the corner tower of the other. The front looks to N, the last row
 * joins the hall behind it. Pure.
 */
import { hall6 } from "./halls6New.ts";
import { gear } from "./crafts6Halls.ts";
import { beam, box, cable, coil, cyl, drawn, insulator, type Model, portal, type Primitive, Q, ribbon, rod, round, slab, TAU, turned, type Vec3 } from "../../quarters/electricTools.ts";
import { hallRows, head } from "../../drawing/headTools.ts";

/** A round-cornered layer of the upper floor, its two front corners round. */
const floor = (role: string, half: number, y0: number, y1: number, z0: number, z1: number): Primitive => slab(role, round([-half, half, y0, y1], [0.3, 0, 0, 0.3]), z0, z1);
/** A side of a wing (1 E, 3 W) from y0 to y1, from z0 to z1: copper ribs, tall windows with bars and lit panes, a sill. */
function windows(side: 1 | 3, y0: number, y1: number, z0: number, z1: number, n: number): Primitive[] {
  const [a, b] = side === 1 ? [y0, y1] : [-y1, -y0], w = (b - a) / n, out: Primitive[] = [];
  for (let i = 0; i <= n; i++) out.push(box("cop6", 0.08, 0.07, z1 - z0, a + i * w, -1.23, z0));
  for (let i = 0; i < n; i++) {
    const x = a + (i + 0.5) * w;
    out.push(box("glass6B", w - 0.1, 0.03, z1 - z0 - 0.26, x, -1.23, z0 + 0.14), box("shell6C", w - 0.06, 0.06, 0.05, x, -1.25, z0 + 0.12), ...ribbon(a + i * w + 0.08, a + (i + 1) * w - 0.08, -1.25, z0 + 0.2, z1 - z0 - 0.44, 0.17, 0.4, side * 7 + i));
  }
  return turned(out, side * Q);
}

// ---------- the dynamo: the hall goes on over it, its ground floor open on pillars ----------
const Z = 1.05;
/** A drum along y about the dynamo's axis. */
const drum = (role: string, y0: number, y1: number, r: number, n = 20): Primitive => rod([0, y0, Z], [0, y1, Z], r, r, role, n);
/** The point of the axis' circle of radius r at angle a, on the plane y. */
const at = (a: number, r: number, y: number): Vec3 => [Math.cos(a) * r, y, Z + Math.sin(a) * r];

function machine(): Primitive[] {
  const out: Primitive[] = [];
  // the blue base plate, its line of light, the cradles under the two shields
  out.push(box("azu6B", 1.9, 3.5, 0.07, 0, -0.45, 0.05), box("glow6", 1.93, 3.4, 0.02, 0, -0.45, 0.07));
  for (const y of [-1.92, 0.98]) out.push(box("azu6", 1.45, 0.3, 0.4, 0, y, 0.11), box("shell6C", 1.5, 0.33, 0.04, 0, y, 0.3));
  // the windings: dark core, bars of copper, the cyan band in the middle
  out.push(drum("cop6D", -1.65, 0.65, 0.72), drum("glow6", -0.58, -0.4, 0.83), drum("tea6", -0.66, -0.58, 0.85), drum("tea6", -0.4, -0.32, 0.85));
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU;
    for (const [y0, y1] of [[-1.62, -0.66], [-0.32, 0.62]]) out.push(beam(i % 2 ? "cop6" : "cop6C", at(a, 0.74, y0), at(a, 0.74, y1), 0.14));
  }
  // the ochre rings and their rivets
  for (const [y0, y1] of [[-1.8, -1.6], [0.6, 0.82]]) {
    out.push(drum("och6", y0, y1, 0.88), drum("och6B", y0 + 0.05, y1 - 0.05, 0.915));
    for (let i = 0; i < 12; i++) out.push(rod(at((i / 12) * TAU, 0.91, (y0 + y1) / 2), at((i / 12) * TAU, 0.93, (y0 + y1) / 2), 0.035, 0.035, "chr6", 6));
  }
  // the two blue end shields
  out.push(drum("azu6", -2.1, -1.8, 0.91), drum("azu6B", -1.95, -1.87, 0.925), drum("azu6", 0.82, 1.2, 0.91), drum("azu6B", 0.98, 1.06, 0.925), drum("chr6", 1.2, 1.24, 0.4));
  // the round end to the front: a ring of chrome, the dark eye, spokes, the brass hub, bolts
  out.push(drum("chr6", -2.13, -2.1, 0.66), drum("nav6", -2.145, -2.12, 0.58), drum("glow6", -2.155, -2.13, 0.5), drum("azu6B", -2.17, -2.14, 0.45));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; out.push(beam("chr6", at(a, 0.16, -2.2), at(a, 0.6, -2.18), 0.07), rod(at(a, 0.56, -2.19), at(a, 0.56, -2.25), 0.04, 0.03, "och6", 8)); }
  out.push(drum("och6B", -2.24, -2.15, 0.23, 14), drum("och6", -2.3, -2.22, 0.16, 12), drum("chr6", -2.36, -2.29, 0.07, 10));
  for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * TAU; out.push(rod(at(a, 0.77, -2.09), at(a, 0.77, -2.14), 0.038, 0.038, i % 2 ? "cop6" : "chr6", 6)); }
  return out;
}

function dynamo(): Primitive[] {
  const out: Primitive[] = [...hallRows(hall6, [2], 1.5)];
  // the floor of ivory, open under the upper storeys, the dark back wall
  out.push(box("slab6D", 2.5, 3.96, 0.03, 0, -0.48, 0), box("shell6C", 2.4, 1.84, 0.055, 0, -1.54, 0), box("slab6", 2.4, 2.1, 0.05, 0, 0.45, 0));
  out.push(box("nav6", 2.3, 0.05, 2.115, 0, 1.46, 0), box("cop6", 2.3, 0.04, 0.08, 0, 1.42, 1.85), ...[-0.7, 0, 0.7].map((x) => box("glow6", 0.3, 0.03, 0.09, x, 1.43, 1.55)));
  // the round pillars with their copper rings
  for (const x of [-1.1, 1.1]) for (const y of [-0.45, 0.45, 1.35]) {
    out.push(cyl("shell6C", 0.15, 0.14, x, y, 0, 12), cyl("shell6", 0.11, 2.0, x, y, 0.1, 12), cyl("shell6C", 0.15, 0.12, x, y, 2.0, 12));
    for (const z of [0.3, 1.0, 1.78]) out.push(cyl("cop6", 0.13, 0.07, x, y, z, 12));
  }
  // the lintels and the glowing ceiling
  for (const x of [-1.1, 1.1]) out.push(box("shell6C", 0.18, 2.0, 0.12, x, 0.45, 2.02), box("glow6", 0.07, 1.9, 0.04, x - Math.sign(x) * 0.2, 0.45, 2.07));
  out.push(box("glow6", 1.7, 0.07, 0.04, 0, -0.45, 2.07), box("glow6", 1.7, 0.07, 0.04, 0, 0.7, 2.07));
  // the upper storeys: the hall's skin, its roof
  out.push(floor("shell6", 1.2, -0.6, 1.5, 2.1, 3.3), floor("shell6C", 1.222, -0.622, 1.5, 2.1, 2.18), floor("shell6C", 1.2, -0.6, 1.5, 3.3, 3.38), floor("slab6B", 1.08, -0.48, 1.5, 3.38, 3.4));
  for (const s of [1, 3] as const) out.push(...windows(s, -0.28, 1.46, 2.1, 3.3, 3));
  for (const x of [-1.235, 1.235]) out.push(box("tea6", 0.05, 1.76, 0.08, x, 0.61, 3.2));
  // its own front: round corners, windows, azure enamel, the great gear of copper
  out.push(box("tea6", 1.8, 0.05, 0.08, 0, -0.61, 3.2), box("azu6", 1.8, 0.05, 0.22, 0, -0.61, 2.22), box("cop6", 1.8, 0.06, 0.04, 0, -0.615, 2.46));
  for (const x of [-0.66, 0.66]) out.push(box("glass6B", 0.44, 0.04, 0.62, x, -0.605, 2.52), box("shell6C", 0.5, 0.08, 0.05, x, -0.61, 2.5), ...ribbon(x - 0.2, x + 0.2, -0.63, 2.56, 0.54, 0.14, 0.5, x > 0 ? 2 : 5));
  for (const x of [-0.92, -0.4, 0.4, 0.92]) out.push(box("cop6", 0.07, 0.1, 1.02, x, -0.6, 2.18));
  out.push(...gear(0, 2.86, 0.29, -0.6));
  // the pipes of the roof, on their saddles, their mouths over the front
  for (const x of [-0.55, 0.55]) {
    out.push(rod([x, -0.4, 3.75], [x, 1.5, 3.75], 0.2, 0.2, "cop6", 10), rod([x, -0.46, 3.75], [x, -0.38, 3.75], 0.24, 0.24, "shell6C", 10), rod([x, -0.49, 3.75], [x, -0.45, 3.75], 0.13, 0.13, "nav6", 10));
    for (const y of [-0.3, 0.5, 1.2]) out.push(box("shell6C", 0.2, 0.1, 0.2, x, y, 3.39));
  }
  // the tall coil of copper over the front, ochre rings, a cap of chrome
  const cy = -0.12;
  out.push(cyl("shell6C", 0.36, 0.08, 0, cy, 3.4, 16), ...coil(0, cy, 3.46, 0.25, 1.45));
  for (const z of [3.8, 4.3, 4.78]) out.push(cyl("och6", 0.33, 0.07, 0, cy, z, 16));
  out.push(cyl("chr6", 0.27, 0.1, 0, cy, 4.9, 16), cyl("chr6B", 0.18, 0.09, 0, cy, 5.0, 14, 0.09), cyl("glow6", 0.07, 0.09, 0, cy, 5.09, 8));
  // the two white insulators and the cables drooping to the dynamo
  for (const x of [-0.93, 0.93]) out.push(...insulator(x, -0.38, 3.4, 1.4), ...cable([x, -0.38, 3.9], [x * 0.45, -1.7, 1.84], 0.12, "nav6", 0.028, 10));
  out.push(...machine());
  // low in the front corners: two insulators, one bobbin of copper
  for (const x of [-1.24, 1.24]) out.push(...insulator(x, -2.3, 0.05, 1.2), ...cable([x, -2.3, 0.49], [x * 0.55, -2.05, 0.55], 0.1, "cop6D", 0.022, 6));
  out.push(...coil(1.21, -1.3, 0.05, 0.16, 0.34));
  return out;
}

// ---------- the battery: the giant cell is the north-west corner tower of the wing ----------
const BX = -0.55, BY = -0.6, R = 0.78;
/** One bolt of lightning in three convex parts (across, up), about 1.3 high. */
const BOLT: [number, number][][] = [[[0.13, 0.65], [0.39, 0.65], [-0.11, 0], [-0.39, 0]], [[-0.25, 0.05], [0.25, 0.05], [0.25, -0.08], [-0.25, -0.08]], [[0.25, -0.05], [0, -0.05], [-0.13, -0.65]]];
/** The bolt in relief on the front (N) or the W face: amber, on an outline of ivory. */
const bolt = (face: "N" | "W", z: number): Primitive[] => BOLT.flatMap((poly) => ([["shell6C", 1.15, 0.045], ["amb6", 1, 0.07]] as const).map(([role, k, out]) => {
  const pts = poly.map(([u, v]): [number, number] => [face === "N" ? BX + u * k : BY - u * k, z + v * k - (k > 1 ? 0.03 : 0)]);
  return face === "N" ? drawn(role, pts, "y", BY - R - out, BY - R + 0.13 + out) : drawn(role, pts, "x", BX - R - out, BX - R + 0.13 + out);
}));

function cell(): Primitive[] {
  const ring = (role: string, z: number, h: number, g = 0): Primitive => cyl(role, R + g, h, BX, BY, z, 24);
  const out: Primitive[] = [ring("nav6", 0, 0.16, 0.06), ring("glow6", 0.16, 0.04, 0.02), ring("gre6", 0.2, 2.67), ring("shell6C", 2.87, 0.12, 0.012), ring("cop6", 2.99, 1.26), ring("shell6C", 4.25, 0.08, 0.02)];
  out.push(ring("gre6B", 0.42, 0.07, 0.015), ring("gre6B", 2.66, 0.07, 0.015), ring("cop6B", 3.2, 0.07, 0.015), ring("cop6B", 4.02, 0.07, 0.015));
  // rivets round the top, windows of charge in the copper
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, c = Math.cos(a), s = Math.sin(a); out.push(box("chr6", 0.05, 0.05, 0.05, BX + c * (R + 0.01), BY + s * (R + 0.01), 4.1, a), box("glow6", 0.05, 0.09, 0.3, BX + c * (R - 0.01), BY + s * (R - 0.01), 3.45, a)); }
  // the cap of chrome and its terminal
  out.push(cyl("chr6B", 0.48, 0.06, BX, BY, 4.33, 20), cyl("chr6", 0.34, 0.08, BX, BY, 4.39, 16), cyl("chr6B", 0.15, 0.2, BX, BY, 4.47, 12), cyl("chr6", 0.19, 0.06, BX, BY, 4.65, 12));
  for (let i = 0; i < 6; i++) out.push(cyl("cop6C", 0.045, 0.06, BX + Math.cos((i / 6) * TAU) * 0.58, BY + Math.sin((i / 6) * TAU) * 0.58, 4.33, 8));
  return [...out, ...bolt("N", 1.6), ...bolt("W", 1.6)];
}

function battery(): Primitive[] {
  const out: Primitive[] = [...hallRows(hall6, [2], 0.5)];
  // the hall's own body going on, its front part to the east, its back part behind the tower: the same bands
  for (const [x0, x1, y0] of [[-0.05, 1.2, -1.2], [-1.2, -0.05, -0.45]]) {
    const part = (role: string, z0: number, z1: number, g = 0): Primitive => box(role, x1 - x0 + 2 * g, 0.5 - y0 + g, z1 - z0, (x0 + x1) / 2, (y0 - g + 0.5) / 2, z0);
    out.push(part("slab6D", 0, 0.1, 0.03), part("shell6", 0.1, 1.58), part("glass6B", 0.45, 1.15, 0.006), part("shell6C", 1.52, 1.6, 0.03), part("shell6", 1.6, 3.3), part("glass6", 1.9, 3.0, 0.012), part("shell6C", 3.3, 3.38), part("slab6B", 3.38, 3.4));
  }
  // the sides: two floors below, one tall above, the enamel bands
  for (const [s, y0, y1, n] of [[1, -1.14, 0.46, 3], [3, -0.12, 0.46, 1]] as const) {
    out.push(...windows(s, y0, y1, 0.1, 0.85, n), ...windows(s, y0, y1, 0.85, 1.6, n), ...windows(s, y0, y1, 1.6, 3.3, n));
    for (const [role, z] of [["tea6", 0.75], ["azu6", 1.5], ["tea6", 3.2]] as const) out.push(box(role, 0.05, y1 - y0, 0.08, s === 1 ? 1.245 : -1.245, (y0 + y1) / 2, z));
  }
  // the front: the door, the windows above it, the bands cut round the door
  out.push(...portal(0.65, -1.2, 0.6, 0.9, "cop6"));
  for (const x of [0.22, 0.68, 1.13]) out.push(box("cop6", 0.08, 0.07, x === 0.68 ? 2.22 : 3.2, x, -1.23, x === 0.68 ? 1.08 : 0.1));
  for (const x of [0.45, 0.905]) out.push(box("glass6B", 0.36, 0.03, 1.3, x, -1.23, 1.74), box("shell6C", 0.42, 0.07, 0.05, x, -1.25, 1.7), ...ribbon(x - 0.16, x + 0.16, -1.25, 1.82, 1.1, 0.16, 0.45, x > 0.6 ? 3 : 4), box("shell6C", 0.38, 0.06, 0.04, x, -1.255, 2.4), ...ribbon(x - 0.16, x + 0.16, -1.245, 1.16, 0.26, 0.16, 0.6, 2));
  out.push(box("azu6", 1.12, 0.05, 0.08, 0.66, -1.253, 1.5), box("tea6", 1.12, 0.05, 0.08, 0.66, -1.253, 3.2));
  out.push(...cell());
  // the pipes of the hall end here, in their mouths
  for (const x of [-0.55, 0.55]) out.push(box("shell6C", 0.46, 0.13, 0.55, x, 0.43, 3.4), box("cop6", 0.5, 0.15, 0.05, x, 0.43, 3.95), rod([x, 0.37, 3.75], [x, 0.34, 3.75], 0.13, 0.13, "nav6", 10));
  // two rows of small cells on the roof, joined in copper, up to the cap of the great one
  const xs = [0.45, 0.76, 1.07], ys = [-0.72, -0.12], top = 3.99;
  for (const y of ys) {
    out.push(box("slab6D", 0.96, 0.36, 0.035, 0.76, y, 3.4));
    for (const x of xs) out.push(cyl("nav6", 0.14, 0.05, x, y, 3.42, 12), cyl("gre6", 0.125, 0.3, x, y, 3.47, 12), cyl("shell6C", 0.135, 0.035, x, y, 3.77, 12), cyl("cop6", 0.125, 0.15, x, y, 3.8, 12), cyl("chr6", 0.05, 0.05, x, y, 3.95, 8));
    for (let i = 1; i < xs.length; i++) out.push(...cable([xs[i - 1], y, top], [xs[i], y, top], -0.08, "cop6D", 0.028, 4));
  }
  out.push(...cable([xs[2], ys[0], top], [xs[2], ys[1], top], -0.1, "cop6D", 0.028, 5));
  for (const y of ys) out.push(...cable([xs[0], y, top], [BX + 0.15, BY, 4.6], -0.1, "cop6", 0.035, 8));
  return out;
}

export const CRAFTS6_POWER_HEADS: Record<string, Model> = { dynamo6: head(5, dynamo), battery6: head(3, battery) };

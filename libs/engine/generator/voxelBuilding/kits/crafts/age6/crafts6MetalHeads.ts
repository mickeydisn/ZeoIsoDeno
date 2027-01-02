/**
 * Works, age 6: the metal trades that end a wing of the halls (`Body.head`), three tiles wide and four long. The front
 * looks to N; the last tiles are rows of the hall itself, so that the seam fits. Tin: the hall goes on lower, two giant
 * cans for a roof. Wire: a giant drum of copper held before the gable, its wires up to a mast on the roof. Pure.
 */
import { head, hallRows } from "../../drawing/headTools.ts";
import { hall6 } from "./halls6New.ts";
import { beam, box, cyl, insulator, type Model, moved, portal, type Primitive, Q, ribbon, rock, rod, turned, type Vec3 } from "../../quarters/electricTools.ts";
import { even } from "../../drawing/shapes.ts";

/** The dressing of the hall on a wall drawn along N at `y`, from x0 to x1, up to `top`: copper ribs, lit glass, bands of
 * enamel at the heights of the hall. `free` tells which pane at x and height z is kept. */
function face(x0: number, x1: number, y: number, top: number, seed: number, free: (x: number, z: number) => boolean = () => true): Primitive[] {
  const out: Primitive[] = [], n = Math.max(1, Math.round((x1 - x0 - 0.3) / 0.6)), xs = Array.from({ length: n + 1 }, (_, i) => x0 + 0.15 + ((x1 - x0 - 0.3) * i) / n);
  const floors = [[0.1, 0.85], [0.85, 1.6], ...(top > 3 ? [[1.6, 3.3]] : [[1.6, 2.52]])];
  for (const x of xs) {
    const z0 = free(x, 0.3) ? 0.1 : 1.1, z1 = free(x, 2) ? top - 0.04 : 1.6;
    out.push(box("cop6", 0.08, 0.07, z1 - z0, x, y, z0));
  }
  floors.forEach(([z0, z1], j) => {
    for (let i = 0; i < n; i++) {
      const a = xs[i] + 0.05, b = xs[i + 1] - 0.05, c = (a + b) / 2;
      if (b - a > 0.1 && free(c, z0)) out.push(box("glass6B", b - a, 0.03, z1 - z0 - 0.26, c, y, z0 + 0.14), box("shell6C", b - a + 0.04, 0.06, 0.05, c, y - 0.02, z0 + 0.12), ...ribbon(a + 0.03, b - 0.03, y - 0.02, z0 + 0.2, z1 - z0 - 0.44, 0.17, 0.4, seed + i + j * 3));
    }
    const zb = z1 - 0.1;
    const segs: [number, number][] = free(0, zb - 0.02) || x0 > -0.45 || x1 < 0.45 ? [[x0 + 0.02, x1 - 0.02]] : [[x0 + 0.02, -0.45], [0.45, x1 - 0.02]];
    for (const [a, b] of segs) out.push(box(j % 2 ? "azu6" : "tea6", b - a, 0.05, 0.08, (a + b) / 2, y - 0.01, zb));
  });
  return out;
}

// ---------- can6: the hall goes on lower, two giant tin cans lie along its roof ----------
const CR = 0.58, CZ = 3.2, FRONT = -1.75, BACK = 0.95;
/** A disc of a can's end, across y, from y0 forward to y1. */
const disc = (role: string, x: number, y0: number, y1: number, r: number, z = CZ): Primitive => rod([x, y0, z], [x, y1, z], r, r, role, 22);
/** A small can of red and white, standing. */
const can = (x: number, y: number, z: number, r = 0.075, h = 0.19): Primitive[] => [cyl("chr6", r, h, x, y, z, 10), cyl("red6", r + 0.006, h * 0.45, x, y, z + h * 0.18, 10), cyl("shell6C", r + 0.009, h * 0.1, x, y, z + h * 0.35, 10), cyl("chr6B", r + 0.008, 0.016, x, y, z + h - 0.01, 10)];
/** One giant can on its two copper cradles: ribbed tin, a coral label, rings on its ends; `open`: red inside, the lid up. */
function giant(x: number, open: boolean, rng: () => number): Primitive[] {
  const out: Primitive[] = [disc("chr6", x, BACK, FRONT, CR)];
  // the ribs of the tin, the two rims, the coral label and its edges
  for (const y of [-1.52, -1.34, -1.16, 0.34, 0.52, 0.7]) out.push(disc("chr6B", x, y + 0.04, y, CR + 0.012));
  for (const [y0, y1] of [[BACK + 0.014, BACK - 0.07], [FRONT + 0.07, FRONT - 0.014]]) out.push(disc("chr6B", x, y0, y1, CR + 0.022));
  out.push(disc("cor6", x, 0.2, -1.0, CR + 0.016), disc("shell6C", x, -0.9, -0.96, CR + 0.026), disc("shell6C", x, 0.16, 0.1, CR + 0.026), disc("cor6B", x, -0.34, -0.46, CR + 0.024));
  if (open) {
    out.push(disc("red6B", x, FRONT + 0.02, FRONT - 0.028, CR - 0.07));
    // what is in it, heaped to the front
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.4 * Math.sqrt((i + 0.5) / 16); out.push(rock(i % 3 ? "red6" : "cor6", x + Math.cos(a) * r, FRONT - 0.03, CZ - 0.04 + Math.sin(a) * r * 0.9, 0.1, 0.07, 0.1, rng, 0.2, 0)); }
    // the lid on its hinge at the top rim, leaning back at 50 degrees
    const u: Vec3 = [0, Math.cos(50 * Math.PI / 180), Math.sin(50 * Math.PI / 180)], n: Vec3 = [0, -u[2], u[1]], hinge: Vec3 = [x, FRONT + 0.02, CZ + CR];
    const at = (s: number, d: number): Vec3 => [x, hinge[1] + u[1] * s + n[1] * d, hinge[2] + u[2] * s + n[2] * d];
    const lid = (role: string, r: number, d0: number, d1: number) => rod(at(0.55, d0), at(0.55, d1), r, r, role, 22);
    out.push(lid("chr6B", 0.55, -0.02, 0.025), lid("chr6", 0.48, 0.025, 0.037), lid("shell6C", 0.36, 0.037, 0.049), lid("chr6", 0.3, 0.049, 0.061), lid("cor6", 0.11, 0.061, 0.073), rod([x - 0.14, hinge[1], hinge[2]], [x + 0.14, hinge[1], hinge[2]], 0.035, 0.035, "nav6", 8));
  } else {
    [["chr6B", CR - 0.04], ["chr6", CR - 0.12], ["shell6C", 0.34], ["chr6", 0.27], ["cor6", 0.12]].forEach(([role, r], i) => out.push(disc(role as string, x, FRONT, FRONT - 0.014 * (i + 2), r as number)));
    out.push(box("chr6B", 0.06, 0.02, 0.14, x, FRONT - 0.08, CZ + 0.1));
  }
  // the far end: its rings, seen from behind the head
  [["chr6B", CR - 0.06], ["chr6", CR - 0.18], ["cor6", 0.14]].forEach(([role, r], i) => out.push(disc(role as string, x, BACK, BACK + 0.014 * (i + 2), r as number)));
  // the cradles: a sill and two cheeks that hold the belly
  for (const y of [-1.08, 0.46]) {
    out.push(box("cop6B", 0.92, 0.16, 0.08, x, y, 2.6));
    for (const s of [-1, 1]) out.push(box("cop6", 0.12, 0.14, 0.24, x + s * 0.4, y, 2.64), box("cop6C", 0.14, 0.17, 0.035, x + s * 0.41, y, 2.875));
  }
  return out;
}
function canHead(rng: () => number): Primitive[] {
  const out: Primitive[] = [], L = 2.7, C = -0.35;
  // the body of the hall goes on at its bands, up to a cornice of coral and ivory
  const slab = (role: string, z0: number, z1: number, g = 0) => box(role, 2.4 + 2 * g, L + 2 * g, z1 - z0, 0, C, z0);
  out.push(slab("slab6D", 0, 0.1, 0.03), slab("shell6", 0.1, 1.52), slab("shell6C", 1.52, 1.6, 0.03), slab("shell6", 1.6, 2.44), slab("cor6", 2.44, 2.52, 0.06), slab("shell6C", 2.52, 2.6, 0.1), box("slab6B", 2.34, L - 0.06, 0.012, 0, C, 2.6));
  // front: the door in the middle, the board of the three cans over it
  out.push(...face(-1.2, 1.2, -1.73, 2.48, 1, (x, z) => !(Math.abs(x) < 0.45 && z < 1) && !(Math.abs(x) < 0.75 && z > 1.4)), ...portal(0, -1.7, 0.62, 0.9, "cop6"));
  out.push(box("cor6", 1.3, 0.08, 0.74, 0, -1.76, 1.64), box("shell6C", 1.38, 0.1, 0.05, 0, -1.76, 2.38), box("shell6C", 1.38, 0.1, 0.05, 0, -1.76, 1.59), box("shell6C", 1.2, 0.17, 0.05, 0, -1.84, 1.68));
  for (const x of [-0.38, 0, 0.38]) out.push(...can(x, -1.85, 1.73, 0.095, 0.44));
  // east side; west side with its dark roller shutter under an ochre awning
  out.push(...turned(face(-1.7, 1.0, -1.23, 2.48, 3), Q), ...turned(face(-1.0, 1.7, -1.23, 2.48, 5, (x, z) => !(x > 0.35 && x < 1.45 && z < 1)), 3 * Q));
  out.push(box("nav6", 0.07, 0.86, 1.02, -1.235, -0.9, 0.02));
  for (let i = 0; i < 8; i++) out.push(box("nav6B", 0.02, 0.8, 0.035, -1.278, -0.9, 0.1 + i * 0.11));
  out.push(box("chr6", 0.03, 0.2, 0.04, -1.295, -0.9, 0.12), ...[-1.36, -0.44].map((y) => box("cop6", 0.09, 0.07, 1.08, -1.25, y, 0)));
  for (let i = 0; i < 7; i++) out.push(beam(i % 2 ? "och6B" : "och6", [-1.22, -1.32 + i * 0.14, 1.24], [-1.4, -1.32 + i * 0.14, 1.08], 0.13));
  // the chute out of the wall and the belt of cans along the front, east half
  out.push(box("nav6", 0.3, 0.06, 0.3, 0.72, -1.74, 0.72), beam("chr6", [0.72, -1.74, 0.8], [0.72, -1.87, 0.37], 0.17), ...[-0.1, 0.1].map((d) => beam("chr6B", [0.72 + d, -1.74, 0.9], [0.72 + d, -1.9, 0.43], 0.035)));
  out.push(box("nav6", 0.86, 0.18, 0.07, 0.98, -1.86, 0.22), box("chr6B", 0.88, 0.025, 0.045, 0.98, -1.945, 0.25), ...[0.62, 1.36].map((x) => box("cop6B", 0.07, 0.14, 0.22, x, -1.86, 0)));
  for (const x of [0.58, 0.98, 1.38]) out.push(rod([x, -1.95, 0.25], [x, -1.77, 0.25], 0.045, 0.045, "chr6", 8));
  for (const [x, z] of [[0.72, 0.36], [0.92, 0.29], [1.11, 0.29], [1.3, 0.29]]) out.push(...can(x, -1.86, z));
  // the roof of cans
  out.push(...giant(-0.6, true, rng), ...giant(0.6, false, rng));
  // the hall itself, and behind the cans its slim striped chimney
  out.push(...hallRows(hall6, [2], 1));
  out.push(cyl("cop6", 0.15, 0.1, 0.85, 1.84, 3.38, 12));
  for (let i = 0; i < 6; i++) out.push(cyl(i % 2 ? "shell6C" : "cor6", 0.11, 0.235, 0.85, 1.84, 3.4 + i * 0.235, 12));
  out.push(cyl("chr6", 0.135, 0.06, 0.85, 1.84, 4.8, 12), cyl("nav6", 0.085, 0.02, 0.85, 1.84, 4.86, 10));
  return out;
}

// ---------- wire6: the giant drum of copper before the gable, its wires up to the mast ----------
const DZ = 2.35, DR = 1.12;
/** A slice of the drum, round its axle along y. */
const turn = (role: string, y0: number, y1: number, r: number, n = 28): Primitive => rod([0, y0, DZ], [0, y1, DZ], r, r, role, n);
function drum(): Primitive[] {
  const out: Primitive[] = [turn("chr6", -1.3, -1.37, DR), turn("chr6B", -1.29, -1.3, 0.75), turn("cop6D", -1.37, -1.6, 0.94)];
  // the wire wound on it, turn after turn, seen on its side and on its face
  for (let i = 0; i < 5; i++) out.push(turn(i % 2 ? "cop6" : "cop6C", -1.39 - i * 0.042, -1.425 - i * 0.042, 0.985));
  [["cop6", 0.92], ["cop6C", 0.78], ["cop6B", 0.65], ["cop6C", 0.52], ["cop6", 0.39], ["cop6B", 0.27]].forEach(([role, r], i) => out.push(turn(role as string, -1.45 + i * 0.012, -1.61 - i * 0.014, r as number)));
  // the front rim of chrome, its bolts, eight spokes of ivory, the ochre hub
  const p = (a: number, r: number, y: number): Vec3 => [Math.cos(a) * r, y, DZ + Math.sin(a) * r];
  for (let i = 0; i < 28; i++) { const a = (i / 28) * 2 * Math.PI, b = ((i + 1) / 28) * 2 * Math.PI; out.push(beam("chr6", p(a, 1.05, -1.7), p(b, 1.05, -1.7), 0.12)); if (i % 2) out.push(rock("chr6B", Math.cos(a) * 1.05, -1.775, DZ + Math.sin(a) * 1.05, 0.03, 0.02, 0.03, even, 0, 0)); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI + Math.PI / 8; out.push(beam("shell6C", p(a, 0.18, -1.72), p(a, 1.03, -1.72), 0.085)); }
  out.push(turn("chr6B", -1.63, -1.77, 0.27, 16), turn("och6", -1.7, -1.83, 0.21, 16), turn("och6B", -1.82, -1.86, 0.11, 12), turn("chr6", -1.85, -1.89, 0.05, 8));
  // the blue fork: two legs from the ground beside the rims, their bearings, the axle behind the drum
  for (const s of [-1, 1]) {
    out.push(box("nav6", 0.3, 0.3, 0.09, s * 1.05, -1.52, 0), beam("azu6", [s * 1.05, -1.52, 0.06], [s * 1.26, -1.45, DZ], 0.17), beam("azu6B", [s * 1.08, -1.25, 0.06], [s * 1.24, -1.43, 1.6], 0.09));
    out.push(box("azu6B", 0.2, 0.3, 0.3, s * 1.27, -1.39, DZ - 0.15), rod([s * 1.36, -1.42, DZ], [s * 1.4, -1.42, DZ], 0.09, 0.09, "chr6", 10), box("azu6", 1.2, 0.11, 0.18, s * 0.72, -1.22, DZ - 0.09), box("cop6", 0.22, 0.32, 0.05, s * 1.27, -1.39, DZ + 0.15));
  }
  out.push(rod([0, -1.18, DZ], [0, -1.31, DZ], 0.24, 0.24, "nav6", 14));
  return out;
}
/** A mast of lattice on the roof at (x, y), from z0, `h` high and `w` half wide at its foot. */
function mast(x: number, y: number, z0: number, h: number, w: number): Primitive[] {
  const out: Primitive[] = [], at = (z: number) => w * (1 - (0.4 * (z - z0)) / h), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [a, b] of C) out.push(rod([x + a * w, y + b * w, z0], [x + a * w * 0.6, y + b * w * 0.6, z0 + h], 0.035, 0.028, "chr6", 6), box("cop6", 0.12, 0.12, 0.06, x + a * w, y + b * w, z0));
  const n = 4, dz = (h - 0.1) / n;
  for (let i = 0; i < n; i++) {
    const za = z0 + i * dz, zb = za + dz, k = at(za), q = at(zb);
    C.forEach(([a, b], j) => { const [c, d] = C[(j + 1) % 4]; out.push(beam("chr6B", [x + a * q, y + b * q, zb], [x + c * q, y + d * q, zb], 0.028), beam("chr6B", [x + a * k, y + b * k, za], [x + c * q, y + d * q, zb], 0.02)); });
  }
  return out;
}
/** A small bobbin of copper on its flanges. */
const bobbin = (x: number, y: number, z: number, r: number, h: number): Primitive[] => [cyl("shell6C", r, 0.045, x, y, z, 14), cyl("cop6", r * 0.7, h, x, y, z + 0.045, 14), ...[0.25, 0.55, 0.8].map((t) => cyl("cop6C", r * 0.73, 0.035, x, y, z + 0.045 + h * t, 14)), cyl("shell6C", r, 0.045, x, y, z + 0.045 + h, 14), cyl("nav6", r * 0.2, 0.03, x, y, z + 0.09 + h, 8)];
/** A copper wire from a to b, a little slack. */
const wire = (a: Vec3, b: Vec3, sag: number): Primitive[] => Array.from({ length: 6 }, (_, i) => { const at = (t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t)]; return rod(at(i / 6), at((i + 1) / 6), 0.022, 0.022, "cop6C", 5); });
function wireHead(): Primitive[] {
  const out: Primitive[] = [box("slab6D", 2.84, 1.96, 0.012, 0, -0.98, 0), box("shell6C", 2.76, 1.92, 0.012, 0, -0.98, 0.012)];
  // the gable end of the hall behind the drum: the lit door under it, the bands
  out.push(...face(-0.75, 0.75, -0.03, 3.34, 2, (x, z) => !(Math.abs(x) < 0.45 && z < 1)), ...portal(0, -0.01, 0.62, 0.9, "cop6"));
  // the two side walls, dressed as the hall on their three open faces, ivory caps edged with copper
  for (const s of [-1, 1]) {
    const x = s * 0.975, part = (role: string, z0: number, z1: number, g = 0) => box(role, 0.45 + 2 * g, 1.25 + g, z1 - z0, x, -0.625 - g / 2, z0);
    out.push(part("slab6D", 0, 0.1, 0.03), part("shell6", 0.1, 1.52), part("shell6C", 1.52, 1.6, 0.03), part("shell6", 1.6, 3.3), part("shell6C", 3.3, 3.38, 0.04), box("cop6", 0.55, 1.31, 0.035, x, -0.645, 3.38), box("shell6C", 0.4, 1.18, 0.05, x, -0.625, 3.415));
    out.push(...moved(face(-0.225, 0.225, -1.28, 3.34, 4 + s), x, 0));
    out.push(...turned(s > 0 ? face(-1.25, 0, -1.23, 3.34, 6) : face(0, 1.25, -1.23, 3.34, 7), s > 0 ? Q : 3 * Q));
  }
  out.push(...drum());
  // the hall
  out.push(...hallRows(hall6, [2, 2], 0));
  // the mast on the roof, its crossarm with two blue floodlights and insulators
  const MX = 0.5, MY = 0.6, TOP = 5.3;
  out.push(...mast(MX, MY, 3.4, 1.9, 0.24), box("chr6B", 1.0, 0.1, 0.06, MX, MY, TOP - 0.3), box("chr6", 0.36, 0.36, 0.05, MX, MY, TOP - 0.02));
  for (const s of [-1, 1]) out.push(box("azu6", 0.22, 0.16, 0.18, MX + s * 0.18, MY - 0.14, TOP + 0.03), box("glass6C", 0.16, 0.025, 0.12, MX + s * 0.18, MY - 0.232, TOP + 0.06), ...insulator(MX + s * 0.45, MY, TOP - 0.24, 0.6));
  out.push(cyl("chr6", 0.025, 0.28, MX, MY, TOP + 0.03, 6), rock("glow6", MX, MY, TOP + 0.34, 0.05, 0.05, 0.05, even, 0, 1));
  // five wires from the top of the drum up to the crossarm, then down to the two bobbins
  const B: [number, number][] = [[-0.95, 0.94], [-0.95, 1.86]];
  [-0.4, -0.2, 0, 0.2, 0.4].forEach((d, i) => {
    const to: Vec3 = [MX + d, MY - 0.06, TOP - 0.26];
    out.push(...wire([d, -1.5, DZ + Math.sqrt(DR * DR - d * d) + 0.01], to, 0.06), box("cop6D", 0.06, 0.07, 0.05, d, -1.5, DZ + Math.sqrt(DR * DR - d * d) - 0.02));
    const [bx, by] = B[i < 3 ? 0 : 1];
    out.push(...wire(to, [bx + (i % 3 - 1) * 0.04, by, 3.73], 0.12));
  });
  for (const [x, y] of B) out.push(...bobbin(x, y, 3.4, 0.14, 0.22));
  // three small bobbins low at the east front corner
  out.push(...bobbin(1.3, -1.82, 0.02, 0.11, 0.2), ...bobbin(1.04, -1.85, 0.02, 0.1, 0.16), ...bobbin(0.8, -1.82, 0.02, 0.09, 0.13));
  return out;
}

export const CRAFTS6_METAL_HEADS: Record<string, Model> = { can6: head(4, (rng) => canHead(rng)), wire6: head(4, () => wireHead()) };

/**
 * Works, age 4: the trades that end a wing of the hall (`Head`), three tiles wide. The front looks to N; the last row is
 * the hall itself (kits/crafts/crafts4.ts), and its walls and its roof of copper and glass go on toward the front: the wheel
 * gable of the paper mill, the bookshelf gable of the binders, the steaming bay of the salt house. Pure.
 */
import { CRAFTS4 } from "./crafts4.ts";
import { beam, block, box, cone, door, embers, moved, onSide, type Primitive, quad, rock, rod, type Rng, SKYLIGHT, stack, steam, type Vec3, win } from "./crafts4Tools.ts";
import { roofY } from "../homes/homesTools.ts";
import { gableY, hallRows, head } from "../drawing/headTools.ts";
import type { Model } from "../research/researchTools.ts";

// the numbers of the hall: half its width, the top of its walls, the rise of its roof
const H = 1.08, TOP = 1.14, RISE = 0.7;
const roofZ = (x: number) => TOP + RISE * (1 - Math.abs(x) / H);

/** The hall's roof from y0 to y1, its iron glazing bars; `n`: a gable board at the front. */
function hallRoof(y0: number, y1: number, n = true): Primitive[] {
  const out = roofY({ half: H, z: TOP, rise: RISE, eave: 0.1, tiles: SKYLIGHT, line: "verdD", ridge: "verdD", board: "timberD", courses: 5, thick: 0.06 }, y0, y1, n, false);
  const k = Math.max(1, Math.round((y1 - y0) / 0.37)), low = 0.47;
  for (let i = 0; i < k; i++) for (const s of [-1, 1]) {
    const y = y0 + 0.12 + (i * (y1 - y0)) / k;
    out.push(beam("bar", [s * low, y, roofZ(low) + 0.03], [0, y, roofZ(0) + 0.03], 0.028));
  }
  return out;
}
/** The side walls of the hall from y0 to y1, up to `h`: foot, bands, piers, cornice. */
function sides(y0: number, y1: number, h = TOP, piers: number[] = []): Primitive[] {
  const l = y1 - y0, m = (y0 + y1) / 2, out: Primitive[] = [box("clinker", 2 * H, l, h, 0, m, 0)];
  for (const s of [-1, 1]) {
    out.push(box("basalt", 0.09, l, 0.15, s * H, m, 0));
    if (h === TOP) out.push(box("ochreS", 0.06, l, 0.045, s * H, m, TOP * 0.62), box("ochreS", 0.11, l, 0.07, s * H, m, TOP - 0.17));
    else out.push(box("ochreS", 0.11, l, 0.06, s * H, m, h - 0.04));
    for (const y of piers) out.push(box("clinkerB", 0.09, 0.12, h === TOP ? TOP - 0.22 : h - 0.19, s * (H + 0.012), y, 0.15));
  }
  return out;
}

// ---------- paper: the mill wheel gable ----------
/** The great wheel facing N, its axle along y: rims, arms, paddles. */
function frontWheel(x: number, y: number, z: number, r: number): Primitive[] {
  const n = 14, out: Primitive[] = [rod([x, y - 0.12, z], [x, -1.4, z], 0.075, 0.075, "iron4", 9), rod([x, y - 0.13, z], [x, y + 0.128, z], 0.17, 0.17, "timberD", 10), rod([x, y - 0.14, z], [x, y - 0.12, z], 0.09, 0.09, "copperN", 10)];
  const at = (i: number, k: number, d: number): Vec3 => [x + Math.cos((i * Math.PI * 2) / n) * k, y + d, z + Math.sin((i * Math.PI * 2) / n) * k];
  for (let i = 0; i < n; i++) {
    for (const d of [-0.085, 0.085]) out.push(beam("timberB", at(i, r, d), at(i + 1, r, d), 0.065), beam("timber", at(i, r * 0.76, d), at(i + 1, r * 0.76, d), 0.045), ...(i % 2 ? [] : [beam("timber", at(0, 0, d), at(i, r, d), 0.05)]), box("iron4", 0.03, 0.02, 0.03, at(i, r, 0)[0], y + d * 1.55, at(i, r, 0)[2] - 0.015));
    const a = at(i + 0.5, r * 0.78, 0), b = at(i + 0.5, r * 1.05, 0);
    out.push(beam("timberB", [a[0], y - 0.09, a[2]], [b[0], y - 0.09, b[2]], 0.04), beam("timberB", [a[0], y + 0.09, a[2]], [b[0], y + 0.09, b[2]], 0.04), beam("timberD", [b[0], y - 0.11, b[2]], [b[0], y + 0.11, b[2]], 0.055), beam("timber", at(i + 0.5, r * 0.92, -0.1), at(i + 0.5, r * 0.92, 0.1), 0.05));
  }
  return out;
}
/** A sheet of paper hung along y, on the plane x. */
const hungY = (x: number, y: number, z: number, w: number, h: number, role: string): Primitive[] => [box(role, 0.018, w, h, x, y, z - h), box("paperB", 0.024, w, 0.025, x, y, z - h - 0.005), box("timberD", 0.035, 0.04, 0.04, x, y, z - 0.02)];
function paper(rng: Rng): Primitive[] {
  const F = -1.45, E = 1, out: Primitive[] = [], l = E - F, m = (E + F) / 2;
  // brick below, the dark drying loft above
  out.push(...sides(F + 0.1, E, 0.63, [-0.35, 0.95]), box("bar", 1.7, l - 0.1, 0.51, 0, m + 0.05, 0.63), box("timber", 2 * H - 0.1, l - 0.1, 0.06, 0, m + 0.05, 1.05));
  const posts = Array.from({ length: 7 }, (_, i) => -1.3 + i * 0.375);
  for (const s of [-1, 1]) {
    out.push(box("timberD", 0.26, l - 0.1, 0.035, s * 0.97, m + 0.05, 0.645), beam("rope", [s * 1.0, -1.3, 1.02], [s * 1.0, E, 1.02], 0.014));
    for (const y of posts) out.push(box("timber", 0.07, 0.065, 0.41, s * (H - 0.01), Math.min(y, E - 0.035), 0.66));
    posts.slice(0, -1).forEach((y, i) => out.push(...hungY(s * 0.99, y + 0.187, 1.02, 0.27, 0.27 + (i % 3) * 0.035, i % 4 === 2 ? "paperB" : "paper"), ...hungY(s * 0.958, y + 0.25, 1.03, 0.2, 0.24, "paperB")));
  }
  // the door on the west, windows beside it
  out.push(...onSide(3, -H - 0.012, 0.3, door(0, 0.36, 0.56)), ...onSide(3, -H - 0.012, -0.55, win(0, 0.22, 0.3, 0.34, "lit4")), ...onSide(1, H + 0.012, 0.3, win(0, 0.22, 0.34, 0.34)), ...onSide(1, H + 0.012, -0.7, win(0, 0.22, 0.34, 0.34, "lit4")));
  // the brown gable: boards, beams, the wide loft door and its hoist
  out.push(gableY("timber", H, F, F + 0.1, TOP, TOP + RISE), box("basalt", 2 * H + 0.05, 0.06, 0.2, 0, F - 0.012, 0), box("ochreS", 2 * H, 0.05, 0.06, 0, F - 0.02, 0.6), box("timberD", 2 * H, 0.04, 0.07, 0, F - 0.014, 1.06));
  for (let i = -5; i <= 5; i++) { const x = i * 0.19; out.push(box("timberD", 0.02, 0.012, roofZ(x) - 0.28, x, F - 0.006, 0.2)); }
  for (const s of [-1, 1]) out.push(box("timberD", 0.1, 0.07, 1.0, s * (H - 0.05), F - 0.018, 0.15), box("timberB", 0.05, 0.05, 0.48, s * 0.36, F - 0.025, 1.12));
  out.push(box("bar", 0.66, 0.03, 0.46, 0, F - 0.02, 1.13), box("timberB", 0.82, 0.08, 0.05, 0, F - 0.04, 1.1), box("timberB", 0.74, 0.06, 0.05, 0, F - 0.03, 1.59), beam("rope", [-0.33, F - 0.06, 1.55], [0.33, F - 0.06, 1.55], 0.014));
  for (const [x, h] of [[-0.19, 0.34], [0.03, 0.3], [0.23, 0.36]]) out.push(box("paper", 0.17, 0.018, h, x, F - 0.065, 1.55 - h));
  out.push(box("timberD", 0.08, 0.24, 0.08, 0, F - 0.04, 1.68), rod([-0.05, F - 0.14, 1.68], [0.05, F - 0.14, 1.68], 0.045, 0.045, "iron4", 8), beam("rope", [0, F - 0.14, 1.66], [0, F - 0.11, 1.5], 0.014));
  // the stone channel, its water, the wheel in it
  out.push(box("basalt", 2.8, 0.45, 0.04, 0, -1.725, 0), box("water", 2.68, 0.35, 0.1, 0, -1.725, 0.035));
  for (const y of [-1.925, -1.525]) out.push(box("basaltB", 2.8, 0.07, 0.19, 0, y, 0), ...Array.from({ length: 9 }, (_, i) => box(i % 2 ? "basalt" : "basaltB", 0.29, 0.09, 0.05, -1.24 + i * 0.31, y, 0.19)));
  for (const s of [-1, 1]) out.push(box("basaltB", 0.09, 0.4, 0.23, s * 1.355, -1.725, 0));
  for (let i = 0; i < 12; i++) out.push(box("waterB", 0.14, 0.035, 0.008, -1.22 + i * 0.22, -1.83 + (i % 3) * 0.1, 0.136));
  out.push(...frontWheel(-0.25, -1.735, 0.95, 0.9));
  for (const x of [-0.95, -0.5, -0.1, 0.35]) out.push(rock("salt", x, -1.77 + rng() * 0.08, 0.16, 0.08, 0.05, 0.05, rng, 0.3, 0));
  // the wooden flume from the gable, the water that falls on the paddles
  const a: Vec3 = [0.84, F, 1.34], b: Vec3 = [0.6, -1.73, 1.25];
  out.push(beam("timber", a, b, 0.09));
  for (const s of [-0.07, 0.07]) out.push(beam("timberB", [a[0] + s, a[1], a[2] + 0.06], [b[0] + s, b[1], b[2] + 0.06], 0.05));
  out.push(beam("waterB", [a[0], a[1], a[2] + 0.06], [b[0], b[1], b[2] + 0.06], 0.06), beam("water", [b[0], b[1], b[2] + 0.05], [0.51, -1.74, 1.1], 0.06), beam("timberD", [0.82, F, 1.0], [0.72, -1.59, 1.25], 0.045));
  // the drying rack on the east side, reams by the door
  for (const y of [-0.85, -0.2, 0.45]) out.push(box("timberD", 0.05, 0.05, 0.52, 1.33, y, 0), beam("timberD", [1.33, y, 0.5], [1.08, y, 0.5], 0.03));
  out.push(beam("timberB", [1.33, -0.9, 0.5], [1.33, 0.5, 0.5], 0.035));
  for (let i = 0; i < 5; i++) out.push(...hungY(1.355, -0.72 + i * 0.26, 0.5, 0.21, 0.3 + (i % 2) * 0.05, i % 3 === 1 ? "paperB" : "paper"));
  for (const [y, n] of [[0.72, 3], [-0.14, 2]]) for (let i = 0; i < n; i++) out.push(box("paper", 0.2, 0.25, 0.07, -1.28, y, i * 0.085), box("bookR", 0.21, 0.05, 0.075, -1.28, y, i * 0.085));
  // the roof, and the airing lantern on its ridge with sheets in its sides
  out.push(...hallRoof(F - 0.08, E));
  const ly = -0.45, z = 1.78;
  out.push(box("timberD", 0.46, 0.76, 0.14, 0, ly, z - 0.14), box("bar", 0.34, 0.64, 0.34, 0, ly, z));
  for (const s of [-1, 1]) {
    for (const d of [-0.34, 0, 0.34]) out.push(box("timber", 0.06, 0.06, 0.38, s * 0.2, ly + d, z - 0.02));
    for (const d of [-0.17, 0.17]) out.push(box("paper", 0.018, 0.24, 0.27, s * 0.195, ly + d, z + 0.04), box("paper", 0.24, 0.018, 0.25, d * 0.6, ly + s * 0.335, z + 0.05));
  }
  out.push(...block({ x: 0, y: ly, lx: 0.46, ly: 0.76, h: 0, z: z + 0.34, rise: 0.22, along: "y", wall: "timber" }), rod([0, ly, z + 0.54], [0, ly, z + 0.82], 0.015, 0.012, "gold", 5), ...quad("paper", [0, ly, z + 0.66], [0, ly + 0.24, z + 0.68], [0, ly + 0.24, z + 0.8], [0, ly, z + 0.79]), ...quad("paper", [0, ly + 0.24, z + 0.68], [0, ly, z + 0.66], [0, ly, z + 0.79], [0, ly + 0.24, z + 0.8]));
  return [...out, ...hallRows(CRAFTS4.hall4, [0], E)];
}

// ---------- books: the bookshelf gable ----------
const COVERS = ["bookR", "bookB", "bookG", "bookO", "bookV"];
const WIDE = [0.13, 0.17, 0.12, 0.15, 0.19];
/** Big books on a shelf at z from x0 to x1, at most `h` high and under the roof; some lean, a few lie flat. */
function shelf(x0: number, x1: number, y: number, z: number, h: number, from: number): Primitive[] {
  const out: Primitive[] = [];
  for (let x = x0, i = from; x < x1 - 0.09; i++) {
    const role = COVERS[(i * 3 + (i >> 2)) % 5];
    if (i % 7 === 5 && x1 - x > 0.24) {
      for (let k = 0; k < 3; k++) out.push(box(COVERS[(i + k) % 5], 0.22 - k * 0.02, 0.11, 0.065, x + 0.11, y, z + k * 0.07), box("paper", 0.012, 0.09, 0.04, x + 0.22 - k * 0.01, y - 0.004, z + k * 0.07 + 0.012));
      x += 0.25;
      continue;
    }
    const w = Math.min(WIDE[i % 5], x1 - x), m = x + w / 2, tall = Math.min(h * (0.84 + (i % 4) * 0.055), roofZ(Math.abs(m) + w / 2) - z - 0.09);
    x += w;
    if (tall < 0.08) continue;
    if (i % 6 === 2) { out.push(beam(role, [m + 0.035, y, z + 0.02], [m - 0.025, y, z + tall], w * 0.6)); continue; }
    out.push(box(role, w - 0.014, 0.11, tall, m, y, z), box("paper", w - 0.04, 0.012, 0.03, m, y - 0.06, z + tall * 0.72), box("ochreS", w - 0.035, 0.012, 0.018, m, y - 0.06, z + tall * 0.18));
  }
  return out;
}
/** The great open book standing over the ridge, its red cover behind. */
function openBook(x: number, y: number, z: number, k: number): Primitive[] {
  const out: Primitive[] = [];
  for (const s of [-1, 1]) {
    const pt = (u: number, v: number, o: number): Vec3 => [x + s * u * k, y + (v * 0.4 - u * 0.24 - o) * k, z + (v + (u ? 0.07 : 0)) * k];
    const side = (role: string, u: number, v0: number, v1: number, o: number, back = false) => (s > 0) !== back ? quad(role, pt(0, v0, o), pt(u, v0, o), pt(u, v1, o), pt(0, v1, o), 0.03) : quad(role, pt(u, v0, o), pt(0, v0, o), pt(0, v1, o), pt(u, v1, o), 0.03);
    out.push(...side("bookR", 0.66, 0, 0.9, 0), ...side("bookR", 0.66, 0, 0.9, -0.045, true), ...side("paper", 0.6, 0.06, 0.84, 0.05));
    for (let i = 0; i < 5; i++) { const v = 0.19 + i * 0.13; out.push(beam("bookB", pt(0.1, v, 0.085), pt(0.52 - (i % 2) * 0.12, v, 0.085), 0.022)); }
    out.push(beam("ochreS", pt(0.66, 0, -0.02), pt(0.66, 0.9, -0.02), 0.035), beam("ochreS", pt(0, 0.9, -0.02), pt(0.66, 0.9, -0.02), 0.035), beam("paperB", pt(0, 0.86, 0.04), pt(0.6, 0.86, 0.04), 0.04));
  }
  return [...out, beam("timberD", [x, y, z], [x, y + 0.36 * k, z + 0.9 * k], 0.06)];
}
function books(rng: Rng): Primitive[] {
  const F = -1.2, E = 0.5, out: Primitive[] = [];
  out.push(...sides(F + 0.05, E, TOP, [-0.75, 0.42]), gableY("clinker", H, F, F + 0.1, TOP, TOP + RISE));
  // the sides: lit windows, books on their sills, lintels and courses of brick
  for (const s of [-1, 1]) {
    out.push(...onSide(s < 0 ? 3 : 1, s * (H + 0.012), -0.35, win(0, 0.3, 0.46, 0.62, "lit4")), box("ochreSB", 0.2, 0.62, 0.04, s * (H + 0.08), -0.35, 0.27));
    for (let i = 0; i < 4; i++) out.push(box(COVERS[(i * 2 + 1) % 5], 0.12, 0.16 - i * 0.012, 0.045, s * (H + 0.11), -0.52, 0.31 + i * 0.05), box("paper", 0.11, 0.168 - i * 0.012, 0.022, s * (H + 0.11), -0.52, 0.321 + i * 0.05));
    for (let i = 0; i < 12; i++) out.push(box(i % 2 ? "clinkerC" : "clinkerB", 0.012, 0.11, 0.05, s * (H + 0.004), -1.05 + (i % 6) * 0.27 + (i > 5 ? 0.1 : 0), i > 5 ? 0.52 : 0.22));
  }
  // the bookcase: brick piers, thick shelves, the red door in the middle
  for (const s of [-1, 1]) out.push(box("clinkerB", 0.18, 0.22, 1.06, s * 0.975, F - 0.07, 0), box("basalt", 0.24, 0.25, 0.14, s * 0.975, F - 0.07, 0), box("ochreS", 0.23, 0.25, 0.07, s * 0.975, F - 0.07, 1.06), ...[0.36, 0.68].map((z) => box("ochreSB", 0.2, 0.235, 0.04, s * 0.975, F - 0.07, z)), box("timberD", 0.6, 0.03, 0.9, s * 0.6, F - 0.01, 0.08), box("timber", 0.05, 0.18, 0.88, s * 0.3, F - 0.08, 0.05));
  out.push(...moved(door(0, 0.44, 0.84, "bookR"), 0, F - 0.02), rock("gold", 0.11, F - 0.08, 0.4, 0.03, 0.03, 0.03, rng, 0, 0));
  for (const s of [-1, 1]) {
    out.push(box("ochreS", 0.64, 0.19, 0.055, s * 0.6, F - 0.08, 0.03), box("ochreSB", 0.64, 0.19, 0.055, s * 0.6, F - 0.08, 0.47));
    const a = s < 0 ? -0.9 : 0.33;
    out.push(...shelf(a, a + 0.57, F - 0.09, 0.085, 0.4, s < 0 ? 0 : 7), ...shelf(a, a + 0.57, F - 0.09, 0.525, 0.4, s < 0 ? 3 : 10));
  }
  out.push(box("ochreS", 1.82, 0.19, 0.06, 0, F - 0.08, 0.93), ...shelf(-0.86, 0.86, F - 0.09, 0.99, 0.4, 1));
  // the last shelf of small books under the point
  out.push(box("ochreSB", 1.12, 0.17, 0.045, 0, F - 0.07, 1.4));
  for (let i = 0; i < 13; i++) {
    const x = -0.48 + i * 0.08, tall = Math.min(0.22, roofZ(Math.abs(x) + 0.035) - 1.5);
    if (tall > 0.05) out.push(box(COVERS[(i * 2 + 1) % 5], 0.066, 0.09, tall, x, F - 0.08, 1.445), box("paper", 0.04, 0.012, 0.02, x, F - 0.128, 1.445 + tall * 0.6));
  }
  // a bench and its books by the door
  out.push(box("timberB", 0.5, 0.12, 0.04, 0.66, -1.4, 0.16), ...[0.46, 0.86].map((x) => box("timberD", 0.05, 0.1, 0.17, x, -1.4, 0)));
  for (let i = 0; i < 3; i++) out.push(box(COVERS[(i * 2) % 5], 0.17, 0.11, 0.04, 0.56, -1.4, 0.2 + i * 0.045, i * 0.2), box("paper", 0.15, 0.115, 0.018, 0.56, -1.4, 0.21 + i * 0.045, i * 0.2));
  out.push(box("basaltB", 0.62, 0.2, 0.04, 0, F - 0.15, 0));
  // the roof, the bracket, the open book as a sign
  out.push(...hallRoof(F - 0.035, E));
  out.push(box("timberD", 0.16, 0.34, 0.1, 0, F + 0.08, 1.83), beam("timber", [0, F + 0.5, 1.86], [0, F + 0.14, 2.24], 0.055), box("ochreS", 0.2, 0.16, 0.05, 0, F - 0.02, 1.9));
  out.push(...openBook(0, F - 0.04, 1.93, 0.84));
  return [...out, ...hallRows(CRAFTS4.hall4, [0], E)];
}

// ---------- salt: the steaming bay ----------
function salt(rng: Rng): Primitive[] {
  const F = -0.6, E = 1, out: Primitive[] = [box("basalt", 2 * H + 0.06, E - F, 0.035, 0, (E + F) / 2, 0)];
  // the posts that carry the roof, their plates and braces
  for (const s of [-1, 1]) {
    for (const y of [-0.54, 0.22, 0.95]) out.push(box("basaltB", 0.17, 0.17, 0.1, s * 1.03, y, 0), box("timber", 0.1, 0.1, 1.0, s * 1.03, y, 0.09), beam("timberD", [s * 1.03, y, 0.82], [s * 1.03, y + (y > 0.5 ? -0.24 : 0.24), 1.07], 0.045));
    out.push(box("timberD", 0.11, E - F, 0.1, s * 1.04, (E + F) / 2, 1.04));
  }
  // two long iron pans of brine on brick hearths, their fires at both sides
  for (const s of [-1, 1]) {
    const x = s * 0.5, m = 0.2;
    out.push(box("clinker", 0.82, 1.3, 0.32, x, m, 0.02), box("ochreS", 0.86, 1.34, 0.045, x, m, 0.33), box("iron4B", 0.8, 1.28, 0.1, x, m, 0.375), box("salt", 0.7, 1.18, 0.012, x, m, 0.474), box("brine", 0.42, 0.66, 0.012, x + 0.05, m + 0.12, 0.482));
    for (const d of [-1, 1]) out.push(box("iron4", 0.05, 1.3, 0.06, x + d * 0.385, m, 0.45), box("iron4", 0.72, 0.05, 0.06, x, m + d * 0.625, 0.45));
    for (const y of [-0.2, 0.55]) out.push(...onSide(s < 0 ? 3 : 1, s * 0.915, y, [box("bar", 0.36, 0.03, 0.23, 0, -0.01, 0.06), ...moved(embers(0.3, 0.23, rng), 0, -0.015, 0.06), box("ochreSB", 0.44, 0.05, 0.05, 0, -0.01, 0.28)]));
    for (let i = 0; i < 7; i++) out.push(rock("salt", x + (rng() - 0.5) * 0.5, m + (rng() - 0.5) * 0.95, 0.5, 0.07, 0.06, 0.035, rng, 0.25, 0));
    out.push(...steam(x - 0.08, m - 0.25, 0.62, 0.55, rng));
  }
  // the open timber gable and its white diamond
  out.push(box("timber", 2 * H + 0.1, 0.1, 0.1, 0, F + 0.04, 1.06), box("timberB", 0.1, 0.09, 0.65, 0, F + 0.04, 1.14));
  for (const s of [-1, 1]) out.push(beam("timberD", [s * H, F + 0.04, 1.14], [0, F + 0.04, TOP + RISE - 0.03], 0.075), beam("timber", [s * 0.02, F + 0.035, 1.18], [s * 0.54, F + 0.035, 1.47], 0.055), box("timberB", 0.06, 0.07, 0.28, s * 0.54, F + 0.045, 1.14));
  const dia = (role: string, r: number, y: number) => quad(role, [0, y, 1.42 - r], [r, y, 1.42], [0, y, 1.42 + r], [-r, y, 1.42]);
  out.push(...dia("timberD", 0.25, F - 0.03), ...dia("salt", 0.2, F - 0.05), ...dia("brine", 0.07, F - 0.065));
  // the green roof, the louvre raised along its ridge, the steam
  out.push(...hallRoof(F - 0.08, E));
  const a = -0.35, b = 0.75, m = (a + b) / 2;
  out.push(box("bar", 0.56, b - a, 0.42, 0, m, 1.66));
  for (const s of [-1, 1]) {
    for (const y of [a, m, b]) out.push(box("timber", 0.08, 0.08, 0.58, s * 0.36, y, 1.55));
    for (let i = 0; i < 4; i++) out.push(box(i % 2 ? "timber" : "timberB", 0.07, b - a, 0.04, s * (0.37 - i * 0.012), m, 1.67 + i * 0.1));
  }
  out.push(...block({ x: 0, y: m, lx: 0.76, ly: b - a, h: 0, z: 2.09, rise: 0.22, along: "y", tiles: ["verdC", "verd"], wall: "timber" }));
  out.push(...steam(-0.12, a + 0.15, 2.36, 1.25, rng), ...steam(0.02, b - 0.25, 2.34, 1, rng), ...steam(0.18, m, 2.6, 0.9, rng));
  // the terrace of brine basins up to the foot of the front, its low rim
  [["brine", "salt", "brineP"], ["brineP", "brine", "salt"]].forEach((row, j) => row.forEach((c, i) => {
    const x = (i - 1) * 0.69, y = -1.6 + j * 0.64;
    out.push(box("sandYB", 0.635, 0.585, 0.045, x, y, 0), box(c, 0.54, 0.49, 0.012, x, y, 0.047));
    for (const d of [-1, 1]) out.push(box("ochreS", 0.66, 0.06, 0.085, x, y + d * 0.275, 0), box("ochreSB", 0.06, 0.49, 0.08, x + d * 0.3, y, 0));
    for (let k = 0; k < 4; k++) out.push(rock("salt", x + (rng() - 0.5) * 0.38, y + (rng() - 0.5) * 0.32, 0.065, 0.06, 0.05, 0.028, rng, 0.2, 0));
  }));
  for (const s of [-1, 1]) out.push(...Array.from({ length: 5 }, (_, i) => box(i % 2 ? "basalt" : "basaltB", 0.11, 0.27, 0.12, s * H, -1.82 + i * 0.28, 0)));
  out.push(...Array.from({ length: 7 }, (_, i) => box(i % 2 ? "basaltB" : "basalt", 0.29, 0.07, 0.12, -0.9 + i * 0.3, -1.955, 0)));
  out.push(...cone("salt", -0.95, -0.76, 0.24, 0.7), ...cone("salt", 0.95, -0.76, 0.21, 0.55));
  // the wooden rake laid on the rim
  out.push(beam("timberB", [0.42, -1.93, 0.14], [1.08, -1.15, 0.15], 0.035), beam("timberD", [0.28, -1.8, 0.13], [0.54, -1.96, 0.13], 0.055), ...[0, 1, 2, 3].map((i) => box("timberD", 0.025, 0.025, 0.07, 0.31 + i * 0.075, -1.84 - i * 0.047, 0.06)));
  // the clinker chimney over the hall
  return [...out, ...hallRows(CRAFTS4.hall4, [0], E), ...stack(0.75, 1.5, TOP - 0.1, 1.55, 0.14), ...steam(0.75, 1.5, 2.68, 0.5, rng)];
}

export const CRAFTS4_HEADS: Record<string, Model> = { paper4: head(4, paper), book4: head(3, books), salt4: head(4, salt) };

/**
 * The joining houses of age 6 redrawn (documents/refonte-ages/kits-age6.html): `ring6` true round towers, a garden round
 * every floor; `wave6` floors that sway one over the other like a wave; `gate6` a planted passage between two round towers,
 * its floors those of the podium beside it. Same names, same tiles, same parts, same podium. Pure.
 */
import { archway, box, cyl, hedge, type Model, planter, type Primitive, Q, ribbon, rock, type Rng, round, slab, TAU, turned } from "../../quarters/electricTools.ts";
import { tree } from "./homes6Apart.ts";
import { HOMES6_TOWERS, lawn, terraces } from "./homes6Towers.ts";
import { above } from "../../quarters/redraw6Tools.ts";

/** The roof of the podium of three floors, and its grass: where every tower starts. */
const Z = 2.14 + 0.13, F = 0.62;
/** One round floor: glass and lit panes, its balcony of enamel all round, the green that grows on it. */
function drumFloor(x: number, y: number, z: number, r: number, h: number, role: string, rng: Rng, seed: number): Primitive[] {
  const n = Math.max(8, Math.round((TAU * r) / 0.24)), g = r - 0.1, out: Primitive[] = [cyl("shell6C", r, 0.07, x, y, z, 20), cyl(role, r + 0.02, 0.11, x, y, z + 0.05, 20), cyl("soil6", r - 0.02, 0.03, x, y, z + 0.14, 20), cyl(seed % 2 ? "glass6" : "glass6B", g - 0.05, h - 0.07, x, y, z + 0.07, 16)];
  for (let i = 0; i < n; i++) {
    const a = ((i + (seed % 2) / 2) / n) * TAU, c = Math.cos(a), s = Math.sin(a);
    if ((i * 7 + seed * 3) % 10 < 4) out.push(box("lit6", 0.03, 0.17, h - 0.28, x + c * (g - 0.05), y + s * (g - 0.05), z + 0.2, a)); else out.push(box("chr6", 0.03, 0.03, h - 0.24, x + c * (g - 0.045), y + s * (g - 0.045), z + 0.18, a));
    if ((i + seed) % 4 !== 3) out.push(rock(["leaf", "leafC", "leafB"][(i + seed) % 3], x + c * (r - 0.035), y + s * (r - 0.035), z + 0.2, 0.085, 0.085, 0.07 + rng() * 0.03, rng, 0.2, 0));
    else out.push(rock(seed % 2 ? "ros6" : "amb6", x + c * (r - 0.02), y + s * (r - 0.02), z + 0.2, 0.05, 0.05, 0.05, rng, 0.1, 0));
  }
  return out;
}
/** A round tower of `floors` gardens; `sway`: how far a floor goes aside from the one under it. Its roof is a garden too. */
export function drums(x: number, y: number, z: number, r: number, floors: number, role: string, rng: Rng, seed: number, sway = 0): { body: Primitive[]; top: number; x: number; y: number } {
  const out: Primitive[] = [], at = (f: number): [number, number] => [x + sway * Math.sin(f * 1.05 + seed), y + sway * 0.45 * Math.cos(f * 1.05 + seed)];
  for (let f = 0; f < floors; f++) out.push(...drumFloor(...at(f), z + f * F, r, F, f % 2 ? "shell6C" : role, rng, seed + f));
  const top = z + floors * F, [tx, ty] = at(floors - 1);
  return { body: [...out, cyl("shell6C", r + 0.03, 0.09, tx, ty, top, 20), cyl("leafB", r - 0.05, 0.03, tx, ty, top + 0.08, 18)], top: top + 0.1, x: tx, y: ty };
}
/** A lounge of light on a round roof. */
const lounge = (x: number, y: number, z: number, r: number, role: string): Primitive[] => [cyl("lit6", r, 0.36, x, y, z, 14), ...Array.from({ length: 7 }, (_, i) => box("chr6", 0.03, 0.03, 0.36, x + Math.cos((i / 7) * TAU) * r, y + Math.sin((i / 7) * TAU) * r, z)), cyl("shell6C", r + 0.12, 0.06, x, y, z + 0.36, 16), cyl(role, r + 0.05, 0.05, x, y, z + 0.42, 16, r * 0.6)];
const { ring6: ring, wave6: wave } = HOMES6_TOWERS;

// ---------- ring6 ----------
function ringPart(part: string, rng: Rng): Primitive[] {
  const { body, top } = terraces(part, rng, 3, "cor6"), out = [...body, ...lawn(part, top)];
  if (part === "End") {
    // whole in the front row, the only one a house shows: a tall round tower, a lower one beside it
    const a = drums(-0.62, -0.86, Z, 0.35, 6, "cor6", rng, 1), b = drums(0.55, -0.86, Z, 0.35, 3, "ros6", rng, 4);
    out.push(...a.body, ...b.body, ...lounge(a.x, a.y, a.top, 0.17, "cor6"), ...tree(b.x, b.y, b.top, 0.2, 0.26, rng), slab("slab6C", round([-0.2, 0.18, -1.05, -0.65], 0.06), Z, Z + 0.02), ...planter(-0.02, -0.86, Z, 0.12, rng, "cor6"));
    out.push(...planter(-0.6, 0.2, Z, 0.17, rng), ...planter(0.6, 0.2, Z, 0.15, rng, "cor6"), ...hedge(-0.8, 0.7, 0.9, Z, rng, 0.14));
  } else if (part === "Line") {
    // on the middle tile a round tower of five gardens, a small one at its side
    const a = drums(-0.3, 0, Z, 0.44, 5, "cor6", rng, 2), b = drums(0.72, 0.05, Z, 0.31, 2, "ros6", rng, 7);
    out.push(...a.body, ...b.body, ...lounge(a.x, a.y, a.top, 0.22, "cor6"), ...planter(b.x, b.y, b.top, 0.14, rng, "amb6"));
    out.push(...planter(-0.75, -0.95, Z, 0.17, rng), ...hedge(-0.35, 0.25, -0.98, Z, rng, 0.13), ...planter(0.65, -0.95, Z, 0.14, rng, "cor6"), ...tree(-0.55, 0.95, Z, 0.22, 0.24, rng), ...tree(0.5, 1.0, Z, 0.18, 0.2, rng));
  } else {
    // the bend: the great round tower at the corner that looks at us, two small ones on the wings
    const a = drums(-0.38, -0.38, Z, 0.78, 5, "cor6", rng, 3), b = drums(0.92, -0.62, Z, 0.36, 2, "ros6", rng, 5), c = drums(-0.62, 0.92, Z, 0.36, 3, "ros6", rng, 6);
    out.push(...a.body, ...b.body, ...c.body, ...drums(-0.38, -0.38, a.top, 0.46, 1, "cor6", rng, 8).body, ...lounge(-0.38, -0.38, a.top + F + 0.1, 0.28, "cor6"), ...planter(b.x, b.y, b.top, 0.15, rng), ...tree(c.x, c.y, c.top, 0.19, 0.22, rng), ...tree(0.62, 0.62, Z, 0.26, 0.3, rng), ...planter(0.95, 0.15, Z, 0.14, rng, "cor6"));
  }
  return out;
}

// ---------- wave6 ----------
/** A long floor with round ends, swaying: its plan goes aside along x, floor after floor. */
function swell(x0: number, x1: number, y: number, half: number, z: number, floors: number, rng: Rng, seed: number): { body: Primitive[]; top: number } {
  const out: Primitive[] = [], n = 3;
  for (let f = 0; f <= floors; f++) {
    const o = 0.13 * Math.sin(f * 1.1 + seed), k = 0.04 * Math.cos(f * 1.1 + seed), zf = z + f * F, rect: [number, number, number, number] = [x0 + o, x1 + o, y - half + k, y + half + k], r = half - 0.02;
    out.push(slab("shell6C", round(rect, r), zf, zf + 0.09), slab("leafB", round(rect, r, -0.05), zf + 0.09, zf + 0.115));
    if (f === floors) break;
    out.push(slab(f % 2 ? "shell6C" : "min6", round(rect, r, 0.015), zf + 0.05, zf + 0.16), slab(f % 2 ? "glass6" : "glass6B", round(rect, r - 0.02, -0.11), zf + 0.09, zf + F));
    for (const back of [0, 1]) out.push(...ribbon(rect[0] + half, rect[1] - half, back ? rect[3] - 0.1 : rect[2] + 0.1, zf + 0.16, F - 0.22, 0.24, 0.42, seed + f * 3 + back));
    for (let i = 0; i < n; i++) out.push(...hedge(rect[0] + half + (i * (rect[1] - rect[0] - 2 * half)) / n, rect[0] + half + ((i + 0.7) * (rect[1] - rect[0] - 2 * half)) / n, rect[2] + 0.035, zf + 0.13, rng, 0.09));
  }
  return { body: out, top: z + floors * F + 0.11 };
}
function wavePart(part: string, rng: Rng): Primitive[] {
  const { body, top } = terraces(part, rng, 3, "min6", 0.8), out = [...body, ...lawn(part, top, 0.8)];
  if (part === "End") {
    // whole in the front row: five floors that sway, the last two shorter, trees on the terrace they leave
    const a = swell(-0.82, 0.8, -0.87, 0.29, Z, 3, rng, 1), b = swell(-0.82, 0.18, -0.87, 0.29, a.top - 0.11, 2, rng, 4);
    out.push(...a.body, ...b.body, ...tree(0.52, -0.87, a.top, 0.17, 0.2, rng), ...tree(-0.42, -0.88, b.top, 0.2, 0.24, rng), ...planter(-0.02, -0.88, b.top, 0.1, rng, "cor6"));
    out.push(...hedge(-0.8, 0.7, 0.1, Z, rng, 0.14), ...planter(0.6, 0.85, Z, 0.16, rng));
  } else {
    // on the middle tile: one long wave of four floors, its crest planted
    const a = swell(-0.92, 0.92, 0, 0.36, Z, 4, rng, 2);
    out.push(...a.body, ...tree(-0.5, 0, a.top, 0.2, 0.22, rng), ...tree(0.45, 0.02, a.top, 0.17, 0.18, rng), ...planter(0, 0, a.top, 0.13, rng, "cor6"));
    out.push(...hedge(-0.8, 0.8, -0.98, Z, rng, 0.13), ...planter(-0.6, 0.95, Z, 0.16, rng), ...planter(0.6, 0.95, Z, 0.14, rng, "cor6"));
  }
  return out;
}

// ---------- gate6 ----------
const ARCH = 1.46;
/** The passage: an arch two floors high under the last floor of the podium, two round towers of gardens over its sides, a bower between them. */
function through(rng: Rng): Primitive[] {
  const { body, top } = terraces("Line", rng, 3, "cor6"), out: Primitive[] = [...archway(ARCH, "shell6", "cor6"), ...above(body, ARCH), ...lawn("Line", top)];
  for (const d of [1, 3]) for (const t of [-1, 1]) out.push(...turned([box("glass6B", 0.6, 0.04, 0.8, t * 1.06, -1.2, 0.3), ...ribbon(t * 1.06 - 0.29, t * 1.06 + 0.29, -1.22, 0.31, 0.78, 0.2, 0.6, d + t), ...hedge(t * 1.06 - 0.34, t * 1.06 + 0.34, -1.25, 0.16, rng, 0.1), ...hedge(t * 1.06 - 0.34, t * 1.06 + 0.34, -1.22, 1.32, rng, 0.1), box("cor6", 0.7, 0.07, 0.08, t * 1.06, -1.21, 1.2)], d * Q));
  for (const [y, n, seed] of [[-0.98, 3, 2], [0.98, 4, 5]]) { const t = drums(0, y, Z, 0.44, n, "cor6", rng, seed); out.push(...t.body, ...lounge(0, y, t.top, 0.2, "cor6")); }
  // the bower over the way: slim posts, beams of coral, green on them
  for (const x of [-0.75, 0.75]) for (const y of [-0.32, 0.32]) out.push(cyl("chr6", 0.03, 0.75, x, y, Z, 6));
  for (const y of [-0.32, 0.32]) out.push(box("cor6", 1.7, 0.06, 0.06, 0, y, Z + 0.74));
  for (let i = 0; i < 6; i++) out.push(box("wood6", 0.06, 0.84, 0.04, -0.75 + i * 0.3, 0, Z + 0.8), rock(i % 2 ? "leaf" : "leafC", -0.75 + i * 0.3, (i % 3 - 1) * 0.2, Z + 0.88, 0.15, 0.2, 0.09, rng, 0.2, 0));
  return [...out, box("wood6", 0.8, 0.2, 0.05, 0, 0, Z + 0.16), box("chr6", 0.7, 0.06, 0.16, 0, 0, Z)];
}

const parts = (of: Model, draw: (part: string, rng: Rng) => Primitive[], names: string[]) => ({ ...of, parts: { ...of.parts, ...Object.fromEntries(names.map((p) => [p, (rng: Rng) => draw(p, rng)])) } });
const ring6: Model = parts(ring, ringPart, ["End", "Line", "Turn"]);
export const TOWERS6_NEW: Record<string, Model> = { ring6, wave6: parts(wave, wavePart, ["End", "Line"]), gate6: { ...ring6, parts: { ...ring6.parts, Line: through } } };

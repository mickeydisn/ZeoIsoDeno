/**
 * Tools of the growing homes of age 5 (kits/homes/age5/homes5.ts): cut stone and red brick over iron arcades, tall windows with
 * their orange wood, mansards of zinc with a flat top, balconies of iron, glass on frames of steel. The colours are
 * those of the single buildings of the town (immeuble_a, immeuble_coin, maison_brique). Pure.
 */
import { archN, awning, beam, box, cyl, gableWall, HOMES_PALETTE, type Model, moved, type Primitive, Q, rock, rod, type Rng, type Roof, roofY, sheet, spun, turned, type Vec3 } from "../homesTools.ts";
import { JOINS } from "../../research/researchTools.ts";

export { archN, awning, beam, box, cyl, gableWall, moved, Q, rock, rod, roofY, sheet, spun, turned };
export type { Model, Primitive, Rng, Roof, Vec3 };

export const HOMES5_PALETTE: Record<string, string> = {
  ...HOMES_PALETTE,
  pale5: "#ddd5c3", pale5B: "#cfc6b2", pale5D: "#9c9484", taupe5: "#b5a49f", taupe5B: "#a5948f", taupe5D: "#7d6f6b", trim5: "#f3ecda", trim5B: "#ddd4be",
  bri5: "#b34f35", bri5B: "#9f432c", bri5C: "#c4634a", bri5D: "#6b2b1e",
  mans5: "#7089a8", mans5B: "#637b99", mans5D: "#43546b", mansT5: "#94807a", mansT5B: "#85726c", mansT5D: "#5d4f4b", lagoon5: "#5f94a4", lagoon5B: "#538596", lagoon5D: "#37606d", flat5: "#d9ceb6", flat5B: "#c6baa1",
  pane5: "#86c0de", pane5B: "#6aa5c6", lit5: "#ffd27a", wood5: "#b9572a", wood5D: "#8c3f1d", pot5: "#d2682f",
  iron5: "#2e353c", iron5B: "#4d5963", green5: "#2f5f4d", green5B: "#417a64", sky5: "#c2e6ee", sky5B: "#a6d4e0", red5: "#c9432f", yel5: "#e8ae33", brass5: "#e0b24e",
  pav5: "#a9a49b", pav5B: "#9a958c", pav5C: "#b8b3a9", pav5D: "#78746c", gran5: "#6f6d6b", gran5B: "#86837f",
};

/** Half the width of a module, its half with the joint, the ground floor, a floor above. */
export const H = 1.2, M = 1.5, G = 1.06, F = 0.84;
export const mid = (a: number, b: number) => (a + b) / 2;
/** How a module is seen from outside: each closed side, from x0 to x1 along N, the door on one of them. */
export interface Side { d: number; x0: number; x1: number; door: boolean }
export const sidesOf = (part: string): Side[] => { const open = JOINS[part]; return [0, 1, 2, 3].filter((d) => !open[d]).map((d) => ({ d, x0: open[(d + 3) % 4] ? -M : -H, x1: open[(d + 1) % 4] ? M : H, door: d === (part === "Line" || part === "Fork" ? 3 : 0) })); };
/** The runs of a module: north to south, east to west, as [x0, x1, y0, y1]. */
export function runsOf(part: string): { box: [number, number, number, number]; slope: boolean[] }[] {
  const [n, e, s, w] = JOINS[part], out = [{ box: [-H, H, n ? -M : -H, s ? M : H] as [number, number, number, number], slope: [!n, true, !s, true] }];
  if (e || w) out.push({ box: [w ? -M : -H, e ? M : H, -H, H], slope: [true, !e, true, !w] });
  return out;
}
/** The plain walls of a module. */
export const walls = (part: string, role: string, h: number): Primitive[] => runsOf(part).map(({ box: [x0, x1, y0, y1] }) => box(role, x1 - x0, y1 - y0, h, mid(x0, x1), mid(y0, y1), 0));
/** A body over a rectangle whose chosen sides lean in by `lean` between z0 and z1 (N, E, S, W). */
export function leaning(role: string, [x0, x1, y0, y1]: number[], slope: boolean[], z0: number, z1: number, lean: number, grow = 0): Primitive {
  const h = z1 - z0, side = (nx: number, ny: number, d: number, on: boolean): [number, number, number, number] => on ? [nx * h, ny * h, lean, (d + grow) * h + lean * z0] : [nx, ny, 0, d];
  return { shape: "hull", role, planes: [[0, 0, 1, z1], [0, 0, -1, -z0], side(0, -1, -y0, slope[0]), side(1, 0, x1, slope[1]), side(0, 1, y1, slope[2]), side(-1, 0, -x0, slope[3])] };
}
/** The mansard of zinc: steep sides where the house stops, a flat top with its seams, a hatch of glass. */
export function mansard(part: string, z: number, role: string, rise = 0.78, lean = 0.36): Primitive[] {
  const out: Primitive[] = [];
  for (const { box: b, slope } of runsOf(part)) {
    const top = [b[0] + (slope[3] ? lean : 0), b[1] - (slope[1] ? lean : 0), b[2] + (slope[0] ? lean : 0), b[3] - (slope[2] ? lean : 0)];
    out.push(leaning(role, b, slope, z, z + rise, lean, 0.02), leaning(`${role}D`, top, slope, z + rise, z + rise + 0.06, 0, 0.05), leaning("flat5", top, slope, z + rise + 0.05, z + rise + 0.13, 0.12));
  }
  return [...out, box("iron5", 0.62, 0.62, 0.1, 0, 0, z + rise + 0.12), box("sky5", 0.52, 0.52, 0.06, 0, 0, z + rise + 0.18), ...[-0.12, 0.12].map((x) => box("iron5", 0.025, 0.54, 0.07, x, 0, z + rise + 0.18))];
}
/** A dormer in a mansard, along N: its window stands upright before the slope. */
export const dormer5 = (x: number, z: number, frame = "trim5", roof = "mans5D", lit = false): Primitive[] => [box(frame, 0.36, 0.4, 0.5, x, -H + 0.2, z + 0.1), box(roof, 0.44, 0.46, 0.05, x, -H + 0.19, z + 0.6), box(roof, 0.3, 0.42, 0.04, x, -H + 0.2, z + 0.65), ...tall(x, z + 0.16, 0.2, 0.36, lit, frame, -H)];

// ---------- a front, along N, its face at y ----------
/** A tall window of two leaves, its orange wood in the middle, its frame of stone. */
export const tall = (x: number, z: number, w = 0.25, h = 0.56, lit = false, frame = "trim5", y = -H): Primitive[] => [box(frame, w + 0.09, 0.05, h + 0.07, x, y - 0.004, z - 0.02), box(lit ? "lit5" : "pane5", w, 0.05, h, x, y - 0.014, z), box("wood5", 0.03, 0.05, h, x, y - 0.024, z), box("wood5", w, 0.05, 0.022, x, y - 0.022, z + h * 0.7), box(frame, w + 0.16, 0.13, 0.04, x, y - 0.02, z - 0.05), box(frame, w + 0.15, 0.1, 0.045, x, y - 0.01, z + h + 0.045)];
/** A balcony of iron from x0 to x1, its floor at z on brackets of stone. */
export function balcony5(x0: number, x1: number, z: number, y = -H, deep = 0.24): Primitive[] {
  const w = x1 - x0, m = mid(x0, x1), n = Math.round(w / 0.1), b = Math.max(2, Math.round(w / 0.5));
  return [box("trim5B", w, deep, 0.05, m, y - deep / 2, z - 0.05), ...Array.from({ length: b }, (_, i) => box("trim5B", 0.06, deep * 0.7, 0.1, x0 + 0.08 + (i * (w - 0.16)) / (b - 1), y - deep * 0.35, z - 0.14)), box("iron5", w, 0.028, 0.03, m, y - deep + 0.02, z + 0.25), box("iron5", w, 0.022, 0.02, m, y - deep + 0.02, z + 0.05), ...[x0, x1].map((x) => box("iron5", 0.026, deep, 0.03, x, y - deep / 2, z + 0.25)), ...Array.from({ length: n + 1 }, (_, i) => box("iron5", 0.015, 0.018, 0.26, x0 + (i * w) / n, y - deep + 0.02, z))];
}
/** The plinth, the strong cornice over the ground floor, a line at each floor, the cornice of the roof. */
export function lines(x0: number, x1: number, floors: number, plinth: string, y = -H): Primitive[] {
  const w = x1 - x0, m = mid(x0, x1), top = G + floors * F, n = Math.round(w / 0.17);
  return [box(plinth, w + 0.06, 0.1, 0.16, m, y, 0), box("trim5", w + 0.1, 0.16, 0.08, m, y, G - 0.06), ...Array.from({ length: floors - 1 }, (_, i) => box("trim5", w + 0.05, 0.07, 0.045, m, y, G + (i + 1) * F - 0.03)), box("trim5", w + 0.14, 0.2, 0.09, m, y, top - 0.02), box("trim5B", w + 0.08, 0.12, 0.05, m, y, top - 0.07), ...Array.from({ length: n }, (_, i) => box("trim5B", 0.06, 0.15, 0.06, x0 + ((i + 0.5) * w) / n, y, top - 0.09))];
}
/** A shop between iron columns: glass from wall to wall, its painted board, its awning. */
export const shop5 = (x: number, paint: string, stripes?: [string, string], w = 0.66): Primitive[] => [
  box("iron5", w, 0.06, 0.82, x, -H - 0.005, 0.06), box("lit5", w - 0.08, 0.06, 0.5, x, -H - 0.016, 0.2), box("pane5", w - 0.08, 0.06, 0.1, x, -H - 0.016, 0.73), ...[-0.17, 0.17].map((d) => box("iron5", 0.022, 0.06, 0.64, x + d * (w / 0.66), -H - 0.024, 0.18)), box(paint, w + 0.04, 0.1, 0.14, x, -H - 0.02, 0.85), box("trim5", w * 0.62, 0.02, 0.04, x, -H - 0.07, 0.9),
  ...(stripes ? awning(x, -H - 0.05, 0.84, w + 0.02, stripes, 0.36) : []), ...[-1, 1].map((s) => cyl("iron5", 0.035, 0.86, x + s * (w / 2 + 0.03), -H - 0.05, 0.02, 8)),
];
/** The street door: two leaves of orange wood, a fanlight, a lamp on each side. */
export const door5 = (x = 0, role = "wood5"): Primitive[] => [box("trim5", 0.54, 0.09, 0.98, x, -H, 0), box(role, 0.4, 0.09, 0.7, x, -H - 0.012, 0.02), box("lit5", 0.4, 0.09, 0.14, x, -H - 0.012, 0.76), box("wood5D", 0.02, 0.09, 0.7, x, -H - 0.02, 0.02), rock("brass5", x + 0.06, -H - 0.07, 0.36, 0.022, 0.022, 0.022, () => 0.5, 0, 0), box("gran5B", 0.62, 0.26, 0.05, x, -H - 0.12, 0), ...[-1, 1].map((s) => rock("lit5", x + s * 0.33, -H - 0.1, 0.74, 0.04, 0.04, 0.055, () => 0.5, 0, 1))];
/** A stack of orange brick with its row of pots. */
export const stack5 = (x: number, y: number, z: number, h = 0.34, n = 3, along: "x" | "y" = "x"): Primitive[] => [box("wood5", along === "x" ? n * 0.15 + 0.06 : 0.2, along === "x" ? 0.2 : n * 0.15 + 0.06, h, x, y, z), box("trim5B", along === "x" ? n * 0.15 + 0.11 : 0.25, along === "x" ? 0.25 : n * 0.15 + 0.11, 0.04, x, y, z + h), ...Array.from({ length: n }, (_, i) => { const d = (i - (n - 1) / 2) * 0.15; return cyl("pot5", 0.05, 0.15, x + (along === "x" ? d : 0), y + (along === "y" ? d : 0), z + h + 0.03, 8, 0.04); })];
/** A painted advert on a wall at y: its frame, a round sign, lines of lettering. `w` by `h`, from z on. */
export function advert(x: number, z: number, w: number, h: number, [ground, sign, ink]: readonly [string, string, string], y = -M): Primitive[] {
  const at = (role: string, dx: number, dz: number, a: number, b: number, deep: number) => box(role, a, 0.02, b, x + dx, y - deep, z + dz), r = Math.min(w, h) * 0.24;
  return [at("trim5", 0, 0, w, h, 0.004), at(ground, 0, 0.05, w - 0.1, h - 0.1, 0.012), rod([x, y - 0.012, z + h * 0.66], [x, y - 0.03, z + h * 0.66], r, r, sign, 16), rod([x, y - 0.03, z + h * 0.66], [x, y - 0.036, z + h * 0.66], r * 0.6, r * 0.6, ink, 14), at(ink, 0, h * 0.27, w * 0.72, h * 0.09, 0.02), at(sign, 0, h * 0.16, w * 0.5, h * 0.05, 0.02), at(ink, 0, h * 0.9, w * 0.56, h * 0.035, 0.02)];
}
/** How the joint sides of a house are finished: its stone line, its frames, its plinth, what is painted there, a window under the gable at this height. */
export interface Gable { line?: string; frame?: string; plinth?: string; ad?: readonly [string, string, string]; attic?: number }
/**
 * The wall of a joint, seen over a lower neighbour or where none stands: its lines and cornice go on, windows on each
 * floor, a rain pipe, and on every other one a painted advert in the middle. All flat, so that a neighbour fits against it.
 */
export const party = (part: string, floors: number, { line = "trim5B", frame = "trim5", plinth = "gran5B", ad, attic }: Gable = {}): Primitive[] => JOINS[part].flatMap((o, d) => {
  if (!o) return [];
  const y = -M, top = G + floors * F, painted = !!ad && d % 2 === 0, out: Primitive[] = [box(plinth, 2 * H, 0.05, 0.16, 0, y, 0), box(line, 2 * H + 0.02, 0.07, 0.07, 0, y, G - 0.06), ...Array.from({ length: floors - 1 }, (_, i) => box(line, 2 * H + 0.02, 0.04, 0.045, 0, y, G + (i + 1) * F - 0.03)), box("trim5", 2 * H + 0.06, 0.1, 0.09, 0, y, top - 0.03), ...Array.from({ length: 13 }, (_, i) => box(line, 0.06, 0.08, 0.05, -1.08 + i * 0.18, y, top - 0.08))];
  for (let i = 0; i <= floors; i++) for (const x of painted && i ? [-0.82, 0.82] : BAYS) out.push(...tall(x, i ? G + (i - 1) * F + 0.15 : 0.3, 0.23, i ? 0.5 : 0.52, (i * 2 + d + Math.round(x * 2)) % 5 === 0, frame, y));
  if (painted) { const n = Math.min(2, floors - 1); out.push(...advert(0, G + (floors - n) * F - F * 0.45, 0.98, n * F + F * 0.28, ad!)); }
  if (attic) out.push(...tall(0, attic, 0.24, 0.32, d % 2 === 1, frame, y));
  // the rain pipe with its collars
  out.push(cyl("iron5", 0.03, top - 0.1, 1.14, y - 0.03, 0.02, 7), ...Array.from({ length: floors + 1 }, (_, i) => box("iron5", 0.09, 0.05, 0.03, 1.14, y - 0.02, 0.5 + i * F)), box("iron5", 0.12, 0.08, 0.08, 1.14, y - 0.03, top - 0.18));
  return turned(out, d * Q);
});

/** A module of the five parts of a hall, each drawn by `draw`. */
export const joined5 = (draw: (part: string, rng: Rng) => Primitive[]): Model => ({ w: 3, d: 3, parts: Object.fromEntries(Object.keys(JOINS).map((p) => [p, (r: Rng) => draw(p, r)])) });
export const one5 = (w: number, d: number, draw: (rng: Rng) => Primitive[]): Model => ({ w, d, parts: { Lone: draw } });
export const BAYS = [-0.76, 0, 0.76];

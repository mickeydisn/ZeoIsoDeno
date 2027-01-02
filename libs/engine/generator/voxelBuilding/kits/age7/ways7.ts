/**
 * The ways and the small squares of age 7: plates of steel with a line of light at their rim, one accent a quarter.
 * The same shapes as the grounds of ages 5 and 6 (smoothGround): In, Wall, Corner, Line, End, Single, three drawings each. Pure.
 */
import { box, cyl, disc, type Model, type Plan, type Primitive, Q, round, slab, TAU, turned } from "../quarters/electricTools.ts";

/** The ways a tile goes on: 0 N, 1 E, 2 S, 3 W. */
const OPEN: Record<string, number[]> = { In: [0, 1, 2, 3], Wall: [0, 1, 3], Corner: [0, 1], Line: [0, 2], End: [0], Single: [] };

/** A tile's outline: up to the edge where it goes on, `g` from its middle elsewhere, round where two sides are closed. */
function plan(open: number[], g: number): Plan {
  const o = [0, 1, 2, 3].map((d) => open.includes(d)), at = (d: number) => o[d] ? 0.5 : g;
  return round([-at(3), at(1), -at(0), at(2)], [!o[0] && !o[1], !o[2] && !o[1], !o[2] && !o[3], !o[0] && !o[3]].map((c) => c ? g * 0.6 : 0), 0, 4);
}
/** What is let into the plate: a stud of light, a strip of the quarter's colour, two plates of steel. */
const INLAY: ((accent: string) => Primitive[])[] = [
  () => [cyl("hull7B", 0.13, 0.034, 0, 0, 0, 16), cyl("glow7", 0.07, 0.04, 0, 0, 0, 12)],
  (accent) => [box(accent, 0.1, 0.5, 0.034, 0, 0, 0)],
  () => [box("chr7", 0.32, 0.32, 0.034, -0.17, -0.17, 0), box("chr7", 0.32, 0.32, 0.034, 0.17, 0.17, 0)],
];
const ground = (accent: string): Model => ({ w: 1, d: 1, parts: Object.fromEntries(Object.entries(OPEN).flatMap(([shape, open]) => INLAY.map((inlay, v) => [`${shape}${"ABC"[v]}`, () => [
  slab("hull7B", plan(open, 0.48), 0, 0.012), slab("glow7", plan(open, 0.44), 0, 0.02), slab("pad7B", plan(open, 0.4), 0, 0.03), ...inlay(accent),
]]))) });

/** The ground of each quarter: homes, stores, works, knowledge. */
export const WAYS7: Record<"home7" | "store7" | "craft7" | "research7", Model> = { home7: ground("leafB"), store7: ground("haz7"), craft7: ground("hot7"), research7: ground("ind7") };

/** The paving of a place, 5 by 5: it fills it from edge to edge, rings of steel and light, rays of the quarter's colour. Flat: one walks on it. */
export function paving7(accent: string): Primitive[] {
  const out: Primitive[] = [["hull7B", 2.5, 0.012], ["glow7", 2.44, 0.018], ["pad7B", 2.39, 0.024], [accent, 1.86, 0.028], ["chr7", 1.78, 0.032]].map(([role, r, z]) => slab(role as string, disc(r as number, 0, 0, 40), 0, z as number));
  for (let i = 0; i < 16; i++) out.push(...turned(i % 4 ? [box("hull7B", 0.03, 0.5, 0.028, 0, -2.13, 0)] : [box(accent, 0.34, 0.5, 0.028, 0, -2.13, 0), box("chr7", 0.2, 0.5, 0.032, 0, -2.13, 0)], (i / 16) * TAU));
  // lamps let into the ground, between the rays
  for (let i = 0; i < 4; i++) out.push(...turned([cyl("hull7C", 0.12, 0.034, 0, -2.12, 0, 14), cyl("glow7", 0.075, 0.05, 0, -2.12, 0, 12)], (i + 0.5) * Q));
  return out;
}

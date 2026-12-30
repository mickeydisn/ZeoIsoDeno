/**
 * What stands on or before a house of age 6, redrawn (documents/refonte-ages/kits-age6.html): `lift6` a slender cage of
 * glass, its saucer no wider than two beds ask; `bistro6` with tables in the street, at the foot of the towers; and the
 * signal box with the bench where one rests. Same names, same tiles, same parts. Pure.
 */
import { HOMES6_ANNEXES } from "./annexes6.ts";
import { CRAFTS6_YARD } from "../../crafts/age6/crafts6Yard.ts";
import { box, cyl, type Model, one, type Primitive, Q, rock, type Rng, turned } from "../../quarters/electricTools.ts";
import { remap } from "../../quarters/redraw6Tools.ts";

const { lift6, lift6_top, bistro6 } = HOMES6_ANNEXES, STEM = -0.36;
/** The drawings of a model, each sent through `to`. */
const each = (m: Model, to: (prims: Primitive[]) => Primitive[]): Model => ({ ...m, ...(m.whole ? { whole: each(m.whole, to) } : {}), parts: Object.fromEntries(Object.entries(m.parts).map(([k, draw]) => [k, (rng: Rng) => to(draw(rng))])) });
/** The saucer shrinks to a cabin as it nears its height; the stem and the rails under it stay. */
const slim = (foot: number) => (prims: Primitive[]): Primitive[] => remap(prims, ([x, y, z]) => { const t = Math.min(1, Math.max(0, (z - foot - 1.9) / 0.5)), k = 1 - 0.38 * t; return [STEM + (x - STEM) * k, STEM + (y - STEM) * k, z]; });

/** The street of the bistro, along N at the wall y -1.2: a striped awning, three small tables and those who sit there, a slate. */
function street(): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < 12; i++) out.push(box(i % 2 ? "shell6C" : "cor6", 0.19, 0.29, 0.05, -1.045 + i * 0.19, -1.34, 0.98 - 0.02));
  out.push(box("cor6B", 2.28, 0.03, 0.07, 0, -1.48, 0.9));
  for (const [i, x] of [-0.8, 0, 0.8].entries()) {
    out.push(cyl("chr6", 0.02, 0.24, x, -1.36, 0.02, 6), cyl("shell6C", 0.12, 0.03, x, -1.36, 0.25, 12), cyl("cor6B", 0.022, 0.07, x + 0.04, -1.37, 0.28, 8));
    for (const s of [-1, 1]) { const sx = x + s * 0.21; out.push(cyl("wood6", 0.075, 0.15, sx, -1.35, 0.02, 8)); if ((i + s) % 2) out.push(cyl(["azu6", "och6", "min6"][i], 0.075, 0.26, sx, -1.35, 0.17, 8, 0.055), rock("ros6", sx, -1.35, 0.5, 0.065, 0.065, 0.07, () => 0.5, 0, 1)); }
  }
  return [...out, box("nav6B", 0.2, 0.05, 0.34, 0.42, -1.43, 0.03), box("wood6", 0.24, 0.03, 0.38, 0.42, -1.41, 0.02)];
}
/** On the free side of a crossing (3, west), which looks at us or is turned to. */
const laid = each(bistro6, (prims) => [...prims, ...turned(street(), 3 * Q)]);
/** Its own pictures start at the ground on the west tiles, where the tables are; elsewhere the house shows its own. */
const tables: Model = { ...laid, low: (part, i) => i % 3 ? bistro6.low?.(part, i) ?? 0 : 0 };

/** The signal box, and the bench of the one who rests between two rounds. */
const signal = (rng: Rng): Primitive[] => [...CRAFTS6_YARD.signal6.parts.Lone(rng), box("wood6", 0.16, 0.5, 0.04, -0.8, 0.2, 0.17), box("wood6B", 0.035, 0.5, 0.15, -0.72, 0.2, 0.23), box("chr6", 0.1, 0.4, 0.15, -0.8, 0.2, 0.02), cyl("azu6", 0.075, 0.27, -0.8, 0.1, 0.21, 8, 0.055), rock("ros6", -0.8, 0.1, 0.55, 0.065, 0.065, 0.07, () => 0.5, 0, 1)];

export const ANNEXES6_NEW: { home6: Record<string, Model>; craft6: Record<string, Model> } = { home6: { lift6: { ...lift6, ...(lift6.whole ? { whole: each(lift6.whole, slim(3)) } : {}) }, lift6_top: each(lift6_top, slim(0)), bistro6: tables }, craft6: { signal6: one(2, 2, signal) } };

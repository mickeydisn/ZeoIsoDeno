/**
 * Works, age 5: "Les manufactures": great halls under saw-tooth roofs, their corner pavilions of glass, a passage where the
 * rails go through, and the trades of steam about them, each made from its single building. The trades that join the
 * halls are in crafts5Heavy.ts, those that stand apart in crafts5Fine.ts, the court in crafts5Court.ts, the yard in crafts5Yard.ts. Pure.
 */
import { JOINS } from "./researchTools.ts";
import { bay, board, box, CRAFTS5_PALETTE, dressed, gateDoor, lantern, type Model, moved, pilasters, type Primitive, Q, sawtooth, turned, vent } from "./crafts5Tools.ts";
import { CRAFTS5_COURT, passage } from "./crafts5Court.ts";
import { CRAFTS5_FINE } from "./crafts5Fine.ts";
import { CRAFTS5_HEAVY } from "./crafts5Heavy.ts";
import { CRAFTS5_YARD } from "./crafts5Yard.ts";

export { CRAFTS5_PALETTE };

// ---------- the great hall that joins ----------
const H = 1.2, TOP = 1.62, M = 1.5;
/** A wall seen along N, its face at y = -H. */
function wall(x0: number, x1: number, way: boolean): Primitive[] {
  const w = x1 - x0, m = (x0 + x1) / 2;
  return moved([
    ...moved(pilasters(w, TOP, [-0.4 - m, 0.4 - m]), m, 0),
    ...(way ? [...gateDoor(0, 0.56, 0.98), ...board(0, 1.27, 0.62, 0.17)] : bay(0, 0.32, 0.54, 0.88, "lit4")), ...[-0.79, 0.79].flatMap((x) => bay(x, 0.32, 0.5, 0.88, x > 0 === way ? "pane5" : "lit4")),
  ], 0, -H);
}
/** A flat roof behind its parapet, a lantern of glass over it: where rows meet. */
function pavilion(open: boolean[]): Primitive[] {
  const out: Primitive[] = [box("tar5", 2 * H - 0.1, 2 * H - 0.1, 0.02, 0, 0, TOP), ...lantern(0, 0, TOP + 0.02, 1.35, 0.5, 0.62), ...vent(0.95, 0.95, TOP)];
  open.forEach((o, d) => {
    out.push(...turned(o ? [box("tar5", 2 * H, M - H + 0.06, 0.02, 0, -(M + H) / 2 + 0.03, TOP), ...[-1, 1].map((s) => box("cem", 0.12, M - H + 0.1, 0.12, s * (H - 0.04), -(M + H) / 2 + 0.05, TOP)), box("red5", 2 * H, 0.1, 0.14, 0, -M + 0.05, TOP)]
      : [box("red5", 2 * H, 0.12, 0.17, 0, -H + 0.06, TOP), box("cem", 2 * H + 0.08, 0.18, 0.06, 0, -H + 0.06, TOP + 0.17), ...[-1, 1].flatMap((s) => [box("red5B", 0.24, 0.24, 0.32, s * (H - 0.08), -H + 0.08, TOP), box("cem", 0.3, 0.3, 0.06, s * (H - 0.08), -H + 0.08, TOP + 0.32)])], d * Q));
  });
  return out;
}
function hall(part: string): Primitive[] {
  const open = JOINS[part], [n, e, s, w] = open, out: Primitive[] = [], y0 = n ? -M : -H, y1 = s ? M : H, x0 = w ? -M : -H, x1 = e ? M : H;
  out.push(box("red5", 2 * H, y1 - y0, TOP, 0, (y0 + y1) / 2, 0));
  if (e || w) out.push(box("red5", x1 - x0, 2 * H, TOP, (x0 + x1) / 2, 0, 0));
  out.push(...(e || w ? pavilion(open) : [...sawtooth(-H, H, y0, y1, TOP, 0.66, 3), ...vent(0.82, y1 - 0.36, TOP + 0.2)]));
  for (let d = 0; d < 4; d++) if (!open[d]) out.push(...turned(wall(open[(d + 3) % 4] ? -M : -H, open[(d + 1) % 4] ? M : H, d === (part === "Line" || part === "Fork" ? 3 : 0)), d * Q));
  return out;
}
const hall5: Model = dressed({ w: 3, d: 3, parts: Object.fromEntries(Object.keys(JOINS).map((p) => [p, () => hall(p)])) });

export const CRAFTS5: Record<string, Model> = { hall5, gate5: passage(hall5), ...CRAFTS5_HEAVY, ...CRAFTS5_FINE, ...CRAFTS5_COURT, ...CRAFTS5_YARD };

/**
 * Works, age 6: "La cité électrique": halls under shells of ivory enamel with ribs of copper, their ends all glass, the
 * current on their ridge. The trades that join them are in crafts6Join.ts, those that stand apart in crafts6Apart.ts, the
 * court and the yard in crafts6Yard.ts. Pure.
 */
import { CRAFTS6_APART } from "./crafts6Apart.ts";
import { CRAFTS6_HALLS, hall6 } from "./crafts6Halls.ts";
import { CRAFTS6_JOIN } from "./crafts6Join.ts";
import { CRAFTS6_TOWERS } from "./crafts6Towers.ts";
import { CRAFTS6_YARD } from "./crafts6Yard.ts";
import { archway, box, crate, type Model, type Primitive, Q, rod, ribbon, sheet, smoothGround, turned } from "./electricTools.ts";

/** The passage: a low arch to walk under, and over it two tubes of copper ribs, glass on the far side, open to north and west
 * so that the crates of colours inside can be seen. Cross braces on the portals, ribbon on every window. */
function through(): Primitive[] {
  const z = 1.2, out = [...archway(z, "shell6", "cop6"), box("cop6B", 2.46, 0.9, 0.1, 0, -1.06, 0), box("cop6B", 2.46, 0.9, 0.1, 0, 1.06, 0)];
  for (const s of [1, 3]) for (const t of [-1, 1]) out.push(...turned([box("glass6B", 0.66, 0.04, 0.72, t * 1.06, -1.2, 0.24), ...ribbon(t * 1.06 - 0.32, t * 1.06 + 0.32, -1.22, 0.25, 0.7, 0.21, 0.5, s + t), box("tea6", 0.82, 0.05, 0.07, t * 1.08, -1.21, 1.02)], s * Q));
  for (const x of [-1.1, 1.1]) for (const y of [-0.75, 0.75]) out.push(box("cop6", 0.12, 0.12, 2.6, x, y, z));
  // the two tubes: a floor of slab with crates of colours on it, ribs of copper round the near side, glass on the far side
  for (const zt of [2.3, 3.5]) {
    out.push(box("slab6C", 2.9, 0.62, 0.04, 0, 0, zt - 0.32));
    for (const [i, role] of ["crate5", "cor6", "tea6", "och6"].entries()) out.push(...crate(-1.05 + i * 0.7, 0, zt - 0.28, 0.3, 0.26, 0, role));
    // ribs on the near half (y < 0), glass on the far half (y > 0), both round the tube at radius 0.3
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; if (Math.cos(a) < -0.2) out.push(rod([-1.5, 0.3 * Math.cos(a), zt + 0.3 * Math.sin(a)], [1.5, 0.3 * Math.cos(a), zt + 0.3 * Math.sin(a)], 0.02, 0.02, "chr6", 4)); }
    for (let i = 0; i < 6; i++) { const a0 = -Math.PI / 2 + (i / 6) * Math.PI, a1 = a0 + Math.PI / 6; out.push(...[sheet("glass6", [[-1.5, 0.3 * Math.cos(a0), zt + 0.3 * Math.sin(a0)], [1.5, 0.3 * Math.cos(a0), zt + 0.3 * Math.sin(a0)], [1.5, 0.3 * Math.cos(a1), zt + 0.3 * Math.sin(a1)], [-1.5, 0.3 * Math.cos(a1), zt + 0.3 * Math.sin(a1)]], 0.02)].filter((q): q is Primitive => !!q)); }
    out.push(...ribbon(-1.4, 1.4, 0.0, zt + 0.02, 0.2, 0.3, 0.3, zt));
  }
  // cross braces on the two portals
  for (const x of [-1.1, 1.1]) out.push(rod([x, -0.75, 1.6], [x, 0.75, 2.4], 0.03, 0.03, "cop6", 4), rod([x, 0.75, 1.6], [x, -0.75, 2.4], 0.03, 0.03, "cop6", 4), rod([x, -0.75, 3.2], [x, 0.75, 3.8], 0.03, 0.03, "cop6", 4), rod([x, 0.75, 3.2], [x, -0.75, 3.8], 0.03, 0.03, "cop6", 4));
  return out;
}
export const CRAFTS6: Record<string, Model> = { hall6, gate6: { ...hall6, parts: { ...hall6.parts, Line: through } }, ...CRAFTS6_HALLS, ...CRAFTS6_JOIN, ...CRAFTS6_APART, ...CRAFTS6_TOWERS, ...CRAFTS6_YARD, ground6: smoothGround(["slab6", "slab6C", "slab6B"], "glow6") };

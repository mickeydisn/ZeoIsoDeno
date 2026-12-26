/**
 * Works, age 6: "La cité électrique": halls under shells of ivory enamel with ribs of copper, their ends all glass, the
 * current on their ridge. The trades that join them are in crafts6Join.ts, those that stand apart in crafts6Apart.ts, the
 * court and the yard in crafts6Yard.ts. Pure.
 */
import { CRAFTS6_APART } from "./crafts6Apart.ts";
import { CRAFTS6_JOIN } from "./crafts6Join.ts";
import { CRAFTS6_YARD } from "./crafts6Yard.ts";
import { archway, box, cable, fan, type HallLook, insulator, joined, layer, type Model, moved, type Primitive, Q, ribbon, shellHall, smoothGround, turned, vault } from "./electricTools.ts";

const LOOK: HallLook = {
  wall: 0.74, rise: 1.2, role: "shell6", rib: "cop6", stripe: "tea6", foot: "cop6B", door: "cop6",
  body: (part) => [...layer(part, "shell6", 0.1, 0.26, 0, 0), ...layer(part, "glass6B", 0.26, 0.62, -0.05, 0), ...layer(part, "shell6C", 0.62, 0.74, 0.02, 0)],
  front: (x0, x1, d, end) => [...ribbon(x0 + 0.06, x1 - 0.06, -1.16, 0.26, 0.36, 0.3, 0.4, d + 1), ...(end ? [-0.62, 0.62].flatMap((x) => moved(insulator(0, 0, 0, 0.8, "amb6"), x, -1.34)) : [-0.6, 0.6].map((x) => box("cop6", 0.1, 0.1, 0.74, x, -1.2, 0)))],
  ridge: (at) => [...[-0.6, 0.6].flatMap((b) => { const [x, y, z] = at(b, 1.95); return insulator(x, y, z, 0.9, "amb6"); }), ...cable(at(-9, 2.29), at(9, 2.29), 0.06)],
};
const hall6 = joined((part) => shellHall(part, LOOK));
/** The passage: the shell goes over an arch, on feet of glass. */
function through(): Primitive[] {
  const z = 1.2, out = [...archway(z, "shell6", "cop6"), box("cop6B", 2.46, 0.9, 0.1, 0, -1.06, 0), box("cop6B", 2.46, 0.9, 0.1, 0, 1.06, 0)];
  for (const s of [1, 3]) for (const t of [-1, 1]) out.push(...turned([box("glass6B", 0.66, 0.04, 0.72, t * 1.06, -1.2, 0.24), ...ribbon(t * 1.06 - 0.32, t * 1.06 + 0.32, -1.22, 0.25, 0.7, 0.21, 0.5, s + t), box("tea6", 0.82, 0.05, 0.07, t * 1.08, -1.21, 1.02)], s * Q));
  out.push(...vault({ half: 1.2, z, rise: 1.15, b0: -1.5, b1: 1.5, axis: "y", stripe: "tea6" }));
  for (const d of [0, 2]) out.push(...turned([box("shell6B", 2.4, 0.03, 0.4, 0, -1.49, 0.76), ...fan(1.2, z, 1.15, -1.5)], d * Q));
  for (const b of [-0.75, 0.75]) out.push(...insulator(0, b, z + 1.16, 0.9, "amb6"));
  return [...out, ...cable([0, -1.5, 2.7], [0, 1.5, 2.7], 0.06)];
}
export const CRAFTS6: Record<string, Model> = { hall6, gate6: { ...hall6, parts: { ...hall6.parts, Line: through } }, ...CRAFTS6_JOIN, ...CRAFTS6_APART, ...CRAFTS6_YARD, ground6: smoothGround(["slab6", "slab6C", "slab6B"], "glow6") };

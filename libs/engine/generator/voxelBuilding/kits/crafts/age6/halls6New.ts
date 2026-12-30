/**
 * The halls of the works of age 6 redrawn (documents/refonte-ages/kits-age6.html): `hall6` keeps its floors and gets the
 * shells its name promises, `hangar6` turns its corner under its own shell instead of a block of offices. Same names, same tiles, same parts. Pure.
 */
import { base, dressing, hangar6 as hangar, hall6 as hall, hull } from "./crafts6Halls.ts";
import { box, crate, curve, cyl, drawn, fan, layer, M, H, type Model, moved, type Primitive, Q, rod, type Rng, turned, vault } from "../../quarters/electricTools.ts";
import { without } from "../../quarters/redraw6Tools.ts";

/** A shell of ivory ribbed with copper across a roof at z: `half` deep each way, `w` to each side, glass at both ends. */
const shell = (y: number, z: number, half: number, rise: number, x0: number, x1: number): Primitive[] => moved([
  ...vault({ half, z, rise, b0: x0, b1: x1, axis: "x", role: "shell6", rib: "cop6", ribs: 4, stripe: "tea6" }),
  ...[[3, -x0], [1, x1]].flatMap(([d, off]) => turned(fan(half, z, rise, -off - 0.02, "glass6", 0, 5), d * Q)),
], 0, y);

// ---------- hall6 ----------
/** Over the line of halls, on its middle tile: a shell the pipes run into. */
const line = (rng: Rng): Primitive[] => [...without(hall.parts.Line(rng), (s) => Math.abs(s.y) < 0.36 && s.low > 3.38 && s.high < 4.1 && /^(glass6C|chr6|tea6|shell6C|cop6)$/.test(s.role) && !(s.role === "cop6" && s.high > 3.9)), ...shell(0, 3.38, 0.46, 0.85, -1.16, 1.16)];
/** At the end of a wing: the shell in place of the teeth of glass, beside the round control room. */
const end = (rng: Rng): Primitive[] => [...without(hall.parts.End(rng), (s) => s.low >= 3.69 && s.y < -0.4 && s.x < 0.27 && s.high < 4.3), ...shell(-0.83, 3.68, 0.31, 0.6, -1.05, 0.27)];
export const hall6: Model = { ...hall, parts: { ...hall.parts, End: end, Line: line } };

// ---------- hangar6 ----------
/** The bend: the two shells run into each other, each ends in its great fan of glass; the crane goes over the corner. */
function turn(): Primitive[] {
  const out: Primitive[] = [...base("Turn"), ...layer("Turn", "shell6", 1.6, 2.2), ...dressing("Turn", 1.6, 2.2, 1, 7), ...hull(-H, M, "y", [-1.16, -0.75, 0.75, 1.25]), ...hull(-H, M, "x", [-1.16, -0.75, 0.75, 1.25])];
  out.push(...fan(H, 2.2, 2.6, -H - 0.02), ...turned(fan(H, 2.2, 2.6, -H - 0.02), 3 * Q));
  // the bridge of the crane over the crossing: four legs on the ridges, its cab, its crate over the front
  for (const [x, y] of [[-0.85, 0], [0.85, 0]]) out.push(box("och6", 0.16, 0.16, 0.75, x, y, 4.86));
  out.push(box("och6B", 2.3, 0.26, 0.2, -0.2, 0, 5.55), box("och6", 0.42, 0.4, 0.28, 0.2, 0, 5.75), box("glow6", 0.3, 0.42, 0.12, 0.2, 0, 5.82), rod([-1.22, 0, 5.55], [-1.22, 0, 4.55], 0.02, 0.02, "chr6", 4), ...crate(-1.22, 0, 4.2, 0.34, 0.34));
  // the crown where the ridges meet
  return [...out, drawn("cop6", curve(0.3, 4.95, 0.16), "y", -0.3, 0.3), cyl("chr6", 0.16, 0.24, 0.55, 0.55, 4.5, 10), cyl("shell6C", 0.22, 0.06, 0.55, 0.55, 4.74, 10)];
}
export const hangar6: Model = { ...hangar, parts: { ...hangar.parts, Turn: turn } };

export const HALLS6_NEW: Record<string, Model> = { hall6, hangar6 };

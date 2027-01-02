/**
 * The halls of the works of age 6 redrawn (documents/refonte-ages/kits-age6.html): `hall6` keeps its floors and gets the
 * shells its name promises,  Same names, same tiles, same parts. Pure.
 */
import { hall6 as hall } from "./crafts6Halls.ts";
import { fan, type Model, moved, type Primitive, Q, type Rng, turned, vault } from "../../quarters/electricTools.ts";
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

export const HALLS6_NEW: Record<string, Model> = { hall6 };

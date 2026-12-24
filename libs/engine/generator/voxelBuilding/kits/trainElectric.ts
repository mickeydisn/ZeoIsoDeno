/**
 * The electric locomotive, drawn like the steam engine (trainEngine.ts): two half units coupled back to back, each a
 * timber-framed iron body with a slanted driving cab, louvres, riveted brass bands and a lamp. The front one
 * carries the pantograph that takes the current from the line. No chimney, no coal. A unit is two tiles long.
 */
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { rod } from "./camp.ts";
import { block } from "./forgedParts.ts";
import { box, cyl } from "./hameauOutils.ts";
import { along, buffers, cross, lantern, numberPlate, studs } from "./trainParts.ts";

/** The body of one unit, its cab toward +y. `pantograph`: the front unit takes the current. */
export function electricBody(pantograph: boolean): Primitive[] {
  const out: Primitive[] = [box("wSoot", 0.34, 1.8, 0.14, 0, -0.02, 0.24), box("wIron", 0.74, 1.84, 0.07, 0, -0.02, 0.38), ...buffers(0.92, 1, 0.4, 0.74, "wSage")];
  // the machine room: sage panels between timber posts, two bands of brass, the dark louvres
  out.push(box("wSage", 0.64, 1.2, 0.6, 0, -0.3, 0.45), box("wBrass", 0.66, 1.22, 0.035, 0, -0.3, 0.55), box("wRed", 0.66, 1.22, 0.07, 0, -0.3, 0.45));
  for (const s of [-1, 1]) {
    for (const y of [-0.9, -0.5, -0.1, 0.3]) out.push(box("wTimberB", 0.03, 0.05, 0.6, s * 0.325, y, 0.45));
    for (const y of [-0.7, -0.3, 0.1]) for (const z of [0.68, 0.75, 0.82, 0.89]) out.push(box("wSoot", 0.014, 0.26, 0.035, s * 0.325, y, z));
    out.push(...studs([s * 0.335, -0.88, 0.99], [s * 0.335, 0.28, 0.99], 8, "wBrass", 0.012), ...studs([s * 0.385, -0.88, 0.41], [s * 0.385, 0.86, 0.41], 10, "wIronHi", 0.014));
    // the hand rail and the step under the cab door
    out.push(along(s * 0.36, -0.9, 0.28, 0.63, 0.012, "wBrassHi", 5), box("wIron", 0.1, 0.16, 0.02, s * 0.36, 0.48, 0.18), box("wIronHi", 0.012, 0.012, 0.22, s * 0.4, 0.48, 0.18), ...numberPlate(s * 0.34, 0.45, 0.66, "9"));
  }
  // the cab: its windows all round, the slanted nose and the lamp
  out.push(box("wSage", 0.64, 0.38, 0.6, 0, 0.5, 0.45), box("wRed", 0.66, 0.4, 0.07, 0, 0.5, 0.45), box("wPit", 0.655, 0.24, 0.2, 0, 0.52, 0.76), box("wTimber", 0.66, 0.03, 0.24, 0, 0.52, 0.74));
  out.push(box("wSage", 0.62, 0.18, 0.3, 0, 0.78, 0.45), box("wRed", 0.63, 0.19, 0.07, 0, 0.78, 0.45), rod([-0.24, 0.86, 0.75], [-0.24, 0.69, 1.02], 0.02, 0.02, "wTimber", 5), rod([0.24, 0.86, 0.75], [0.24, 0.69, 1.02], 0.02, 0.02, "wTimber", 5));
  out.push(box("wPit", 0.44, 0.05, 0.22, 0, 0.73, 0.77), box("wBrass", 0.03, 0.06, 0.26, 0, 0.74, 0.75), ...lantern(0, 0.89, 0.62, 0.9));
  // the roof: a rounded cap of iron over the whole unit, the insulators of the line
  out.push(box("wIron", 0.7, 1.62, 0.04, 0, -0.14, 1.05), box("wPlate", 0.54, 1.52, 0.05, 0, -0.14, 1.09), box("wIronHi", 0.34, 1.4, 0.03, 0, -0.14, 1.14));
  for (const y of [-0.66, 0.1]) out.push(...block("wIron", 0.3, 0.24, 0.09, 0, y, 1.17, "wPlateHi"));
  out.push(cross(-0.28, 0.28, -0.99, 0.4, 0.035, "wSoot"), box("wSoot", 0.2, 0.09, 0.3, 0, -0.95, 0.5));
  if (pantograph) {
    for (const s of [-1, 1]) {
      out.push(cyl("wEnd", 0.035, 0.09, s * 0.16, -0.28, 1.16, 6), rod([s * 0.16, -0.28, 1.24], [s * 0.12, -0.6, 1.45], 0.016, 0.016, "wIronHi", 4), rod([s * 0.12, -0.6, 1.45], [s * 0.1, -0.28, 1.68], 0.014, 0.014, "wIronHi", 4));
    }
    out.push(cross(-0.34, 0.34, -0.28, 1.69, 0.022, "wCopper", 6), cross(-0.12, 0.12, -0.6, 1.45, 0.016, "wIron", 4));
    for (const s of [-1, 1]) out.push(rod([s * 0.34, -0.28, 1.69], [s * 0.4, -0.28, 1.63], 0.018, 0.018, "wCopper", 4));
  }
  return out;
}

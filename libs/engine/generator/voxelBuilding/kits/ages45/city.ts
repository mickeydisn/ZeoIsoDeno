/**
 * Age 4, the stone city: paper mill, bookbinder, sand washer and salt works (kit "ages"). One big object
 * tells each trade from above; the output pile grows with `fill`. All 3 x 3.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { tileRoof, timberHouse } from "../village/bourg.ts";
import { rock, rod } from "../camp/camp.ts";
import { barrel, box, cyl, ground, post, smoke, trestle } from "../drawing/hameauOutils.ts";
import { type AgePiece, stock, stoneBlock } from "../drawing/ageTools.ts";

/** Paper mill: a big round vat of white pulp, a screw press, white sheets drying on long racks. */
const papeterie: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 501)];
  out.push(...timberHouse(-1.4, -0.1, -1.35, -0.6, 0, 0.7), ...tileRoof(-0.75, -0.975, 0.7, 1.45, 0.95, 0.5, 5, 11));
  // the vat of pulp and its paddle
  out.push(cyl("wood", 0.55, 0.38, -0.65, 0.3, 0, 14), cyl("woodDark", 0.57, 0.06, -0.65, 0.3, 0.1, 14), cyl("paper", 0.47, 0.03, -0.65, 0.3, 0.38, 14));
  out.push(rod([-0.55, 0.2, 0.35], [-0.2, -0.15, 0.95], 0.04, 0.035, "polePale", 6), box("wood", 0.2, 0.07, 0.04, -0.6, 0.25, 0.4, -0.8));
  // the screw press
  for (const x of [0.25, 0.85]) out.push(box("woodDark", 0.1, 0.14, 1.1, x, -0.85, 0));
  out.push(box("woodDark", 0.8, 0.18, 0.14, 0.55, -0.85, 1.05), cyl("iron", 0.05, 0.65, 0.55, -0.85, 0.45, 8), rod([0.25, -0.85, 1.28], [0.85, -0.85, 1.28], 0.035, 0.035, "iron", 5));
  out.push(box("wood", 0.55, 0.42, 0.09, 0.55, -0.85, 0.38), box("paper", 0.46, 0.34, 0.14, 0.55, -0.85, 0.18), box("plank", 0.62, 0.48, 0.18, 0.55, -0.85, 0));
  // sheets drying: flat on two slanted racks, seen full from above
  for (const [y, z] of [[-0.15, 0.55], [0.35, 0.45]]) {
    out.push(post(0.1, y, z, 0.035), post(1.35, y, z, 0.035), rod([0.1, y, z], [1.35, y, z], 0.015, 0.015, "rope", 4));
    for (let i = 0; i < 4; i++) out.push(box("paper", 0.24, 0.3, 0.02, 0.27 + i * 0.3, y + 0.02, z - 0.06 + (rng() - 0.5) * 0.04, (rng() - 0.5) * 0.1, 0.45));
  }
  // the reams: the output
  out.push(...stock(fill, -0.05, 0.85, 4, 2, 0.34, 0.32, 3, 0.11, (x, y, z) => [box("paper", 0.28, 0.24, 0.085, x, y, z, rng() * 0.08), box("rope", 0.29, 0.03, 0.09, x, y, z)]));
  out.push(...barrel(-1.15, 1.0, 0.34, 0.16));
  return out;
};

/** Bookbinder: a giant open book on a table in front of the workshop, stacks of coloured books. */
const relieur: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 502)];
  out.push(...timberHouse(-1.3, 1.3, -1.35, -0.55, 0, 0.75), ...tileRoof(0, -0.95, 0.75, 2.7, 1.0, 0.6, 5, 12));
  out.push(box("woodDark", 0.34, 0.05, 0.5, -0.6, -0.52, 0), box("glass", 0.3, 0.05, 0.24, 0.55, -0.52, 0.3));
  // the open book: red cover, two pale halves, lines of writing, a ribbon
  for (const x of [-0.95, -0.05]) for (const y of [0.0, 0.55]) out.push(post(x, y, 0.4, 0.045));
  out.push(box("wood", 1.15, 0.8, 0.08, -0.5, 0.28, 0.4), box("bookRed", 1.08, 0.76, 0.06, -0.5, 0.28, 0.48));
  for (const s of [-1, 1]) {
    out.push(box("paper", 0.48, 0.66, 0.08, -0.5 + s * 0.25, 0.28, 0.54, 0, 0, s * 0.1));
    for (let i = 0; i < 5; i++) out.push(box("ink", 0.34, 0.028, 0.008, -0.5 + s * 0.26, 0.06 + i * 0.11, 0.645, 0, 0, s * 0.1));
  }
  out.push(box("bookRed", 0.05, 0.85, 0.02, -0.5, 0.33, 0.62));
  // piles of bound books: the output
  const covers = ["bookRed", "bookBlue", "bookGreen", "bookOchre"];
  out.push(...stock(fill, 0.45, 0.05, 3, 3, 0.36, 0.38, 3, 0.1, (x, y, z, i) => {
    const r = covers[(i * 3 + Math.floor(i / 3)) % 4], rz = (rng() - 0.5) * 0.3;
    return [box(r, 0.28, 0.32, 0.09, x, y, z, rz), box("paper", 0.27, 0.29, 0.06, x + 0.02, y, z + 0.015, rz)];
  }));
  // a stretched hide for the covers
  out.push(post(-1.3, 0.95, 0.5), post(-0.75, 1.2, 0.5), box("hide", 0.5, 0.04, 0.34, -1.02, 1.07, 0.14, 0.43));
  return out;
};

/** Sand washer: a long sloping sluice of water, a sieve, big heaps of yellow sand. */
const lavoirSable: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 503)];
  // the basin at the foot and the sluice
  out.push(...stoneBlock(-1.35, -0.15, 0.35, 1.25, 0.24), box("water", 1.02, 0.72, 0.03, -0.75, 0.8, 0.23));
  const a = Math.atan2(0.55, 1.5);
  out.push(box("plank", 0.5, 1.65, 0.05, -0.75, -0.3, 0.6, 0, -a));
  for (const x of [-1.02, -0.48]) out.push(box("woodDark", 0.07, 1.68, 0.16, x, -0.3, 0.6, 0, -a));
  out.push(box("waterHi", 0.36, 1.6, 0.02, -0.75, -0.3, 0.64, 0, -a));
  for (let i = 0; i < 5; i++) out.push(box("woodB", 0.46, 0.05, 0.05, -0.75, -0.9 + i * 0.3, 0.86 - i * 0.11));
  for (const [y, z] of [[-1.0, 0.86], [-0.25, 0.58]]) for (const x of [-1.0, -0.5]) out.push(post(x, y, z, 0.045));
  out.push(cyl("wood", 0.26, 0.45, -0.75, -1.2, 0.72, 10), cyl("water", 0.22, 0.02, -0.75, -1.2, 1.17, 10), post(-0.75, -1.2, 0.72, 0.09));
  // the round sieve on its trestle
  out.push(...trestle(0.35, -0.85, 0.5, 0.5), cyl("wood", 0.38, 0.12, 0.35, -0.85, 0.52, 12), cyl("sand", 0.31, 0.02, 0.35, -0.85, 0.64, 12));
  for (let i = -2; i <= 2; i++) out.push(box("woodDark", 0.66 - Math.abs(i) * 0.1, 0.018, 0.012, 0.35, -0.85 + i * 0.11, 0.655));
  // the heaps of clean sand: the output
  const heaps: [number, number, number][] = [[0.55, 0.1, 0.52], [0.95, 0.85, 0.46], [0.15, 0.95, 0.34]];
  heaps.forEach(([x, y, r], i) => {
    const k = Math.max(0, Math.min(1, fill * 3 - i));
    if (k <= 0) return;
    out.push({ shape: "lathe", sides: 11, role: "sand", pos: [x, y, 0], profile: [[r * (0.6 + 0.4 * k), 0], [r * 0.55 * k, r * 0.45 * k], [0, r * 0.75 * k]] });
  });
  out.push(rod([0.85, -0.45, 0], [1.2, -0.2, 0.7], 0.03, 0.025, "polePale", 5), box("iron", 0.2, 0.16, 0.04, 0.85, -0.45, 0.02, 0.6));
  for (let i = 0; i < 6; i++) out.push(rock("stone", 0.2 + rng() * 1.0, -0.35 + rng() * 0.2, 0.03, 0.07, 0.06, 0.04, rng, 0.2, 0));
  return out;
};

/** Salt works: square pans of brine with white crust, a steaming boiler, white cones of salt. */
const saunerie: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 504)];
  // four shallow pans
  [[-0.95, 0.15], [-0.2, 0.15], [-0.95, 0.9], [-0.2, 0.9]].forEach(([x, y], i) => {
    out.push(box("clayPale", 0.68, 0.68, 0.1, x, y, 0), box(i % 3 ? "brine" : "salt", 0.56, 0.56, 0.02, x, y, 0.1));
    for (let k = 0; k < 4; k++) out.push(rock("salt", x + (rng() - 0.5) * 0.42, y + (rng() - 0.5) * 0.42, 0.12, 0.08, 0.06, 0.025, rng, 0.2, 0));
  });
  // the boiling house: a brick hearth, a wide iron pan, steam
  out.push(box("brick", 1.0, 0.75, 0.34, -0.7, -0.85, 0), box("dark", 0.24, 0.04, 0.18, -0.7, -0.46, 0.04), box("ember", 0.16, 0.02, 0.07, -0.7, -0.44, 0.06));
  out.push(box("iron", 1.08, 0.82, 0.12, -0.7, -0.85, 0.34), box("salt", 0.92, 0.66, 0.02, -0.7, -0.85, 0.46), ...smoke(-0.85, -0.9, 0.7, 4, rng, 0.14));
  // the cones of white salt: the output
  out.push(...stock(fill, 0.55, -1.05, 2, 4, 0.5, 0.52, 1, 0, (x, y) => [{ shape: "lathe", sides: 10, role: "salt", pos: [x, y, 0], profile: [[0.23, 0], [0.2, 0.06], [0, 0.34]] } as Primitive]));
  out.push(rod([0.3, -0.2, 0.02], [0.3, 0.5, 0.05], 0.025, 0.025, "polePale", 5), box("wood", 0.3, 0.1, 0.05, 0.3, 0.52, 0.02));
  return out;
};

export const CITY: Record<string, AgePiece> = { papeterie, relieur, lavoir_sable: lavoirSable, saunerie };

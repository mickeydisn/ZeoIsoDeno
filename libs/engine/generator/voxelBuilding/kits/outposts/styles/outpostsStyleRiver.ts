/**
 * The style of the river camp: meadow and trodden paths, a woven hurdle for a fence, a gate of bent driftwood, a fishing
 * lookout on stilts (types only from outposts.ts: a value would make a cycle). Pure.
 */
import { box, cyl, flat, type Primitive, rock, rod, type Vec3 } from "../../homes/homesTools.ts";
import { dot, face, type P, range } from "../cut/outpostsCutShell.ts";
import type { OutpostStyle } from "../outposts.ts";

export const RIVER_PALETTE: Record<string, string> = {
  rvBark: "#75604a", rvBarkB: "#57463a", rvBarkC: "#927657", rvMoss: "#66713e", rvLeaf: "#566f3a", rvLeafB: "#3f5a31", rvWood: "#8f6b42",
  rvDrift: "#d3c6aa", rvDriftB: "#ab9b80", rvFlint: "#545c6a", rvFlintB: "#838e9b", rvFlintC: "#d0d6da", rvWater: "#4787a3", rvWaterB: "#7dbacb",
  rvFish: "#cbd8de", rvPink: "#d5755a", rvSoil: "#88a058", rvSoilB: "#7a924e", rvSoilC: "#9bb068", rvPath: "#a89670",
};

/** A hurdle: stakes and rods woven about them. */
const fence = (_rng: () => number, x0: number, x1: number): P => {
  const n = Math.max(1, Math.round((x1 - x0) / 0.24)), w = (x1 - x0) / n;
  return [...range(n).map((i) => rod([x0 + (i + 0.5) * w, 0, 0], [x0 + (i + 0.5) * w, 0, 0.42], 0.03, 0.024, "rvDriftB", 5)),
    ...[0.1, 0.19, 0.28].flatMap((z, j) => range(n).map((i) => rod([x0 + i * w, (i + j) % 2 ? 0.035 : -0.035, z], [x0 + (i + 1) * w, (i + j) % 2 ? -0.035 : 0.035, z], 0.028, 0.028, j % 2 ? "rvBarkC" : "rvWood", 5)))];
};
const STYLE: OutpostStyle = {
  turret() {
    const out: P = [];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod([i * 0.38, j * 0.38, 0], [i * 0.3, j * 0.3, 1.25], 0.045, 0.04, "rvDrift", 6));
    out.push(box("rvDriftB", 0.76, 0.76, 0.08, 0, 0, 1.15), ...[-1, 1].flatMap((i) => [-1, 1].map((j) => rod([i * 0.32, j * 0.32, 1.2], [i * 0.32, j * 0.32, 1.78], 0.028, 0.028, "rvWood", 5))), ...[-1, 1].map((k) => rod([k * 0.33, -0.33, 1.45], [k * 0.33, 0.33, 1.45], 0.022, 0.022, "rvWood", 4)), rod([-0.33, 0.33, 1.45], [0.33, 0.33, 1.45], 0.022, 0.022, "rvWood", 4),
      ...[-1, 1].flatMap((k) => face("rvBark", [[k * 0.46, -0.42, 1.74], [k * 0.46, 0.42, 1.74], [0, 0.42, 2.14], [0, -0.42, 2.14]], 0.05)), rod([0, -0.5, 2.16], [0, 0.5, 2.16], 0.035, 0.035, "rvDrift", 5), rod([0.2, -0.3, 1.25], [0.46, -0.46, 2.3], 0.014, 0.01, "rvDrift", 4),
      ...[-0.09, 0.09].map((d) => rod([d, -0.48, 0], [d, -0.36, 1.18], 0.018, 0.018, "rvWood", 5)), ...range(5).map((i) => rod([-0.09, -0.46 + i * 0.022, 0.2 + i * 0.2], [0.09, -0.46 + i * 0.022, 0.2 + i * 0.2], 0.012, 0.012, "rvWood", 4)));
    return out;
  },
  soil: "rvSoil",
  spots: ["rvSoilB", "rvSoil", "rvSoilC", "rvSoil"],
  open(rng, roll, spot) {
    if (roll < 0.1) return range(8).map(() => { const x = spot() * 0.35, y = spot() * 0.35; return rod([x, y, 0], [x + (rng() - 0.5) * 0.16, y, 0.14 + rng() * 0.16], 0.014, 0.004, "rvLeaf", 4); });
    if (roll < 0.16) return [rock("rvFlintB", spot() * 0.4, spot() * 0.4, 0.04, 0.11, 0.09, 0.06, rng, 0.25, 0), rock("rvFlintC", spot() * 0.4, spot() * 0.4, 0.03, 0.06, 0.05, 0.04, rng, 0.25, 0)];
    return roll < 0.23 ? range(5).map((i) => dot(i % 2 ? "rvDrift" : "rvPink", spot() * 0.6, spot() * 0.6, 0.05, 0.025)) : [];
  },
  way(rng, square, spot) {
    const out: Primitive[] = [box("rvPath", 1, 1, 0.01, 0, 0, 0.004)];
    out.push(...range(square ? 7 : 4).map((i) => flat(i % 2 ? "rvFlintC" : "rvDriftB", 0.035 + rng() * 0.035, 0.022 + i * 0.0002, 0.003, 7, spot() * 0.6, spot() * 0.6)));
    // tufts creeping into the trodden earth
    if (!square) out.push(flat("rvSoilB", 0.1, 0.028, 0.003, 7, spot() * 0.7, spot() * 0.7));
    return out;
  },
  fence,
  post: () => [rod([0, 0, 0], [0.03, 0, 0.62], 0.085, 0.06, "rvDrift", 7), rod([0.02, 0, 0.45], [0.17, 0, 0.66], 0.035, 0.012, "rvDrift", 5), cyl("rope", 0.09, 0.07, 0.01, 0, 0.26, 8)],
  gate(rng) {
    const out: P = [...fence(rng, -1, -0.72), ...fence(rng, 0.72, 1)];
    for (const s of [-1, 1]) {
      const pts: Vec3[] = [[s * 0.72, 0, 0], [s * 0.66, 0, 0.8], [s * 0.45, 0, 1.3], [s * 0.05, 0, 1.52], [-s * 0.3, 0, 1.74]];
      out.push(...pts.slice(1).map((b, i) => rod(pts[i], b, 0.11 - i * 0.022, 0.09 - i * 0.022, s < 0 ? "rvDrift" : "rvDriftB", 7)), rod(pts[1], [s * 0.98, 0, 1.12], 0.045, 0.012, "rvDrift", 5));
    }
    for (const x of [-0.34, -0.12, 0.12, 0.34]) out.push(rod([x, 0, 1.44 - Math.abs(x) * 0.3], [x, 0, 1.12], 0.008, 0.008, "rope", 4), rock(Math.abs(x) > 0.2 ? "rvPink" : "rvFish", x, 0, 1.02, 0.045, 0.028, 0.12, rng, 0.05, 1));
    return out;
  },
};

export const riverStyle = (_near?: OutpostStyle): OutpostStyle => STYLE;

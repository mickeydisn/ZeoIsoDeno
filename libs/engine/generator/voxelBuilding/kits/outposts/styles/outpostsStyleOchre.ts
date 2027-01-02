/**
 * The style of the ochre folk: red and yellow beaten earth, a fence of low stones and painted stakes, a gate of two
 * standing stones, a lookout of poles (types only from outposts.ts: a value would make a cycle). Pure.
 */
import { box, cyl, flat, type Primitive, rock, rod, type Rng } from "../../homes/homesTools.ts";
import { dot, face, type P, pennant, range } from "../cut/outpostsCutShell.ts";
import type { OutpostStyle } from "../outposts.ts";

export const OCHRE_PALETTE: Record<string, string> = {
  okRed: "#a84229", okRedB: "#80291a", okYel: "#bd8430", okYelB: "#e0ad45", okHide: "#b9855a", okHideB: "#96663d", okHideC: "#d6ad7a",
  okWood: "#80562f", okWoodB: "#573823", okStone: "#c3b49a", okStoneB: "#998a74", okWhite: "#f0e7d2", okSoil: "#c9975a", okSoilB: "#b98048", okSoilC: "#d8ab6c",
};

const stone = (x: number, y: number, z: number, rx: number, rz: number, rng: Rng, role = "okStone"): Primitive => rock(role, x, y, z + rz * 0.75, rx, rx * 0.8, rz, rng, 0.22, 1);
/** A low row of stones, a painted stake now and then. */
const fence = (rng: Rng, x0: number, x1: number): P => {
  const n = Math.max(1, Math.round((x1 - x0) / 0.22)), w = (x1 - x0) / n;
  return range(n).flatMap((i) => { const x = x0 + (i + 0.5) * w; return i % 4 === 2 ? [rod([x, 0, 0], [x + (rng() - 0.5) * 0.06, 0, 0.56], 0.04, 0.03, "okWood", 5), cyl("okRed", 0.045, 0.1, x, 0, 0.4, 6), dot("okYelB", x, 0, 0.58, 0.04)] : [stone(x, 0, 0, w * 0.62, 0.09 + rng() * 0.06, rng, i % 3 ? "okStone" : "okStoneB")]; });
};
const STYLE: OutpostStyle = {
  turret(rng) {
    const out: P = [];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod([i * 0.4, j * 0.4, 0], [i * 0.27, j * 0.27, 1.55], 0.05, 0.04, "okWood", 6), stone(i * 0.4, j * 0.4, 0, 0.1, 0.08, rng));
    for (const k of [-1, 1]) out.push(rod([-0.38, k * 0.38, 0.2], [0.3, k * 0.3, 1.15], 0.022, 0.022, "okWoodB", 4), rod([k * 0.38, -0.38, 0.2], [k * 0.3, 0.3, 1.15], 0.022, 0.022, "okWoodB", 4));
    out.push(box("okWood", 0.68, 0.68, 0.08, 0, 0, 1.45), ...[-1, 1].flatMap((k) => [rod([-0.33, k * 0.33, 1.85], [0.33, k * 0.33, 1.85], 0.025, 0.025, "okWoodB", 5), rod([k * 0.33, -0.33, 1.85], [k * 0.33, 0.33, 1.85], 0.025, 0.025, "okWoodB", 5)]),
      ...[-1, 1].flatMap((i) => [-1, 1].map((j) => rod([i * 0.33, j * 0.33, 1.5], [i * 0.33, j * 0.33, 1.88], 0.022, 0.022, "okWoodB", 4))), ...face("okRed", [[-0.3, -0.36, 1.84], [0.3, -0.36, 1.84], [0.22, -0.4, 1.2], [0, -0.4, 1.36], [-0.22, -0.4, 1.2]]), dot("okYelB", 0, -0.42, 1.62, 0.09), ...pennant(0, 0, 1.52, 1.0, "okWoodB", "okYel"));
    return out;
  },
  soil: "okSoil",
  spots: ["okSoilB", "okSoil", "okSoilC", "okSoil"],
  open(rng, roll, spot) {
    if (roll < 0.1) return [stone(spot() * 0.4, spot() * 0.4, 0, 0.13, 0.1, rng), stone(spot() * 0.4, spot() * 0.4, 0, 0.07, 0.06, rng, "okStoneB")];
    if (roll < 0.17) return range(7).map(() => { const x = spot() * 0.35, y = spot() * 0.35; return rod([x, y, 0], [x + (rng() - 0.5) * 0.16, y, 0.12 + rng() * 0.12], 0.014, 0.004, "okYelB", 4); });
    return roll < 0.24 ? [flat("okRed", 0.12 + rng() * 0.1, 0.012, 0.004, 9, spot() * 0.4, spot() * 0.4)] : [];
  },
  way(rng, square, spot) {
    const out: Primitive[] = [box("okSoilC", 1, 1, 0.01, 0, 0, 0.004)];
    // the square: beaten earth, a spill of powder now and then
    if (square) out.push(...rng() < 0.25 ? [flat("okRed", 0.08 + rng() * 0.2, 0.016, 0.004, 7, spot() * 0.6, spot() * 0.6)] : [flat("okSoil", 0.3 + rng() * 0.15, 0.016, 0.004, 9, spot() * 0.3, spot() * 0.3)]);
    else out.push(...range(3).map((i) => flat(i ? "okStone" : "okStoneB", 0.09 + rng() * 0.05, 0.016 + i * 0.0002, 0.004, 7, spot() * 0.6, spot() * 0.6)));
    return out;
  },
  fence,
  post: (rng) => [stone(0, 0, 0, 0.15, 0.36, rng), cyl("okRed", 0.14, 0.09, 0, 0, 0.36, 8), dot("okWhite", 0, -0.13, 0.55, 0.035)],
  gate(rng) {
    const out: P = [...fence(rng, -1, -0.82), ...fence(rng, 0.82, 1)];
    for (const s of [-1, 1]) out.push(stone(s * 0.68, 0, 0, 0.23, 0.72, rng), box("okRed", 0.3, 0.02, 0.1, s * 0.68, -0.2, 0.62), box("okYel", 0.26, 0.02, 0.06, s * 0.68, -0.2, 0.46), dot("okWhite", s * 0.68, -0.2, 0.9, 0.06));
    out.push(rod([-0.82, 0, 1.5], [0.82, 0, 1.56], 0.07, 0.06, "okWoodB", 7), ...face("okHideC", [[-0.26, -0.05, 1.5], [0.26, -0.05, 1.52], [0.2, -0.05, 1.1], [0, -0.05, 1.22], [-0.2, -0.05, 1.1]]), dot("okRed", 0, -0.09, 1.35, 0.09),
      ...[-1, 1].map((k) => rod([k * 0.5, 0, 1.54], [k * 0.66, 0, 1.86], 0.028, 0.016, "okWhite", 5)));
    return out;
  },
};

export const ochreStyle = (_near?: OutpostStyle): OutpostStyle => STYLE;

/**
 * The style of the cannery port: a paved quay, an iron fence on a brick foot, a gate under a painted board, a lamp on a
 * stone tower for a lookout (types only from outposts.ts: a value would make a cycle). Pure.
 */
import { box, cyl, flat, type Primitive, rod } from "../../homes/homesTools.ts";
import { dot, type P, range, ring } from "../cut/outpostsCutShell.ts";
import { crates, pipe } from "../outpostsLate.ts";
import type { OutpostStyle } from "../outposts.ts";

export const HARBOUR_PALETTE: Record<string, string> = {
  hbBrick: "#a14a38", hbBrickB: "#843a2d", hbBrickC: "#bb6148", hbTeal: "#4e8a84", hbTealB: "#3b6f6b", hbCream: "#e8dfc6", hbSlate: "#4f535c", hbSlateB: "#62666f",
  hbTile: "#a5552f", hbTileB: "#8c4527", hbGlass: "#cfe6e0", hbIron: "#34383d", hbIronB: "#646a70", hbStone: "#a9a69a", hbStoneB: "#8d8a80", hbWood: "#a37a4c",
  hbWoodB: "#77542f", hbWoodC: "#bf9a68", hbTin: "#c3c9cc", hbRed: "#c23f2e", hbSalt: "#f2f0ea", hbRope: "#c8ad77", hbNet: "#5d7470", hbWater: "#3f7f93",
  hbQuay: "#b3a58c", hbQuayB: "#9d9078", hbCopper: "#bd7440", hbLamp: "#ffd77a", hbCoal: "#2a282c",
};

/** The iron fence: spear bars on a low foot of brick. */
const fence = (_rng: () => number, x0: number, x1: number): P => {
  const len = x1 - x0, mid = (x0 + x1) / 2, n = Math.max(1, Math.round(len / 0.14));
  return [box("hbBrickB", len, 0.14, 0.14, mid, 0, 0), box("hbStone", len, 0.16, 0.035, mid, 0, 0.14), ...[0.3, 0.55].map((z) => rod([x0, 0, z], [x1, 0, z], 0.018, 0.018, "hbIron", 4)),
    ...range(n).flatMap((i) => { const x = x0 + (i + 0.5) * len / n; return [rod([x, 0, 0.17], [x, 0, 0.66], 0.016, 0.016, "hbIron", 4), cyl("hbIron", 0.035, 0.07, x, 0, 0.65, 4, 0.002)]; })];
};
/** A round lamp tower banded red and white. */
export const beaconTower = (x: number, y: number, z: number, k = 1): P => [
  ...range(4).map((i) => cyl(i % 2 ? "hbRed" : "hbCream", (0.27 - i * 0.03) * k, 0.3 * k, x, y, z + i * 0.3 * k, 12, (0.24 - i * 0.03) * k)),
  cyl("hbIron", 0.25 * k, 0.05 * k, x, y, z + 1.2 * k, 12), cyl("hbLamp", 0.14 * k, 0.24 * k, x, y, z + 1.25 * k, 8),
  ...range(8).map((i) => { const a = i / 8 * Math.PI * 2; return rod([x + Math.cos(a) * 0.16 * k, y + Math.sin(a) * 0.16 * k, z + 1.25 * k], [x + Math.cos(a) * 0.16 * k, y + Math.sin(a) * 0.16 * k, z + 1.5 * k], 0.01 * k, 0.01 * k, "hbIron", 4); }),
  cyl("hbRed", 0.2 * k, 0.2 * k, x, y, z + 1.49 * k, 12, 0.02), dot("brass", x, y, z + 1.72 * k, 0.035 * k),
];

const STYLE: OutpostStyle = {
  turret: () => [cyl("hbStoneB", 0.42, 0.16, 0, 0, 0, 8), cyl("hbStone", 0.34, 0.5, 0, 0, 0.16, 8, 0.3), box("hbIron", 0.14, 0.03, 0.26, 0, -0.32, 0.16), ...beaconTower(0, 0, 0.66, 1)],
  soil: "hbQuay",
  spots: ["hbQuayB", "hbQuay", "hbStoneB", "hbQuay"],
  open(rng, roll, spot) {
    if (roll < 0.07) return crates(spot() * 0.5, spot() * 0.5, "hbWood", "hbIron", rng);
    if (roll < 0.11) return [cyl("hbWoodB", 0.15, 0.32, spot() * 0.5, spot() * 0.5, 0, 9, 0.13)];
    return roll < 0.14 ? [ring("hbRope", 0.17, spot() * 0.4, spot() * 0.4, 0, 0.07, 10), ring("hbWoodB", 0.08, 0, 0, 0, 0.012, 8)] : [];
  },
  way(rng, square, spot) {
    const out: Primitive[] = [box("hbQuayB", 1, 1, 0.01, 0, 0, 0.004)];
    if (square) out.push(...range(4).map((i) => box(i % 3 ? "hbStone" : "hbStoneB", 0.46, 0.46, 0.012, ((i % 2) - 0.5) * 0.49, (Math.floor(i / 2) - 0.5) * 0.49, 0.012)));
    else out.push(...range(4).map((i) => box(i % 2 ? "hbWood" : "hbWoodC", 0.22, 0.9, 0.012, -0.36 + i * 0.24, spot() * 0.04, 0.014)), ...rng() < 0.2 ? [flat("hbSalt", 0.07, 0.03, 0.003, 7, spot(), spot())] : []);
    return out;
  },
  fence,
  post: () => [box("hbStone", 0.24, 0.24, 0.5, 0, 0, 0), box("hbStoneB", 0.29, 0.29, 0.07, 0, 0, 0.5), dot("hbIron", 0, 0, 0.66, 0.085)],
  gate(rng) {
    const out: P = [...fence(rng, -1, -0.82), ...fence(rng, 0.82, 1)];
    for (const x of [-0.68, 0.68]) out.push(box("hbBrick", 0.32, 0.32, 1.35, x, 0, 0), box("hbStone", 0.38, 0.38, 0.1, x, 0, 1.35), box("hbStone", 0.38, 0.38, 0.12, x, 0, 0), dot("hbLamp", x, 0, 1.57, 0.11));
    out.push(...pipe([[-0.55, 0, 1.15], [-0.3, 0, 1.55], [0.3, 0, 1.55], [0.55, 0, 1.15]], 0.028, "hbIron"), box("hbTeal", 0.7, 0.07, 0.3, 0, 0, 1.14), box("hbCream", 0.44, 0.02, 0.13, 0, -0.045, 1.22), dot("hbRed", 0, -0.07, 1.29, 0.055));
    return out;
  },
};

export const harbourStyle = (_near?: OutpostStyle): OutpostStyle => STYLE;

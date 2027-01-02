/**
 * The style of the wind cape: short coast grass and pale concrete, a low concrete and wire fence, a gate of two white
 * pylons, blue-white lamps, a small turbine for a lookout (types only from outposts.ts: a value would make a cycle). Pure.
 */
import { box, cyl, flat, type Primitive, rod, type Vec3 } from "../../homes/homesTools.ts";
import { dot, face, type P, range, ring } from "../cut/outpostsCutShell.ts";
import type { OutpostStyle } from "../outposts.ts";

export const CAPE_PALETTE: Record<string, string> = {
  cpWhite: "#eef1f2", cpWhiteB: "#d9dfe3", cpShade: "#c2cad0", cpSteel: "#8d99a3", cpSteelB: "#66727d", cpDark: "#2f363e", cpConc: "#bbb8ae", cpConcB: "#a5a299",
  cpGlass: "#b9d8d2", cpGlassB: "#94c0bb", cpLamp: "#d4ecff", cpPanel: "#263a5c", cpPanelB: "#3a5582", cpRed: "#d2472f", cpYellow: "#e8b43c", cpGreen: "#5ec48a",
  cpGrass: "#96a873", cpGrassB: "#83975f", cpSea: "#3f7c92", cpSeaB: "#74aebb", cpLeaf: "#4f8d4c", cpLeafB: "#6fa84f", cpSoil: "#7c6248", cpCopper: "#c27a42",
};

/** Three blades about a hub, in the plane that faces -y, `len` long. */
export const rotor = (x: number, y: number, z: number, len: number, turn = 0): P => [
  ...range(3).flatMap((i) => {
    const a = turn + i / 3 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = (r: number, w: number): Vec3 => [x + c * r - s * w, y, z + s * r + c * w];
    return [...face("cpWhite", [p(0.05, -len * 0.05), p(len * 0.25, -len * 0.08), p(len, -len * 0.02), p(len, len * 0.035), p(len * 0.25, len * 0.17)], 0.035),
      rod(p(len * 0.78, len * 0.02), p(len, len * 0.008), len * 0.055, len * 0.032, "cpRed", 4)];
  }),
  rod([x, y - 0.02, z], [x, y - len * 0.14, z], len * 0.085, len * 0.02, "cpSteel", 10),
];
export const turbine = (x: number, y: number, h: number, len: number, turn = 0.5): P => [
  cyl("cpConc", len * 0.2, 0.12, x, y, 0, 10), cyl("cpWhite", len * 0.1, h, x, y, 0, 10, len * 0.045),
  box("cpWhiteB", len * 0.17, len * 0.36, len * 0.14, x, y + len * 0.04, h), ...rotor(x, y - len * 0.17, h + len * 0.07, len, turn),
];
export const lamp = (x: number, y: number, h: number): P => [rod([x, y, 0], [x, y, h], 0.03, 0.022, "cpSteel", 6), dot("cpLamp", x, y, h + 0.05, 0.075), cyl("cpWhite", 0.095, 0.03, x, y, h + 0.11, 10)];

/** A low footing of concrete, thin posts and three wires. */
const fence = (_rng: () => number, x0: number, x1: number): P => {
  const len = x1 - x0, mid = (x0 + x1) / 2, n = Math.max(1, Math.round(len / 0.34));
  return [box("cpConc", len, 0.16, 0.16, mid, 0, 0), box("cpWhiteB", len, 0.18, 0.03, mid, 0, 0.16), ...[0.3, 0.41, 0.52].map((z) => rod([x0, 0, z], [x1, 0, z], 0.008, 0.008, "cpSteelB", 4)),
    ...range(n).map((i) => rod([x0 + (i + 0.5) * len / n, 0, 0.18], [x0 + (i + 0.5) * len / n, 0, 0.56], 0.022, 0.018, "cpSteel", 5))];
};
const STYLE: OutpostStyle = {
  turret: () => [...turbine(0, 0, 1.6, 0.48, 0.2), box("cpDark", 0.14, 0.03, 0.2, 0, -0.1, 0.12)],
  soil: "cpGrass",
  spots: ["cpGrassB", "cpGrass", "cpGrass", "cpConcB"],
  open(rng, roll, spot) {
    if (roll < 0.1) return range(7).map(() => { const x = spot() * 0.35, y = spot() * 0.35; return rod([x, y, 0], [x + 0.08 + (rng() - 0.5) * 0.08, y, 0.1 + rng() * 0.12], 0.014, 0.004, "cpGrassB", 4); });
    if (roll < 0.13) return [...lamp(spot() * 0.4, spot() * 0.4, 0.42)];
    return roll < 0.17 ? [dot("cpConcB", spot() * 0.4, spot() * 0.4, 0.05, 0.12, 0.08), dot("cpWhiteB", spot() * 0.4, spot() * 0.4, 0.03, 0.06)] : [];
  },
  way(rng, square, spot) {
    const out: Primitive[] = [box("cpConcB", 1, 1, 0.01, 0, 0, 0.004)];
    if (square) out.push(...range(4).map((i) => box("cpConc", 0.47, 0.47, 0.012, ((i % 2) - 0.5) * 0.49, (Math.floor(i / 2) - 0.5) * 0.49, 0.012)));
    else out.push(box("cpConc", 0.9, 0.42, 0.012, 0, -0.23, 0.012), box("cpConc", 0.9, 0.42, 0.012, 0, 0.23, 0.012), ...rng() < 0.25 ? [flat("cpGrassB", 0.09, 0.028, 0.003, 7, spot(), spot())] : []);
    return out;
  },
  fence,
  post: () => [box("cpConc", 0.24, 0.24, 0.5, 0, 0, 0), ring("cpSteel", 0.09, 0, 0, 0.5, 0.06, 8), dot("cpLamp", 0, 0, 0.66, 0.1)],
  gate(rng) {
    const out: P = [...fence(rng, -1, -0.82), ...fence(rng, 0.82, 1)];
    for (const x of [-0.68, 0.68]) out.push(box("cpConc", 0.34, 0.34, 0.2, x, 0, 0), cyl("cpWhite", 0.13, 1.4, x, 0, 0.2, 10, 0.07), dot("cpLamp", x, 0, 1.68, 0.11), ring("cpRed", 0.11, x, 0, 0.75, 0.1, 10));
    const at = (i: number): Vec3 => [-0.68 + i * 0.17, 0, 1.38 + Math.sin(i / 8 * Math.PI) * 0.3];
    out.push(...range(8).map((i) => rod(at(i), at(i + 1), 0.05, 0.05, "cpWhiteB", 6)), ...rotor(0, -0.05, 1.68, 0.36, 0.5));
    return out;
  },
};

export const capeStyle = (_near?: OutpostStyle): OutpostStyle => STYLE;

/** The cut buildings of the valley orchards (age 5): brick and timber press houses under slate, glazed fruit halls. Fronts to -y. Pure. */
import { box, cyl, type Primitive, rod, turned, type Vec3 } from "../../homes/homesTools.ts";
import { cone, dome, dot, F, face, H, type P, pennant, pyramid, range, ribs, shellOf, type Style } from "./outpostsCutShell.ts";
import type { CutBuilding, CutJoined, CutParts } from "../../drawing/cutKit.ts";

const SLATE = ["orSlate", "orSlate", "orSlateB", "orSlate"] as const, FRUIT = ["orRed", "orGold", "orRed", "orPear"] as const;

/** A heap of fruit, its top at about z + 0.1. */
export const heap = (x: number, y: number, z: number, role: string, n = 7, k = 1): P => range(n).map((i) => dot(role, x + Math.cos(i * 2.4) * 0.028 * i * k, y + Math.sin(i * 2.4) * 0.02 * i * k, z + (i === 0 ? 0.075 : 0.035) * k, 0.052 * k));
export const crate = (x: number, y: number, z: number, i = 0, k = 1): P => [box("orWood", 0.3 * k, 0.24 * k, 0.15 * k, x, y, z), box("orWoodB", 0.32 * k, 0.26 * k, 0.03, x, y, z + 0.06 * k), ...heap(x, y, z + 0.13 * k, FRUIT[i % 4], 8, k)];
export const barrel = (x: number, y: number, z = 0, k = 1): P => [cyl("orWood", 0.13 * k, 0.3 * k, x, y, z, 10), ...[0.06, 0.22].map((h) => cyl("iron", 0.14 * k, 0.025, x, y, z + h * k, 10)), cyl("orWoodB", 0.1 * k, 0.02, x, y, z + 0.3 * k, 10)];
/** A barrel on its side, its head to -y. */
export const cask = (x: number, y: number, z: number, r = 0.14): P => [rod([x, y - 0.18, z + r], [x, y + 0.18, z + r], r, r, "orWood", 10), ...[-0.12, 0.12].map((d) => rod([x, y + d - 0.015, z + r], [x, y + d + 0.015, z + r], r * 1.07, r * 1.07, "iron", 10)), rod([x, y - 0.19, z + r], [x, y - 0.18, z + r], r * 0.72, r * 0.72, "orWoodB", 10)];
/** A wheel in a plane across y. */
export function spokes(x: number, y: number, z: number, r: number, role: string, k = 0.035, n = 12): P {
  const at = (i: number): Vec3 => [x + Math.cos(i / n * Math.PI * 2) * r, y, z + Math.sin(i / n * Math.PI * 2) * r];
  return [...range(n).map((i) => rod(at(i), at(i + 1), k, k, role, 6)), ...range(n / 2).map((i) => rod(at(i), at(i + n / 2), k * 0.6, k * 0.6, "orWoodB", 4)), rod([x, y - 0.06, z], [x, y + 0.06, z], k * 2, k * 2, "iron", 8)];
}
/** A striped awning over a front, from x0 to x1. */
export const awning = (x0: number, x1: number, y: number, z: number, out = 0.34): P => range(Math.max(2, Math.round((x1 - x0) / 0.16))).flatMap((i, _, all) => {
  const w = (x1 - x0) / all.length, a = x0 + i * w;
  return face(i % 2 ? "orWhite" : "orAwn", [[a, y, z + 0.2], [a + w, y, z + 0.2], [a + w, y - out, z], [a, y - out, z]], 0.04);
});

const bricks = (mid: number, len: number, z0: number, z1: number): P => range(Math.round((z1 - z0) / 0.085)).flatMap((j) => range(Math.max(1, Math.round(len / 0.2))).map((i, _, all) =>
  box((i * 3 + j) % 4 ? "orBrick" : "orBrickB", len / all.length - 0.018, 0.025, 0.068, mid - len / 2 + (i + 0.5) * len / all.length, F - 0.005 - (j % 2) * 0.004, z0 + j * 0.085)));
const arch = (x: number, w: number, h: number, leaf: string): P => [box("orStone", w + 0.1, 0.04, h, x, F - 0.015, 0), rod([x, F, h], [x, F - 0.035, h], w / 2 + 0.05, w / 2 + 0.05, "orStone", 12),
  box(leaf, w, 0.04, h, x, F - 0.04, 0), rod([x, F - 0.02, h], [x, F - 0.062, h], w / 2, w / 2, leaf, 12), box("dark", 0.014, 0.012, h + w / 2 - 0.05, x, F - 0.066, 0.02)];
const sash = (x: number, z: number, w: number, h: number): P => [box("orStone", w + 0.1, 0.08, 0.06, x, F - 0.02, z - 0.06), box("orWhite", w + 0.07, 0.05, h + 0.07, x, F - 0.015, z - 0.035), box("orGlow", w, 0.03, h, x, F - 0.035, z), box("orWhite", 0.022, 0.02, h, x, F - 0.055, z), box("orWhite", w, 0.02, 0.022, x, F - 0.055, z + h / 2)];

const PRESS: Style = {
  h: 1.04, wall: "orPlaster", seam: "orWoodB", base: "orStone", post: "orWoodB", roof: SLATE, ridge: "orBrickB", rise: 0.8, profile: "pitch",
  skin: (mid, len, h) => [...bricks(mid, len, 0.02, 0.56), box("orWoodB", len, 0.07, 0.07, mid, F - 0.02, 0.57), box("orWoodB", len, 0.07, 0.07, mid, F - 0.02, h - 0.09),
    ...range(Math.max(1, Math.round(len / 0.34))).flatMap((i, _, all) => { const w = len / all.length, a = mid - len / 2 + i * w; return [box("orWoodB", 0.045, 0.035, h - 0.66, a + w / 2, F - 0.005, 0.63), rod([a, F - 0.015, 0.63], [a + w / 2, F - 0.015, h - 0.1], 0.022, 0.022, "orWoodB", 4)]; })],
  corner: (x, y, h) => [box("orStone", 0.32, 0.32, 0.18, x, y, 0), ...range(8).map((i) => box(i % 2 ? "orBrickB" : "orBrick", 0.24, 0.24, (h - 0.14) / 8 - 0.01, x, y, 0.16 + i * (h - 0.14) / 8))],
  eye: (h) => [rod([0, -H - 0.04, h + 0.26], [0, -H - 0.1, h + 0.26], 0.19, 0.19, "orWhite", 12), rod([0, -H - 0.1, h + 0.26], [0, -H - 0.11, h + 0.26], 0.13, 0.13, "orRed", 10), box("orLeaf", 0.1, 0.02, 0.06, 0.05, -H - 0.12, h + 0.38)],
  dress: (look, mid, len, h) => {
    if (look === "door") return arch(mid, 0.46, 0.46, "orDoor");
    if (look === "win") return [...sash(mid, 0.24, Math.min(0.3, len - 0.3), 0.26), ...sash(mid, 0.68, Math.min(0.24, len - 0.36), 0.2)];
    if (look === "tech") return [...cask(mid - 0.2, F - 0.22, 0), ...cask(mid + 0.11, F - 0.22, 0), ...cask(mid - 0.045, F - 0.22, 0.24, 0.12)];
    return [...sash(mid, 0.68, 0.22, 0.18), ...barrel(mid - 0.2, F - 0.15), ...crate(mid + 0.15, F - 0.16, 0, 1)];
  },
};
const GLASS: Style = {
  h: 0.78, wall: "orGlass", seam: "orWhite", base: "orBrick", post: "orWhite", roof: ["orGlass", "orGlassB", "orGlass", "orGlassB"], stripes: true, ridge: "orFrame", rise: 0.66, profile: "vault",
  skin: (mid, len, h) => [...bricks(mid, len, 0.02, 0.2), box("orStone", len, 0.09, 0.05, mid, F - 0.02, 0.2), box("orFrame", len, 0.05, 0.04, mid, F - 0.01, h - 0.2),
    ...range(Math.max(1, Math.round(len / 0.21)) + 1).map((i, _, all) => box("orWhite", 0.028, 0.035, h - 0.24, mid - len / 2 + i * len / (all.length - 1), F - 0.008, 0.24))],
  corner: (x, y, h) => [box("orBrickB", 0.3, 0.3, 0.24, x, y, 0), box("orFrame", 0.13, 0.13, h - 0.18, x, y, 0.24), dot("orWhite", x, y, h + 0.1, 0.08)],
  eye: (h) => range(5).map((i) => { const a = (i - 2) * 0.55; return rod([0, -H - 0.08, h + 0.04], [Math.sin(a) * 0.5, -H - 0.08, h + 0.04 + Math.cos(a) * 0.46], 0.018, 0.018, "orFrame", 4); }),
  dress: (look, mid, len) => {
    if (look === "door") return [...arch(mid, 0.44, 0.44, "orFrame"), ...[-1, 1].flatMap((k) => [cyl("orBrickB", 0.08, 0.14, mid + k * 0.36, F - 0.12, 0, 8, 0.1), dot("orLeaf", mid + k * 0.36, F - 0.12, 0.28, 0.13), ...heap(mid + k * 0.36, F - 0.2, 0.26, "orRed", 4)])];
    if (look === "win") return [...crate(mid - 0.16, F - 0.17, 0, 0, 0.9), ...crate(mid + 0.17, F - 0.17, 0, 2, 0.9)];
    if (look === "tech") return awning(mid - len / 2 + 0.03, mid + len / 2 - 0.03, F, 0.48);
    return [box("orWood", Math.min(0.6, len - 0.1), 0.22, 0.04, mid, F - 0.14, 0.2), ...[-1, 1].map((k) => box("orWoodB", 0.05, 0.2, 0.2, mid + k * 0.22, F - 0.14, 0)), ...[-0.18, 0, 0.18].flatMap((d, i) => heap(mid + d, F - 0.14, 0.23, FRUIT[i + 1], 6, 0.85))];
  },
};

const press = shellOf(PRESS), glass = shellOf(GLASS);
const chimney = (x: number, y: number, z: number): P => [box("orBrickB", 0.22, 0.22, 0.58, x, y, z), box("orStone", 0.29, 0.29, 0.06, x, y, z + 0.58), ...[-0.06, 0.06].map((d) => cyl("orBrick", 0.045, 0.12, x + d, y, z + 0.64, 7))];
/** A gabled dormer with its hoist, on both slopes. */
const lucarnes = (z: number): P => [-1, 1].flatMap((k) => [box("orPlaster", 0.4, 0.36, 0.32, k * 0.76, 0, z - 0.04), box("orGlow", 0.03, 0.18, 0.17, k * 0.965, 0, z + 0.06),
  ...[-1, 1].flatMap((j) => face("orSlateB", [[k * 0.52, j * 0.25, z + 0.26], [k * 1.03, j * 0.25, z + 0.26], [k * 1.03, 0, z + 0.46], [k * 0.52, 0, z + 0.46]], 0.045))]);
/** A long glazed lantern along the ridge. */
const lantern = (z: number): P => [box("orGlow", 0.34, 0.7, 0.18, 0, 0, z - 0.04), ...range(5).flatMap((i) => [-1, 1].map((k) => box("orWhite", 0.03, 0.03, 0.18, k * 0.175, -0.33 + i * 0.165, z - 0.04))),
  ...[-1, 1].flatMap((k) => face("orFrame", [[k * 0.26, -0.42, z + 0.12], [k * 0.26, 0.42, z + 0.12], [0, 0.42, z + 0.34], [0, -0.42, z + 0.34]], 0.04)), dot("orGold", 0, -0.4, z + 0.42, 0.05)];

const pressParts: CutParts = press.parts({
  rows: [["win", "tech"], ["door", "win"], ["plain", "win"]],
  row: (at) => at === 0 ? lucarnes(press.zr(0.76)) : at === 1 ? chimney(0.66, 0, press.zr(0.66) - 0.14) : chimney(-0.66, 0, press.zr(0.66) - 0.14),
  lone: () => [...chimney(0.7, 0.7, press.zr(0.7) - 0.14), ...lucarnes(press.zr(0.76))],
  end: () => chimney(0.66, 0.4, press.zr(0.66) - 0.14),
  knot: () => [box("orPlaster", 0.4, 0.4, 0.3, 0, 0, press.top - 0.14), ...pyramid(["orSlate", "orSlateB"], 0, 0, press.top + 0.14, 0.34, 0.4, "orBrickB"), dot("orGold", 0, 0, press.top + 0.6, 0.07)],
});
const glassParts: CutParts = glass.parts({
  rows: [["win", "tech"], ["door", "plain"], ["plain", "win"]],
  row: (at) => at === 1 ? lantern(glass.top) : [-0.5, 0.5].map((y) => dot("orFrame", 0, y, glass.top + 0.09, 0.07)),
  lone: () => lantern(glass.top),
  end: () => [],
  knot: () => [dome("orGlassB", 0, 0, glass.top - 0.14, 0.42, 0.42, 8), ...ribs("orFrame", 0, 0, glass.top - 0.14, 0.42, 0.42, 8), dot("orGold", 0, 0, glass.top + 0.36, 0.07)],
});

/** The press porch: the great screw press in its frame before the door. */
const porch = (): P => {
  const out: P = [...press.wing("door"), box("orStone", 1.1, 0.8, 0.1, -0.6, -1.7, 0), cyl("orWoodB", 0.36, 0.14, -0.6, -1.7, 0.1, 10), cyl("orWood", 0.3, 0.28, -0.6, -1.7, 0.24, 10), ...[0.28, 0.44].map((z) => cyl("iron", 0.31, 0.03, -0.6, -1.7, z, 10)), cyl("orPomace", 0.26, 0.05, -0.6, -1.7, 0.52, 10)];
  for (const x of [-1.1, -0.1]) out.push(box("orWoodB", 0.13, 0.13, 1.15, x, -1.7, 0));
  out.push(box("orWoodB", 1.16, 0.15, 0.14, -0.6, -1.7, 1.1), rod([-0.6, -1.7, 0.56], [-0.6, -1.7, 1.45], 0.045, 0.045, "iron", 8), cyl("orWood", 0.22, 0.09, -0.6, -1.7, 0.58, 10), rod([-1.0, -1.7, 1.36], [-0.2, -1.7, 1.36], 0.028, 0.028, "orWood", 6));
  return [...out, ...barrel(0.2, -1.8, 0, 1.2), ...cask(0.62, -1.5, 0, 0.18), ...crate(0.6, -1.95, 0, 0, 1.2), ...crate(1.0, -1.85, 0, 1, 1.2), ...crate(0.8, -1.9, 0.18, 3, 1.2)];
};
/** The oast in the angle: a round brick kiln, its tall slate cone and the white cowl. */
const oast = (): P => {
  const c = -1;
  return [...press.bend(), cyl("orStone", 0.53, 0.18, c, c, 0, 14), cyl("orBrick", 0.48, 1.5, c, c, 0.16, 14, 0.45), ...range(7).map((i) => cyl("orBrickB", 0.485 - i * 0.004, 0.035, c, c, 0.34 + i * 0.19, 14)),
    box("dark", 0.24, 0.06, 0.42, c, c - 0.46, 0), box("orGlow", 0.14, 0.06, 0.18, c, c - 0.44, 1.1), cyl("orStone", 0.52, 0.07, c, c, 1.66, 14), ...cone(SLATE, c, c, 1.73, 0.58, 1.05, 12, "orSlateB"),
    cyl("orWhite", 0.13, 0.22, c, c, 2.72, 8, 0.1), rod([c, c, 2.9], [c + 0.28, c - 0.28, 3.06], 0.09, 0.05, "orWhite", 6), rod([c, c, 2.92], [c, c, 3.22], 0.015, 0.012, "iron", 4), dot("orGold", c, c, 3.24, 0.05)];
};
/** The bell turret of the T, a clock on each face. */
const bell = (): P => {
  const z = press.top - 0.3;
  return [...press.fork(), box("orBrick", 0.66, 0.66, 0.7, 0, 0, z), box("orStone", 0.76, 0.76, 0.08, 0, 0, z + 0.68),
    ...range(4).flatMap((i) => turned([rod([0, -0.33, z + 0.45], [0, -0.36, z + 0.45], 0.17, 0.17, "orWhite", 12), box("dark", 0.02, 0.02, 0.12, 0, -0.372, z + 0.45), box("dark", 0.09, 0.02, 0.02, 0.035, -0.372, z + 0.45)], i * Math.PI / 2)),
    ...[-1, 1].flatMap((i) => [-1, 1].map((j) => box("orWhite", 0.08, 0.08, 0.46, i * 0.27, j * 0.27, z + 0.76))), cyl("orGold", 0.15, 0.2, 0, 0, z + 0.86, 10, 0.07), ...pyramid(["orSlate", "orSlateB"], 0, 0, z + 1.22, 0.42, 0.7, "orBrickB"), ...pennant(0, 0, z + 1.9, 0.32, "orWoodB", "orAwn")];
};
/** The fruit porch: stalls under striped awnings before the glass hall. */
const stalls = (): P => {
  const out: P = [...glass.wing("door")];
  for (const x of [-0.85, 0.85]) {
    out.push(...[-0.36, 0.36].flatMap((d) => [box("orWhite", 0.05, 0.05, 0.76, x + d, -1.9, 0)]), ...awning(x - 0.46, x + 0.46, -1.48, 0.66, 0.55), box("orWood", 0.8, 0.4, 0.06, x, -1.72, 0.26), box("orWoodB", 0.7, 0.3, 0.26, x, -1.72, 0),
      ...[-0.24, 0, 0.24].flatMap((d, i) => heap(x + d, -1.74, 0.33, FRUIT[x < 0 ? i : i + 1], 9)));
  }
  return [...out, ...crate(-0.2, -2.05, 0, 1, 1.1), ...crate(0.2, -2.1, 0, 0, 1.1)];
};
/** The rotunda in the angle: a round glasshouse under its ribbed dome. */
const rotunda = (): P => {
  const c = -1;
  return [...glass.bend(), cyl("orBrick", 0.58, 0.26, c, c, 0, 14), cyl("orStone", 0.6, 0.05, c, c, 0.26, 14), cyl("orGlass", 0.52, 0.7, c, c, 0.3, 14), ...range(14).map((i) => rod([c + Math.cos(i * 0.449) * 0.53, c + Math.sin(i * 0.449) * 0.53, 0.3], [c + Math.cos(i * 0.449) * 0.53, c + Math.sin(i * 0.449) * 0.53, 1.0], 0.02, 0.02, "orWhite", 4)),
    cyl("orFrame", 0.59, 0.08, c, c, 0.98, 14), dome("orGlassB", c, c, 1.06, 0.55, 0.6, 14), ...ribs("orFrame", c, c, 1.06, 0.55, 0.6, 8), cyl("orFrame", 0.1, 0.16, c, c, 1.62, 8), dot("orGold", c, c, 1.86, 0.08)];
};
/** The cupola of the T: a glazed drum and its dome above the ridges. */
const cupola = (): P => {
  const z = glass.top - 0.25;
  return [...glass.fork(), cyl("orWhite", 0.52, 0.18, 0, 0, z, 10), cyl("orGlass", 0.45, 0.46, 0, 0, z + 0.18, 10), ...range(10).map((i) => rod([Math.cos(i * 0.628) * 0.46, Math.sin(i * 0.628) * 0.46, z + 0.18], [Math.cos(i * 0.628) * 0.46, Math.sin(i * 0.628) * 0.46, z + 0.64], 0.025, 0.025, "orWhite", 4)),
    cyl("orFrame", 0.53, 0.08, 0, 0, z + 0.64, 10), dome("orGlassB", 0, 0, z + 0.72, 0.48, 0.5, 10), ...ribs("orFrame", 0, 0, z + 0.72, 0.48, 0.5, 10), rod([0, 0, z + 1.2], [0, 0, z + 1.5], 0.022, 0.015, "orFrame", 5), dot("orGold", 0, 0, z + 1.52, 0.08)];
};

export const ORCHARD_CUT: { ruins: Record<string, CutBuilding>; names: Record<string, string>; own: Record<string, CutParts>; joined: CutJoined } = {
  ruins: {
    presshouse: { kind: "orpress", head: "orporch", bend: "oroast", fork: "orbell", name: "La maison du pressoir", looks: ["aux lucarnes", "à la cheminée", "à la cheminée d’angle"] },
    fruithall: { kind: "orglass", head: "orstalls", bend: "orrotunda", fork: "orcupola", name: "La halle aux fruits", looks: ["aux épis", "au lanterneau", "aux épis"] },
  },
  names: { orpress: "Maison du pressoir", orporch: "Porche du pressoir", oroast: "Touraille ronde", orbell: "Tour à l’horloge", orglass: "Halle vitrée", orstalls: "Étals de fruits", orrotunda: "Rotonde vitrée", orcupola: "Coupole vitrée" },
  own: { orpress: pressParts, orglass: glassParts },
  joined: { orporch: { Head: porch }, oroast: { Turn: oast }, orbell: { Fork: bell }, orstalls: { Head: stalls }, orrotunda: { Turn: rotunda }, orcupola: { Fork: cupola } },
};

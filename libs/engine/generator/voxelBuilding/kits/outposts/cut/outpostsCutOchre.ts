/**
 * The ochre folk (age 1) as cut shapes: the hide lodge (hides stretched sagging over a timber frame, painted bands, the
 * poles crossing at the ridge) and the grinding shed (red earth walls on stones, a roof of yellow hides). Ends, rows,
 * bends and Ts as the shell lays them (outpostsCutShell.ts, cutKit.ts). Fronts to -y. Pure.
 */
import { box, cyl, rock, rod, type Vec3 } from "../../homes/homesTools.ts";
import { dot, F, face, H, type P, pennant, range, shellOf, type Style } from "./outpostsCutShell.ts";
import type { CutBuilding, CutJoined, CutParts } from "../../drawing/cutKit.ts";

const rng = () => 0.5;
const pot = (x: number, y: number, z: number, k = 1, fill = "okRed"): P => [cyl("okHideB", 0.1 * k, 0.17 * k, x, y, z, 9, 0.14 * k), cyl(fill, 0.11 * k, 0.04 * k, x, y, z + 0.16 * k, 9, 0.06 * k)];
const stone = (x: number, y: number, z: number, rx: number, rz: number, role = "okStone"): P => [rock(role, x, y, z + rz * 0.8, rx, rx * 0.8, rz, rng, 0.2, 1)];
/** A hide pegged on a frame of poles, facing -y. */
const stretched = (x: number, y: number, z: number, w: number, h: number, role = "okHide"): P => [
  ...[-1, 1].map((k) => rod([x + k * w * 0.62, y, 0], [x + k * w * 0.58, y, z + h + 0.12], 0.026, 0.022, "okWood", 5)),
  rod([x - w * 0.66, y, z + h + 0.05], [x + w * 0.66, y, z + h + 0.05], 0.02, 0.02, "okWood", 5), rod([x - w * 0.66, y, z - 0.05], [x + w * 0.66, y, z - 0.05], 0.02, 0.02, "okWood", 5),
  ...face(role, [[x - w / 2, y - 0.02, z], [x, y - 0.02, z + 0.07], [x + w / 2, y - 0.02, z], [x + w * 0.4, y - 0.02, z + h / 2], [x + w / 2, y - 0.02, z + h], [x, y - 0.02, z + h - 0.06], [x - w / 2, y - 0.02, z + h], [x - w * 0.4, y - 0.02, z + h / 2]]),
  dot("okRed", x, y - 0.04, z + h * 0.55, w * 0.13),
];
/** A doorway: two heavy posts, a hide drawn back, a painted lintel. */
const door = (x: number, w: number, h: number): P => [box("dark", w, 0.04, h, x, F - 0.005, 0), ...[-1, 1].map((k) => rod([x + k * (w / 2 + 0.05), F - 0.05, 0], [x + k * (w / 2 + 0.05), F - 0.05, h + 0.16], 0.065, 0.055, "okWoodB", 7)),
  ...face("okHideC", [[x - w / 2, F - 0.05, h], [x, F - 0.05, h], [x - w / 2, F - 0.05, 0.08]]), box("okRed", w + 0.24, 0.1, 0.09, x, F - 0.06, h), ...range(3).map((i) => dot("okYelB", x - w * 0.3 + i * w * 0.3, F - 0.12, h + 0.045, 0.03))];
const window = (x: number, w: number): P => [box("okWoodB", w + 0.09, 0.045, 0.27, x, F - 0.01, 0.24), box("flameB", w, 0.03, 0.18, x, F - 0.028, 0.29), box("okWoodB", 0.025, 0.02, 0.18, x, F - 0.048, 0.29), box("okYel", w + 0.14, 0.1, 0.035, x, F - 0.05, 0.21)];
/** A row of painted hands and beasts along a wall. */
const painted = (mid: number, len: number, z: number, role: string): P => range(Math.max(1, Math.round(len / 0.3))).flatMap((i, _, all) => {
  const x = mid - len / 2 + (i + 0.5) * len / all.length;
  return i % 2 ? [dot(role, x, F - 0.012, z + 0.03, 0.045, 0.05), ...[-1, 0, 1].map((k) => box(role, 0.018, 0.012, 0.07, x + k * 0.028, F - 0.014, z + 0.07))] : [box(role, 0.15, 0.012, 0.06, x, F - 0.012, z + 0.05), box(role, 0.02, 0.012, 0.06, x - 0.06, F - 0.012, z), box(role, 0.02, 0.012, 0.06, x + 0.06, F - 0.012, z), box(role, 0.04, 0.012, 0.07, x + 0.09, F - 0.012, z + 0.09)];
});

// ---------- the two shells ----------

const LODGE: Style = {
  h: 0.68, wall: "okHide", seam: "okWoodB", base: "okStoneB", post: "okWoodB", roof: ["okHideC", "okHide", "okHideB", "okHide", "okRed"], stripes: true, ridge: "okWoodB", rise: 0.84, profile: "sag",
  skin: (mid, len, h) => [...range(Math.max(1, Math.round(len / 0.34))).map((i, _, all) => rod([mid - len / 2 + (i + 0.5) * len / all.length, F, 0], [mid - len / 2 + (i + 0.5) * len / all.length + 0.04, F, h], 0.028, 0.028, "okWood", 5)), box("okRed", len, 0.015, 0.09, mid, F - 0.002, h - 0.17)],
  corner: (x, y, h) => [rod([x, y, 0], [x * 1.04, y * 1.04, h + 0.3], 0.1, 0.07, "okWood", 7), cyl("rope", 0.11, 0.07, x * 1.02, y * 1.02, h - 0.05, 8), ...stone(x * 1.1, y * 1.1, 0, 0.14, 0.1)],
  eye: (h, top) => [...[-1, 1].map((k) => rod([k * 0.55, -H - 0.09, h], [-k * 0.22, -H - 0.09, top + 0.34], 0.035, 0.025, "okWood", 6)), dot("okRed", 0, -H - 0.08, h + 0.3, 0.15, 0.15), dot("okYelB", 0, -H - 0.13, h + 0.3, 0.07, 0.07)],
  dress: (look, mid, len, h) => {
    if (look === "door") return door(mid, 0.44, 0.52);
    if (look === "win") return window(mid, Math.min(0.28, len - 0.4));
    if (look === "tech") return stretched(mid, F - 0.14, 0.14, Math.min(0.56, len - 0.25), 0.46, "okHideC");
    return [...painted(mid, len - 0.2, h - 0.46, "okRedB"), ...pot(mid - 0.2, F - 0.14, 0), ...pot(mid + 0.12, F - 0.13, 0, 0.8, "okYel")];
  },
};
const SHED: Style = {
  h: 0.86, wall: "okRed", seam: "okRedB", base: "okStone", post: "okWoodB", roof: ["okYel", "okHideB", "okYel", "okHide"], stripes: false, ridge: "okWoodB", rise: 0.62, profile: "pitch",
  skin: (mid, len) => range(Math.max(1, Math.round(len / 0.24))).flatMap((i, _, all) => stone(mid - len / 2 + (i + 0.5) * len / all.length, F + 0.02, 0, len / all.length / 2, 0.09 + (i % 2) * 0.03, i % 3 ? "okStone" : "okStoneB")),
  corner: (x, y, h) => [...stone(x, y, 0, 0.2, 0.2), ...stone(x, y, 0.28, 0.17, 0.17, "okStoneB"), rod([x, y, 0.5], [x, y, h + 0.18], 0.08, 0.065, "okWoodB", 7), dot("okYelB", x, y, h + 0.21, 0.07, 0.05)],
  eye: (h) => [box("dark", 0.46, 0.02, 0.2, 0, -H - 0.06, h + 0.06), ...[-0.15, 0, 0.15].map((x) => rod([x, -H - 0.08, h + 0.06], [x, -H - 0.08, h + 0.26], 0.018, 0.018, "okWood", 4)), box("okWhite", 1.2, 0.02, 0.045, 0, -H - 0.07, h + 0.01)],
  dress: (look, mid, len, h) => {
    if (look === "door") return door(mid, 0.46, 0.6);
    if (look === "win") return window(mid, Math.min(0.3, len - 0.4));
    if (look === "tech") return [box("okWood", 0.7, 0.2, 0.04, mid, F - 0.11, 0.42), ...[-1, 1].map((k) => box("okWoodB", 0.05, 0.16, 0.42, mid + k * 0.31, F - 0.11, 0)), ...pot(mid - 0.22, F - 0.12, 0.46, 0.7), ...pot(mid, F - 0.12, 0.46, 0.7, "okYelB"), ...pot(mid + 0.22, F - 0.12, 0.46, 0.7, "okWhite"), ...stone(mid, F - 0.14, 0, 0.16, 0.08)];
    return [...painted(mid, len - 0.2, h - 0.34, "okWhite"), ...pot(mid - 0.12, F - 0.14, 0, 1.3), ...stone(mid + 0.2, F - 0.14, 0, 0.13, 0.09)];
  },
};
const lodge = shellOf(LODGE), shed = shellOf(SHED);

/** Poles crossing over the ridge. */
const cross = (y: number, z: number): P => [-1, 1].map((k) => rod([k * 0.2, y, z - 0.18], [-k * 0.28, y, z + 0.34], 0.034, 0.022, "okWood", 5));
/** A smoke hole: a low collar of poles, its soot and a wisp. */
const vent = (y: number, z: number): P => [box("okWoodB", 0.34, 0.34, 0.14, 0, y, z - 0.05), box("dark", 0.24, 0.24, 0.02, 0, y, z + 0.09), ...range(3).map((i) => rock("steamB", 0.07 * i, y + 0.04 * i, z + 0.24 + i * 0.17, 0.07 + i * 0.025, 0.07 + i * 0.025, 0.055 + i * 0.02, rng, 0.1, 1))];
const ROWS = [["win", "tech"], ["door", "plain"], ["plain", "win"]] as const;
const lodgeParts: CutParts = lodge.parts({
  rows: ROWS,
  row: (at) => at === 0 ? cross(0, lodge.top) : at === 1 ? vent(0, lodge.top) : [...cross(-0.4, lodge.top), ...cross(0.4, lodge.top)],
  lone: () => [...cross(-0.55, lodge.top), ...cross(0.55, lodge.top), ...vent(0, lodge.top)],
  end: () => [...cross(-1.2, lodge.top), ...cross(0.2, lodge.top)],
  knot: () => [...cross(0, lodge.top), ...pennant(0, 0, lodge.top, 0.55, "okWood", "okRed")],
});
const shedParts: CutParts = shed.parts({
  rows: [["tech", "win"], ["door", "tech"], ["plain", "win"]],
  row: (at) => at === 0 ? vent(0, shed.top) : at === 1 ? stone(0.55, 0, shed.zr(0.55) - 0.06, 0.17, 0.09) : [],
  lone: () => [...vent(0.3, shed.top), ...stone(-0.55, -0.3, shed.zr(0.55) - 0.06, 0.17, 0.09)],
  end: () => vent(0, shed.top),
  knot: () => vent(0, shed.top + 0.02),
});

// ---------- the joined: porch, drying tower, mast; pot yard, kiln, crag ----------

/** The end of a wing: the painted porch, a great hide on poles over the door, two standing stones. */
function porch(): P {
  const z = lodge.top, out: P = [...lodge.wing()];
  for (const k of [-1, 1]) out.push(rod([k * 0.72, -1.44, 0], [k * 0.66, -1.44, 1.05], 0.05, 0.04, "okWoodB", 6), ...stone(k * 1.08, -1.34, 0, 0.2, 0.55, "okStone"), box("okRed", 0.2, 0.02, 0.09, k * 1.08, -1.52, 0.42), dot("okWhite", k * 1.08, -1.52, 0.66, 0.05));
  out.push(...face("okRed", [[-0.78, -1.5, 1.0], [0.78, -1.5, 1.0], [0.86, -1.1, 1.22], [-0.86, -1.1, 1.22]], 0.05), ...range(5).flatMap((i) => [dot("okYelB", -0.5 + i * 0.25, -1.34, 1.13, 0.06, 0.02)]), ...cross(-1.18, z + 0.05), ...pot(-0.42, -1.4, 0, 1.4), ...pot(0.44, -1.4, 0, 1.2, "okYel"));
  return out;
}
/** The bend: the drying tower, hides hung at two heights, whole in the corner tile. */
function rack(): P {
  const c = -1, out: P = [...lodge.bend()], at = (i: number, j: number, z: number): Vec3 => [c + i * (0.44 - z * 0.08), c + j * (0.44 - z * 0.08), z];
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod(at(i, j, 0), at(i, j, 2.5), 0.06, 0.035, "okWood", 6));
  for (const z of [1.0, 1.7, 2.3]) for (const k of [-1, 1]) out.push(rod(at(-1, k, z), at(1, k, z), 0.028, 0.028, "okWoodB", 5), rod(at(k, -1, z), at(k, 1, z), 0.028, 0.028, "okWoodB", 5));
  for (const [z, role] of [[0.34, "okHideC"], [1.06, "okRed"], [1.76, "okHide"]] as const) out.push(...face(role, [at(-0.8, -1, z + 0.62), at(0.8, -1, z + 0.62), [c + 0.24, c - 0.42, z + 0.08], [c - 0.24, c - 0.42, z + 0.08]]), ...face(role, [at(-1, 0.8, z + 0.62), at(-1, -0.8, z + 0.62), [c - 0.42, c - 0.22, z + 0.12], [c - 0.42, c + 0.22, z + 0.12]]));
  out.push(box("okWoodB", 0.55, 0.55, 0.06, c, c, 2.32), ...pennant(c, c, 2.38, 0.55, "okWoodB", "okYel"));
  return out;
}
/** The T: the clan mast, a bundle of poles with its hides and antlers. */
function mast(): P {
  const z = lodge.top - 0.25, out: P = [...lodge.fork()];
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) out.push(rod([x * 0.42, y * 0.42, z], [-x * 0.14, -y * 0.14, z + 1.8], 0.055, 0.035, "okWood", 6));
  out.push(cyl("rope", 0.13, 0.14, 0, 0, z + 1.28, 9), rod([0, 0, z + 1.2], [0, 0, z + 2.7], 0.05, 0.035, "okWoodB", 6), rod([-0.5, 0, z + 2.35], [0.5, 0, z + 2.35], 0.035, 0.035, "okWood", 5),
    ...face("okRed", [[-0.4, -0.03, z + 2.33], [0.4, -0.03, z + 2.33], [0.32, -0.03, z + 1.7], [0, -0.03, z + 1.9], [-0.32, -0.03, z + 1.7]]), dot("okYelB", 0, -0.06, z + 2.08, 0.12, 0.12),
    ...[-1, 1].flatMap((k) => [rod([0, 0, z + 2.68], [k * 0.34, 0, z + 2.95], 0.028, 0.018, "okWhite", 5), rod([k * 0.2, 0, z + 2.84], [k * 0.18, 0, z + 3.06], 0.018, 0.01, "okWhite", 4)]));
  return out;
}
/** The end of a wing: the yard of pots, ochre heaps under a lean roof of hides. */
function potYard(): P {
  const out: P = [...shed.wing("plain")];
  for (const k of [-1, 1]) out.push(rod([k * 1.02, -1.45, 0], [k * 1.02, -1.45, 0.72], 0.055, 0.045, "okWoodB", 6));
  out.push(...face("okHide", [[-1.14, -1.49, 0.7], [1.14, -1.49, 0.7], [1.14, -1.14, 0.94], [-1.14, -1.14, 0.94]], 0.05), ...[-0.55, 0, 0.55].map((x, i) => rock(i % 2 ? "okYel" : "okRed", x, -1.34, 0.08, 0.24, 0.16, 0.2, rng, 0.2, 1)), ...pot(-0.88, -1.38, 0, 1.2, "okWhite"), ...pot(0.88, -1.38, 0, 1.2, "okRed"), ...vent(-0.3, shed.top));
  return out;
}
/** The bend: the roasting kiln, a square oven of stones and its flue, whole in the corner tile. */
function kiln(): P {
  const c = -1, out: P = [...shed.bend()];
  for (const [i, w, h] of [[0, 0.9, 0.5], [1, 0.72, 0.45], [2, 0.52, 0.4]] as const) out.push(box(i % 2 ? "okStoneB" : "okStone", w, w, h, c, c, i * 0.47), box("okRedB", w + 0.03, w + 0.03, 0.05, c, c, i * 0.47 + h - 0.03));
  out.push(box("dark", 0.34, 0.05, 0.3, c, c - 0.45, 0.04), box("flame", 0.24, 0.03, 0.16, c, c - 0.475, 0.05), box("flameB", 0.12, 0.02, 0.09, c, c - 0.49, 0.05), box("dark", 0.05, 0.34, 0.3, c - 0.45, c, 0.04), box("flame", 0.03, 0.22, 0.15, c - 0.475, c, 0.05),
    box("okRed", 0.28, 0.28, 0.9, c, c, 1.32), box("okStone", 0.36, 0.36, 0.08, c, c, 2.2), ...range(3).map((i) => rock(i % 2 ? "steam" : "steamB", c + 0.08 * i, c + 0.05 * i, 2.4 + i * 0.2, 0.1 + i * 0.035, 0.1 + i * 0.035, 0.08 + i * 0.025, rng, 0.1, 1)));
  return out;
}
/** The T: the crag of red rock the shed was built about, standing over the roofs. */
function crag(): P {
  const out: P = [...shed.fork()], z = shed.top - 0.3;
  for (const [x, y, dz, r, h, role] of [[0, 0, 0, 0.46, 0.85, "okRed"], [-0.14, 0.1, 0.75, 0.32, 0.7, "okRedB"], [0.22, -0.12, 0.45, 0.24, 0.55, "okYel"], [0.02, 0, 1.45, 0.2, 0.5, "okRed"]] as const) out.push(rock(role, x, y, z + dz + h * 0.5, r, r * 0.85, h * 0.62, () => 0.5, 0.25, 1));
  out.push(...pennant(0.02, 0, z + 2.1, 0.45, "okWood", "okYel"));
  return out;
}

export const OCHRE_CUT: { ruins: Record<string, CutBuilding>; names: Record<string, string>; own: Record<string, CutParts>; joined: CutJoined } = {
  ruins: {
    ochrelodge: { kind: "okhide", head: "okporch", bend: "okrack", fork: "okmast", name: "La maison des peaux", looks: ["aux perches", "à la fumée", "aux deux croisées"] },
    ochregrind: { kind: "okshed", head: "okpots", bend: "okkiln", fork: "okcrag", name: "L’atelier des broyeurs", looks: ["à la fumée", "à la pierre", "nu"] },
  },
  names: { okhide: "Maison des peaux", okporch: "Auvent peint", okrack: "Tour aux peaux", okmast: "Mât du clan", okshed: "Atelier des broyeurs", okpots: "Réserve d’ocre", okkiln: "Four à ocre", okcrag: "Roche rouge" },
  own: { okhide: lodgeParts, okshed: shedParts },
  joined: { okporch: { Head: porch }, okrack: { Turn: rack }, okmast: { Fork: mast }, okpots: { Head: potYard }, okkiln: { Turn: kiln }, okcrag: { Fork: crag } },
};

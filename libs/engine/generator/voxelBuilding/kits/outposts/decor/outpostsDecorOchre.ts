/**
 * The courts and ornaments of the ochre folk (age 1): the painted rock face, the pits, the grinding stones, the hides and
 * the standing stones. About the middle of their tiles, fronts to -y. Pure.
 */
import { box, cyl, flat, type Primitive, rock, rod, type Rng, type Vec3 } from "../../homes/homesTools.ts";
import { dot, face, type P, range } from "../cut/outpostsCutShell.ts";
import type { Decor } from "../outpostsDecor.ts";

const TAU = Math.PI * 2, even = () => 0.5;
const boulder = (role: string, x: number, y: number, z: number, rx: number, ry: number, rz: number, rng: Rng): Primitive => rock(role, x, y, z + rz * 0.75, rx, ry, rz, rng, 0.22, 1);
const patch = (role: string, x: number, y: number, r: number, i = 0): Primitive => flat(role, r, 0.008 + i * 0.0004, 0.006, 11, x, y, i);
const heap = (role: string, x: number, y: number, r: number, h: number): P => [cyl(role, r, h, x, y, 0, 11, 0.02), patch(role, x, y, r * 1.2, 3)];
const jar = (x: number, y: number, fill: string, k = 1): P => [cyl("okHideB", 0.1 * k, 0.18 * k, x, y, 0, 9, 0.14 * k), cyl(fill, 0.11 * k, 0.05 * k, x, y, 0.17 * k, 9, 0.05 * k)];
/** A standing stone, painted bands on it. */
const menhir = (x: number, y: number, h: number, r: number, rng: Rng, mark = "okRed"): P => [rock("okStone", x, y, h * 0.46, r, r * 0.75, h * 0.56, rng, 0.14, 1), box(mark, r * 1.25, 0.02, 0.09, x, y - r * 0.76, h * 0.55), dot("okWhite", x, y - r * 0.76, h * 0.78, r * 0.25)];
/** A hide on its frame, facing -y. */
const hide = (x: number, y: number, w: number, h: number, role: string): P => [...[-1, 1].map((k) => rod([x + k * w * 0.6, y + 0.14, 0], [x + k * w * 0.56, y - 0.04, h + 0.2], 0.03, 0.025, "okWood", 5)), rod([x - w * 0.66, y - 0.02, h + 0.12], [x + w * 0.66, y - 0.02, h + 0.12], 0.022, 0.022, "okWood", 5),
  ...face(role, [[x - w / 2, y - 0.03, 0.14], [x, y - 0.03, 0.24], [x + w / 2, y - 0.03, 0.14], [x + w * 0.36, y - 0.03, h * 0.6], [x + w / 2, y - 0.03, h + 0.08], [x, y - 0.03, h - 0.02], [x - w / 2, y - 0.03, h + 0.08], [x - w * 0.36, y - 0.03, h * 0.6]])];
/** A beast painted on a wall at y: body, legs, horns. */
const beast = (x: number, y: number, z: number, k: number, role: string): P => [
  ...face(role, [[x - 0.26 * k, y, z + 0.06 * k], [x + 0.1 * k, y, z], [x + 0.26 * k, y, z + 0.14 * k], [x + 0.14 * k, y, z + 0.26 * k], [x - 0.2 * k, y, z + 0.2 * k]], 0.02),
  ...[-0.2, -0.1, 0.06, 0.16].map((d) => rod([x + d * k, y, z + 0.05 * k], [x + (d - 0.04) * k, y, z - 0.16 * k], 0.022 * k, 0.014 * k, role, 4)),
  rod([x + 0.2 * k, y, z + 0.18 * k], [x + 0.36 * k, y, z + 0.28 * k], 0.045 * k, 0.03 * k, role, 5), rod([x + 0.35 * k, y, z + 0.28 * k], [x + 0.3 * k, y, z + 0.44 * k], 0.02 * k, 0.008, role, 4), rod([x + 0.36 * k, y, z + 0.28 * k], [x + 0.48 * k, y, z + 0.4 * k], 0.02 * k, 0.008, role, 4),
];

/** The great painted rock: a wall of pale stone, taller than the roofs, its beasts, suns and hands. */
const wall = (rng: Rng): P => {
  const out: P = [patch("okSoilB", 0, -0.4, 1.1)];
  for (const [x, w, h] of [[-1.14, 0.56, 1.9], [-0.58, 0.62, 2.65], [0.07, 0.68, 3.0], [0.68, 0.62, 2.4], [1.2, 0.5, 1.65]]) out.push(box("okStone", w, 0.5, h - 0.12, x, 0.45, 0), rock("okStoneB", x, 0.48, h - 0.14, w * 0.6, 0.32, 0.22, rng, 0.25, 1));
  const y = 0.17;
  out.push(box("okRed", 2.7, 0.02, 0.2, 0, y + 0.02, 0.1), box("okYel", 2.7, 0.02, 0.09, 0, y + 0.01, 0.3));
  out.push(...beast(-0.52, y, 1.55, 1.75, "okRed"), ...beast(0.55, y, 0.85, 1.55, "okRedB"), ...beast(-0.86, y, 0.65, 1.0, "okYel"), dot("okYelB", 0.36, y, 2.3, 0.21, 0.21), dot("okRed", 0.36, y - 0.02, 2.3, 0.1, 0.1), ...range(10).map((i) => rod([0.36 + Math.cos(i / 10 * TAU) * 0.27, y, 2.3 + Math.sin(i / 10 * TAU) * 0.27], [0.36 + Math.cos(i / 10 * TAU) * 0.42, y, 2.3 + Math.sin(i / 10 * TAU) * 0.42], 0.028, 0.014, "okRed", 4)));
  for (const [x, z] of [[-0.05, 0.42], [0.22, 0.3], [-0.3, 0.28], [1.0, 0.36], [-1.14, 0.95]]) out.push(dot("okRedB", x, y, z, 0.055, 0.06), ...[-2, -1, 0, 1, 2].map((k) => box("okRedB", 0.018, 0.012, 0.09, x + k * 0.026, y - 0.005, z + 0.04 - Math.abs(k) * 0.012)));
  out.push(...menhir(-1.2, -0.45, 0.9, 0.2, rng), ...menhir(1.22, -0.5, 0.75, 0.18, rng, "okYel"), ...heap("okRed", -0.66, -0.55, 0.24, 0.24), ...heap("okYel", -0.3, -0.75, 0.19, 0.18), ...jar(0.45, -0.5, "okRed", 1.2), ...jar(0.75, -0.7, "okWhite"), rod([0.1, -0.35, 0.05], [0.45, -0.2, 0.55], 0.018, 0.018, "okWood", 5), boulder("okStoneB", 0.05, -1.0, 0, 0.18, 0.15, 0.1, rng));
  return out;
};
const fire = (rng: Rng): P => {
  const out: P = [patch("okSoilB", 0, 0, 0.9), ...range(9).map((i) => boulder("okStoneB", Math.cos(i / 9 * TAU) * 0.34, Math.sin(i / 9 * TAU) * 0.34, 0, 0.09, 0.09, 0.07, rng)), ...range(3).map((i) => rod([Math.cos(i * 2.1) * 0.26, Math.sin(i * 2.1) * 0.26, 0.04], [-Math.cos(i * 2.1) * 0.08, -Math.sin(i * 2.1) * 0.08, 0.18], 0.045, 0.035, "okWoodB", 6)), cyl("flame", 0.15, 0.4, 0, 0, 0.08, 7, 0.01), cyl("flameB", 0.08, 0.26, 0.02, -0.04, 0.1, 6, 0.01)];
  for (const [x, y, a] of [[-0.68, 0.05, 1.57], [0.68, 0.1, 1.57], [0, 0.72, 0]] as const) out.push(rod([x - Math.cos(a) * 0.3, y - Math.sin(a) * 0.3, 0.11], [x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3, 0.11], 0.1, 0.1, "okWood", 7));
  return out;
};
/** The pits: red and yellow earth dug in steps, a ladder, picks. */
const pit = (rng: Rng): P => {
  const out: P = [patch("okSoilB", 0, 0, 0.95), patch("okRed", -0.3, 0.2, 0.55, 1), patch("okRedB", -0.3, 0.2, 0.34, 2), patch("okYelB", 0.42, -0.34, 0.4, 3), patch("okYel", 0.42, -0.34, 0.24, 4)];
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; out.push(boulder(i % 3 ? "okRed" : "okStone", -0.3 + Math.cos(a) * 0.55, 0.2 + Math.sin(a) * 0.55, 0, 0.12, 0.11, a > 0.3 && a < 2.8 ? 0.15 : 0.07, rng)); }
  out.push(...heap("okRed", 0.55, 0.5, 0.34, 0.45), ...heap("okYel", -0.6, -0.6, 0.27, 0.34), rod([-0.5, -0.1, 0.02], [-0.6, 0.45, 0.52], 0.022, 0.022, "okWood", 5), rod([-0.3, -0.1, 0.02], [-0.4, 0.45, 0.52], 0.022, 0.022, "okWood", 5), rod([0.2, -0.75, 0.04], [0.66, -0.66, 0.28], 0.022, 0.022, "okWood", 5), rod([0.62, -0.76, 0.3], [0.72, -0.54, 0.24], 0.035, 0.012, "okStoneB", 4));
  return out;
};
/** The grinding stones: wide querns with their powder, mullers, jars. */
const grind = (rng: Rng): P => {
  const out: P = [patch("okSoilB", 0, 0, 0.92)];
  for (const [x, y, c] of [[-0.45, 0.3, "okRed"], [0.45, 0.35, "okYel"], [0.05, -0.4, "okRedB"]] as const) out.push(cyl("okStone", 0.3, 0.19, x, y, 0, 11, 0.27), cyl("okStoneB", 0.22, 0.02, x, y, 0.19, 11), cyl(c, 0.17, 0.03, x, y, 0.2, 11), boulder("okStoneB", x + 0.06, y - 0.03, 0.2, 0.1, 0.07, 0.07, rng), patch(c, x + 0.28, y - 0.24, 0.15, 5));
  out.push(...jar(-0.68, -0.4, "okRed", 1.3), ...jar(-0.42, -0.68, "okWhite"), ...jar(0.66, -0.4, "okYelB", 1.2), ...jar(0.0, 0.7, "okRedB"));
  return out;
};
const hides = (): P => [...hide(-0.95, 0, 0.66, 0.78, "okHideC"), ...hide(0.02, 0, 0.7, 0.9, "okRed"), ...hide(0.98, 0, 0.62, 0.72, "okHide"), dot("okYelB", 0.02, -0.06, 0.55, 0.11), dot("okRedB", -0.95, -0.06, 0.48, 0.09)];
/** A circle's arc of standing stones about a flat one. */
const stones = (rng: Rng): P => [patch("okSoilB", 0, 0, 0.9), ...menhir(-1.1, -0.15, 0.95, 0.19, rng, "okYel"), ...menhir(-0.62, 0.55, 1.3, 0.22, rng), ...menhir(0.05, 0.68, 1.6, 0.25, rng, "okWhite"), ...menhir(0.72, 0.5, 1.2, 0.22, rng), ...menhir(1.15, -0.2, 0.85, 0.19, rng, "okYel"), box("okStoneB", 0.74, 0.42, 0.2, 0, -0.3, 0, 0.12), patch("okRed", 0.3, -0.75, 0.2, 2), ...jar(-0.2, -0.32, "okRed", 0.8).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.2] as Vec3 }))];
const timber = (): P => [...range(9).map((i) => { const k = i < 4 ? 0 : i < 7 ? 1 : 2, j = i - [0, 4, 7][k]; const y = -0.36 + j * 0.24 + k * 0.12; return rod([-0.78 + (j % 2) * 0.08, y, 0.11 + k * 0.19], [0.66 + (k % 2) * 0.1, y, 0.11 + k * 0.19], 0.11, 0.11, i % 2 ? "okWood" : "okWoodB", 7); }), ...range(9).map((i) => { const k = i < 4 ? 0 : i < 7 ? 1 : 2, j = i - [0, 4, 7][k]; return dot("okHideC", -0.8 + (j % 2) * 0.08, -0.36 + j * 0.24 + k * 0.12, 0.11 + k * 0.19, 0.035, 0.075); }),
  ...[-0.6, 0.55].map((x) => rod([x, -0.55, 0], [x, -0.55, 0.45], 0.035, 0.03, "okWoodB", 5)), cyl("okWood", 0.17, 0.3, 0.55, 0.66, 0, 9), box("okStoneB", 0.16, 0.05, 0.1, 0.55, 0.66, 0.34), rod([0.55, 0.66, 0.34], [0.3, 0.7, 0.62], 0.02, 0.02, "okWoodB", 4)];
/** The dyeing vats and a line of dyed skins. */
const dye = (): P => {
  const out: P = [patch("okSoilB", 0, -0.2, 0.85)];
  for (const [x, c] of [[-0.55, "okRed"], [0.05, "okYel"], [0.62, "okRedB"]] as const) out.push(cyl("okWoodB", 0.24, 0.27, x, -0.35, 0, 10, 0.28), cyl("rope", 0.29, 0.045, x, -0.35, 0.19, 10), cyl(c, 0.23, 0.02, x, -0.35, 0.27, 10), patch(c, x + 0.12, -0.68, 0.13, 6));
  out.push(...[-0.85, 0.85].map((x) => rod([x, 0.45, 0], [x, 0.45, 1.05], 0.035, 0.03, "okWood", 5)), rod([-0.9, 0.45, 1.0], [0.9, 0.45, 1.0], 0.014, 0.014, "rope", 4), ...["okRed", "okYelB", "okRedB", "okHideC"].flatMap((c, i) => face(c, [[-0.72 + i * 0.38, 0.44, 0.98], [-0.42 + i * 0.38, 0.44, 0.98], [-0.46 + i * 0.38, 0.44, 0.45 + (i % 2) * 0.12], [-0.68 + i * 0.38, 0.44, 0.5]])));
  return out;
};
const jars = (): P => [patch("okSoilB", 0, 0, 0.42), ...jar(-0.18, 0.14, "okRed", 1.7), ...jar(0.2, 0.06, "okYel", 1.35), ...jar(-0.05, -0.24, "okWhite"), ...jar(0.25, -0.28, "okRedB", 0.8)];
/** A way of mats where the powder dries. */
const mats = (): P => [-0.98, 0, 0.98].flatMap((y, i) => [box("okHideC", 0.78, 0.86, 0.025, 0, y, 0), box("okWoodB", 0.84, 0.04, 0.04, 0, y - 0.43, 0), patch(["okRed", "okYelB", "okRedB"][i], 0, y, 0.3, 30 + i), patch(["okRedB", "okYel", "okRed"][i], 0.08, y - 0.08, 0.14, 40 + i)]).concat(range(3).map((i) => rock("okStone", 0.42, -1.3 + i * 1.2, 0.06, 0.07, 0.07, 0.06, even, 0.1, 0)));

export const OCHRE_DECOR: readonly Decor[] = [
  { id: "okWall", name: "La grande roche peinte", w: 3, h: 3, draw: wall },
  { id: "okFire", name: "Feu du clan", w: 2, h: 2, draw: fire },
  { id: "okPit", name: "Fosses d’ocre", w: 2, h: 2, draw: pit },
  { id: "okGrind", name: "Meules à ocre", w: 2, h: 2, draw: grind },
  { id: "okHides", name: "Peaux qui sèchent", w: 3, h: 1, draw: hides },
  { id: "okStones", name: "Pierres dressées", w: 3, h: 2, draw: stones },
  { id: "okTimber", name: "Perches de charpente", w: 2, h: 2, draw: timber },
  { id: "okDye", name: "Cuves à teindre", w: 2, h: 2, draw: dye },
  { id: "okJars", name: "Pots d’ocre", w: 1, h: 1, draw: jars },
  { id: "okMats", name: "Nattes à poudre", w: 1, h: 3, draw: mats },
];

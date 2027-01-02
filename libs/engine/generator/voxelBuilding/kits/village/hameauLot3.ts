/**
 * Les pièces du kit « hameau » pour le troisième lot de règles de l'âge 2 :
 * l'école (le « cercle d'Ama »), le mortier et la grande halle.
 * Mêmes conventions que hameau.ts (repère, emprise, `fill` = tas de sortie).
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import type { ParamTree } from "../../types.ts";
import { ground, rock, rod, rope } from "../camp/camp.ts";
import { barrel, board, box, cyl, gable, heap, moved, post, sack, shed, smoke, stairs, trunk, turned, type Rng } from "../drawing/hameauOutils.ts";

type Piece = (p: ParamTree, rng: Rng, hr: Rng, fill: number, v: number) => Primitive[];

/** Une fiole d'argile : panse ronde, col étroit, bouchon de bois. `role` = sa couleur (ocre, vert, noir, orange cuivré). */
export function vial(role: string, x: number, y: number, z = 0, s = 1.3): Primitive[] {
  return [
    { shape: "lathe", sides: 6, role, pos: [x, y, z], profile: [[0.05 * s, 0], [0.09 * s, 0.07 * s], [0.075 * s, 0.15 * s], [0.035 * s, 0.2 * s], [0.035 * s, 0.24 * s], [0, 0.24 * s]] },
    cyl("vialCork", 0.042 * s, 0.045 * s, x, y, z + 0.24 * s, 6),
  ];
}

/** Les quatre couleurs de fioles : ocre, vert (sève), noir (suie), orange cuivré (métal). */
export const VIALS = ["vialO", "vialV", "vialN", "vialC"];

/** École, le « cercle d'Ama » : sept bancs de rondins en cercle autour d'un petit feu, pierre dressée gravée sous un auvent de peaux
 *  (quatre gourdes peintes), étagère aux fioles des quatre couleurs, caisse de fioles (le tas de sortie). 3 × 3. */
const ecole: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 301)];
  const fx = -0.25, fy = 0.3;
  // le foyer : couronne de pierres, cendre, braise, petites bûches, flamme
  for (let i = 0; i < 9; i++) {
    const t = (i / 9) * Math.PI * 2, k = 0.075 + 0.02 * rng();
    out.push(rock(i % 2 ? "stone" : "stoneDark", fx + 0.29 * Math.cos(t), fy + 0.29 * Math.sin(t), k * 0.5, k * 1.2, k, k * 0.85, rng, 0.15, 0));
  }
  out.push(cyl("ash", 0.24, 0.02, fx, fy, 0, 10), cyl("ember", 0.15, 0.03, fx, fy, 0.02, 8));
  for (const a of [0.3, 1.9, 3.5]) out.push(...trunk([fx - 0.18 * Math.cos(a), fy - 0.18 * Math.sin(a), 0.07], [fx + 0.18 * Math.cos(a), fy + 0.18 * Math.sin(a), 0.1], 0.04, "log", "logCut", 5, 1));
  out.push(cyl("fire", 0.11, 0.32, fx, fy, 0.05, 6, 0.01), cyl("flame", 0.065, 0.22, fx + 0.02, fy, 0.05, 5, 0.005));
  out.push(...smoke(fx + 0.04, fy, 0.55, 2, rng, 0.1));
  // les sept bancs de rondins : un cercle ouvert au nord, vers la pierre gravée
  const R = 0.93;
  for (let k = 0; k < 8; k++) {
    if (k === 6) continue;
    const a = (k + 0.5) * (Math.PI / 4), c: [number, number] = [fx + R * Math.cos(a), fy + R * Math.sin(a)], t: [number, number] = [-Math.sin(a), Math.cos(a)];
    out.push(...trunk([c[0] - t[0] * 0.27, c[1] - t[1] * 0.27, 0.1], [c[0] + t[0] * 0.27, c[1] + t[1] * 0.27, 0.1], 0.1, k % 2 ? "log" : "logB", "logCut", 6, 2));
    if (k % 3 === 0) out.push(box(k === 3 ? "hideB" : "hide", 0.3, 0.2, 0.03, c[0], c[1], 0.2, a + Math.PI / 2));
  }
  // la pierre dressée, gravée sur sa face sud, au pied de l'auvent
  const mx = 0.1, my = -1.05;
  out.push({ shape: "hull", role: "stoneTop", pos: [mx, my, 0], planes: [[1, 0, 0.06, 0.19], [-1, 0, 0.06, 0.19], [0, 1, 0, 0.1], [0, -1, 0, 0.1], [0, 0, -1, 0], [0, 0, 1, 1.18], [0.5, 0, 1, 1.12]] });
  for (const [dx, z, w] of [[0, 0.92, 0.26], [0, 0.78, 0.2], [0.02, 0.64, 0.24]]) out.push(box("engrave", w, 0.014, 0.03, mx + dx, my + 0.1, z));
  out.push(cyl("engrave", 0.07, 0.014, mx - 0.02, my + 0.108, 0.36, 8), cyl("stoneTop", 0.045, 0.02, mx - 0.02, my + 0.112, 0.37, 8));
  out.push(box("engrave", 0.03, 0.014, 0.26, mx - 0.02, my + 0.1, 0.1), box("paintOchre", 0.2, 0.012, 0.035, mx + 0.01, my + 0.104, 0.52, 0.0, 0, 0));
  for (let i = 0; i < 5; i++) out.push(rock(i % 2 ? "stone" : "stoneDark", mx + (i - 2) * 0.13 + (rng() - 0.5) * 0.04, my + 0.03 + 0.16 * (i % 2 ? 1 : 0.5), 0.05, 0.1, 0.08, 0.07, rng, 0.2, 0));
  // l'auvent de peaux, haut au nord, sur quatre poteaux, avec ses gourdes de couleur
  out.push(...shed(-1.4, -0.34, -1.4, -0.84, 1.0, 1.45, "hide", "hideB", 3));
  out.push(rod([-1.48, -0.8, 0.98], [-0.3, -0.8, 0.98], 0.02, 0.02, "rope", 4));
  VIALS.forEach((r, i) => out.push(cyl(r, 0.07, 0.13, -1.3 + i * 0.28, -0.79, 0.82, 8, 0.04)));
  // l'étagère aux fioles, à l'est : deux planches, quatre couleurs bien rangées
  for (const [x, y] of [[0.98, -0.62], [1.4, -0.62], [0.98, 0.98], [1.4, 0.98]]) out.push(post(x, y, 0.64, 0.04, "pole"));
  out.push(board("plank", 1.19, 0.18, 0.28, 0.42, 1.7, 0, 0.04), board("plankB", 1.19, 0.18, 0.6, 0.34, 1.7, 0, 0.04));
  VIALS.forEach((r, i) => {
    const y = -0.4 + i * 0.4;
    out.push(box(r, 0.34, 0.3, 0.012, 1.19, y, 0.64), ...vial(r, 1.1, y - 0.04, 0.64), ...vial(r, 1.27, y + 0.06, 0.64), ...vial(r, 1.19, y + 0.12 - 0.2, 0.64, 1.05));
  });
  out.push(sack("hide", 1.1, 0.78, 0.32, 0.2, rng), sack("hideB", 1.28, 0.55, 0.32, 0.17, rng), box("plank", 0.26, 0.2, 0.14, 1.17, -0.5, 0.32, 0.2));
  // le coin des écorces peintes et de la jarre, au nord-est
  for (let i = 0; i < 3; i++) out.push(box("barkPale", 0.5, 0.36, 0.03, 0.8, -1.2, 0.01 + i * 0.035, 0.15 * i - 0.1), box(["paintRed", "paintBlue", "paintOchre"][i], 0.44, 0.07, 0.012, 0.8, -1.2, 0.04 + i * 0.035, 0.15 * i - 0.1));
  out.push(cyl("clay", 0.14, 0.34, -0.9, -1.2, 0, 9, 0.18), cyl("water", 0.13, 0.012, -0.9, -1.2, 0.34, 9));
  // la caisse des fioles prêtes : le tas de sortie, au sud-est
  out.push(box("plankB", 0.66, 0.05, 0.14, 0.88, 1.2, 0), box("plankB", 0.66, 0.05, 0.14, 0.88, 1.46 - 0.03, 0), box("plankB", 0.05, 0.3, 0.14, 0.58, 1.33, 0), box("plankB", 0.05, 0.3, 0.14, 1.18, 1.33, 0));
  const n = Math.ceil(fill * 8);
  for (let i = 0; i < 8; i++) {
    const j = hr() * 0.02;
    if (i < n) out.push(...vial(VIALS[i % 4], 0.69 + (i % 4) * 0.16 + j, 1.26 + Math.floor(i / 4) * 0.14, 0.01, 1.0));
  }
  return out;
};

/** Mortier : grand mortier de pierre, pilon suspendu à un trépied, poudre noire, gourdes. 2 × 2. */
const mortier: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earthDark", 0.97, 1, 1, 302)];
  const cx = 0.0, cy = 0.12;
  // la tache de suie autour du bloc
  out.push({ ...ground("soot", 0.6, 1.1, 0.95, 303, 0.95)[0], pos: [cx, cy, 0.012] });
  // la cuve de pierre : flancs épais, rebord clair, creux noir de poudre
  out.push({
    shape: "lathe", sides: 12, role: "mortarStone", pos: [cx, cy, 0],
    profile: [[0.4, 0], [0.5, 0.08], [0.56, 0.26], [0.53, 0.43], [0.47, 0.5], [0.36, 0.5], [0.33, 0.4]],
  });
  // l'intérieur noirci par la poudre
  out.push({ shape: "lathe", sides: 12, role: "soot", pos: [cx, cy, 0], profile: [[0.33, 0.4], [0.28, 0.3], [0.2, 0.26], [0, 0.26]] });
  for (const [z, r] of [[0.16, 0.545], [0.34, 0.55]]) out.push(cyl("stoneDark", r, 0.035, cx, cy, z, 12));
  out.push(...[0, 1, 2, 3, 4].map((i) => rock(i % 2 ? "soot" : "sootHi", cx + 0.1 * Math.cos(i * 1.3), cy + 0.1 * Math.sin(i * 1.3), 0.3, 0.1, 0.09, 0.05, rng, 0.2, 0)));
  // le trépied et le pilon qui pend, penché dans la cuve
  const tx = 0.05, ty = -0.05, apex = 1.4;
  for (let i = 0; i < 3; i++) {
    const t = -Math.PI / 2 + (i * 2 * Math.PI) / 3 + 0.0;
    out.push(rod([tx + 0.86 * Math.cos(t), ty + 0.8 * Math.sin(t), 0], [tx, ty, apex], 0.045, 0.035, "pole", 6));
  }
  out.push(cyl("rope", 0.06, 0.07, tx, ty, apex - 0.07, 8));
  out.push(rod([tx, ty, apex - 0.05], [0.24, cy - 0.2, 0.92], 0.012, 0.012, "rope", 4));
  out.push(rod([0.24, cy - 0.2, 0.9], [-0.1, cy + 0.04, 0.3], 0.1, 0.085, "stoneTop", 8), cyl("rope", 0.105, 0.04, 0.23, cy - 0.19, 0.84, 8, 0.11));
  out.push(rock("stoneTop", 0.255, cy - 0.21, 0.94, 0.11, 0.11, 0.07, rng, 0.1, 0));
  // la poudre noire répandue, une pelle de bois et un tamis
  out.push(...heap(["soot", "sootHi"], 0.62, -0.62, 0.22, 0.16, 6, 0.1, 0.1, rng));
  out.push(rod([0.55, -0.32, 0.02], [0.82, -0.7, 0.12], 0.02, 0.02, "polePale", 5), box("plankB", 0.16, 0.13, 0.02, 0.86, -0.76, 0.12, 0.6));
  out.push(cyl("woodDark", 0.2, 0.04, -0.72, -0.66, 0, 10), cyl("soot", 0.17, 0.01, -0.72, -0.66, 0.04, 10));
  // les gourdes : vides (beiges) à l'ouest, pleines de poudre (bouchon noir) au sud : le tas de sortie
  const gourd = (x: number, y: number, role: string, plug: boolean, s = 1): Primitive[] => [
    rock(role, x, y, 0.13 * s, 0.16 * s, 0.15 * s, 0.13 * s, rng, 0.1, 0), cyl(role, 0.07 * s, 0.08 * s, x, y, 0.22 * s, 7, 0.045 * s),
    cyl(plug ? "soot" : "woodDark", 0.045 * s, 0.04 * s, x, y, 0.3 * s, 6),
  ];
  out.push(...gourd(-0.78, 0.2, "gourd", false), ...gourd(-0.62, 0.5, "gourdB", false, 0.9), ...gourd(-0.8, 0.62, "gourdG", false, 0.85));
  const n = Math.ceil(fill * 6);
  for (let i = 0; i < 6; i++) {
    const j = hr() * 0.03;
    if (i < n) out.push(...gourd(-0.3 + (i % 3) * 0.3 + j, 0.68 + Math.floor(i / 3) * 0.17 - 0.05 * (i % 2), i % 2 ? "gourd" : "gourdB", true, 0.95));
  }
  out.push(...barrel(0.75, 0.62, 0.34, 0.14));
  return out;
};

/** La grande halle : un grand toit de bois sur piliers, un porche monumental à fronton peint, des piliers sculptés, des marches de pierre. 4 × 4. */
const grandeHalle: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...moved(ground("earth", 1.95, 1, 1, 304, 0.9), 0, 0.04)];
  const y0 = -0.3;
  // le socle de pierre sous la nef, puis les marches du porche
  out.push(box("cutB", 3.7, 2.9, 0.12, 0, y0, 0), box("cutTop", 3.56, 2.76, 0.02, 0, y0, 0.12));
  out.push(...stairs("cut", "cutTop", 0.0, 1.15, 1.5, 3, 0.045, 0.2));
  // les piliers de la nef : deux files, sur des bases de pierre, avec leur sablière
  for (const y of [-1.5, 0.9]) for (const x of [-1.6, -0.55, 0.55, 1.6]) out.push(post(x, y, 1.12, 0.09, "log", 7), cyl("stoneTop", 0.15, 0.08, x, y, 0.1, 8));
  for (const y of [-1.5, 0.9]) out.push(...trunk([-1.7, y, 1.05], [1.7, y, 1.05], 0.07, "woodDark", "woodCut", 6, 1));
  // les murs bas de planches côté nord et aux bouts, un banc et des tonneaux au nord
  out.push(box("plankB", 3.3, 0.08, 0.5, 0, -1.5, 0.12), box("plankB", 0.08, 2.3, 0.5, -1.65, -0.3, 0.12), box("plankB", 0.08, 2.3, 0.5, 1.65, -0.3, 0.12));
  // le grand toit de planches, faîtage est-ouest, et l'étage de la lucarne à fumée
  out.push(...gable("roofWood", "roofWoodB", "roofWoodB", 0, y0, 1.05, 3.8, 3.0, 0.88, 6, 0.06, 1.0));
  out.push(box("woodDark", 0.7, 0.45, 0.22, 0.7, y0, 1.88), ...gable("roofWoodB", "roofWood", "roofWoodB", 0.7, y0, 2.08, 0.9, 0.6, 0.22, 2, 0.04, 0.5));
  // des « cornes » peintes le long du faîtage
  for (let i = 0; i < 7; i++) if (i !== 4) out.push(box(["paintRed", "paintOchre", "paintCream"][i % 3], 0.4, 0.17, 0.12, -1.5 + i * 0.5, y0, 1.95));
  // le porche : un second toit en travers, plus bas, vers le sud ; son fronton porte un grand soleil peint
  const porch = turned(gable("roofWood", "roofWoodB", "roofWoodB", 0, 0, 0.98, 1.76, 2.0, 0.62, 5, 0.06, 0.9), Math.PI / 2);
  out.push(...moved(porch, 0, 1.03));
  for (const x of [-0.82, 0.82]) {
    out.push(cyl("logC", 0.13, 1.1, x, 1.8, 0.0, 8, 0.115), cyl("stoneTop", 0.2, 0.1, x, 1.8, 0.0, 8), cyl("paintRed", 0.15, 0.1, x, 1.8, 0.45, 8), cyl("paintOchre", 0.15, 0.08, x, 1.8, 0.75, 8));
    out.push(box("woodDark", 0.3, 0.3, 0.26, x, 1.8, 1.06), box("paintBlack", 0.1, 0.05, 0.08, x, 1.96, 1.12), box("paintCream", 0.05, 0.05, 0.05, x - 0.07, 1.97, 1.17), box("paintCream", 0.05, 0.05, 0.05, x + 0.07, 1.97, 1.17));
  }
  out.push(...trunk([-0.95, 1.82, 1.0], [0.95, 1.82, 1.0], 0.075, "woodDark", "woodCut", 6, 2));
  const face: [number, number, number] = [Math.PI / 2, 0, 0];
  out.push({ shape: "frustum", r0: 0.26, r1: 0.26, h: 0.03, sides: 14, role: "paintRed", pos: [0, 1.935, 1.22], rot: face }, { shape: "frustum", r0: 0.18, r1: 0.18, h: 0.03, sides: 14, role: "paintOchre", pos: [0, 1.95, 1.22], rot: face }, { shape: "frustum", r0: 0.08, r1: 0.08, h: 0.03, sides: 10, role: "paintRed", pos: [0, 1.965, 1.22], rot: face });
  // les deux lanternes de part et d'autre de l'entrée
  for (const x of [-1.25, 1.25]) out.push(post(x, 1.6, 1.15, 0.035, "pole"), cyl("woodDark", 0.11, 0.03, x, 1.6, 1.15, 8), cyl("paintOchre", 0.08, 0.16, x, 1.6, 0.99, 8), cyl("woodDark", 0.09, 0.025, x, 1.6, 0.965, 8));
  // les tonneaux et les sacs au nord-est, un peu de pierre : la halle est riche
  out.push(...barrel(1.72, -1.78, 0.36, 0.15), ...barrel(1.45, -1.8, 0.3, 0.13), sack("fibre", -1.6, -1.75, 0, 0.2, rng), sack("fibreB", -1.35, -1.8, 0, 0.17, rng));
  // le tas de sortie : des rouleaux d'écorce et des planches rangés sous le porche, côté ouest
  const n = Math.ceil(fill * 6);
  for (let i = 0; i < 6; i++) if (i < n) out.push(...trunk([-1.95, 1.2 + (i % 3) * 0.2, 0.1 + 0.15 * Math.floor(i / 3)], [-1.2, 1.2 + (i % 3) * 0.2 + hr() * 0.02, 0.1 + 0.15 * Math.floor(i / 3)], 0.09, i % 2 ? "log" : "logB", "logCut", 6, 2));
  return out;
};

export const LOT3: Record<string, Piece> = { ecole, mortier, grande_halle: grandeHalle };
void rope;

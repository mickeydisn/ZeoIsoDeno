/**
 * Le kit « hameau » : les bâtiments de l'âge 2 (hameau de bois), chacun dessiné d'un seul tenant
 * autour du centre de son emprise. Le paramètre `piece` choisit l'objet :
 *   cordier 3×3, charpentier 3×3, tailleur 3×3, graveur 3×3     les ateliers (un grand objet dehors)
 *   relais 2×2, grenier 3×3                                       porteurs, réserve sur pilotis
 *   mine_fer 3×3, mine_charbon 3×3, bas_fourneau 2×2              le minerai et le fourneau d'argile
 *   cabane_a 2×3, cabane_b 3×3                                    les maisons de rondins
 * et les pièces du lot suivant (hameau_lot2.ts : four, tissage, goudron, glaisière, lin, résine).
 * `fill` (0 à 100) fait grandir le tas de sortie des ateliers (ou le tas de minerai des mines).
 * Tout reste DANS l'emprise. Repère : x vers l'est, y vers le sud, z vers le haut, origine au centre.
 * Vus de dessus, à 40-64 px la case, les gros objets se lisent sans texte ; pas de couleur vive,
 * sauf la braise et la flamme (matière `fire`, que la page remplace par de vraies flammes).
 */
import { hashName, pick, subRng } from "../../../asset/voxelEnv/params.ts";
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../types.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { bundle, log, rock, rod, rope } from "./camp.ts";
import {
  barrel, barrow, board, box, clamp01, cyl, gable, heap, ladder, mirrored, moved, pad, post, sack, shed, smoke, trestle, trunk, turned, type Rng,
} from "./hameau_outils.ts";
import { LOT2 } from "./hameau_lot2.ts";
import { MONUMENTS } from "./monuments.ts";

export const HAMEAU_DEFAULTS: ParamTree = {
  piece: "cordier",
  /** Remplissage en % : le tas de sortie des ateliers. */
  fill: 60,
  shade: { faceJitter: 0.05, heightAO: 0.16 },
};

/** Une pièce : paramètres, hasard du dessin, hasard du tas de sortie, remplissage 0..1. */
export type Piece = (p: ParamTree, rng: Rng, hr: Rng, fill: number, v: number) => Primitive[];

// ---------- les ateliers ----------

/** Cordier : deux longues cordes tendues entre des chevalets, dévidoir à l'ouest, fibres, rouleaux de corde finis. 3 × 3. */
const cordier: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [pad("earth", 1.44)];
  // les chevalets en A et les deux cordes (la seconde est goudronnée, plus sombre)
  const lanes = [{ y: -0.95, role: "rope", r: 0.04, xs: [-0.85, -0.3, 0.25, 0.8] }, { y: -0.3, role: "ropeDark", r: 0.045, xs: [-0.85, -0.2, 0.45] }];
  for (const l of lanes) {
    const pts: Vec3[] = [[-1.2, l.y, 0.42], ...l.xs.map((x) => [x, l.y, 0.7] as Vec3), [1.3, l.y, 0.3]];
    for (const x of l.xs) {
      out.push(rod([x, l.y - 0.24, 0], [x, l.y + 0.04, 0.74], 0.04, 0.034, "pole", 6), rod([x, l.y + 0.24, 0], [x, l.y - 0.04, 0.74], 0.04, 0.034, "pole", 6));
    }
    for (let i = 0; i < pts.length - 1; i++) out.push(...rope(pts[i], pts[i + 1], 0.07, l.r, l.role, 5));
    out.push(post(1.3, l.y, 0.36, 0.065, "log")); // piquet d'arrivée
  }
  // le dévidoir : deux montants, une roue à manivelle, les cordes y sont accrochées
  for (const y of [-1.2, -0.05]) out.push(post(-1.25, y, 0.62, 0.06, "log"));
  out.push(rod([-1.25, -1.2, 0.5], [-1.25, -0.05, 0.5], 0.035, 0.035, "pole", 6));
  out.push({ shape: "frustum", r0: 0.22, r1: 0.22, h: 0.05, sides: 12, role: "woodB", pos: [-1.25, -0.5 + 0.05, 0.5], rot: [Math.PI / 2, 0, 0] });
  out.push(rod([-1.25, -0.1, 0.5], [-1.25, -0.1, 0.78], 0.02, 0.02, "pole", 5), rod([-1.25, -0.1, 0.78], [-1.1, -0.1, 0.78], 0.02, 0.02, "pole", 5));
  // fibres brutes (jaunes) à gauche, au sud
  for (let i = 0; i < 4; i++) out.push(...bundle(-1.05 + 0.3 * (i % 2) + 0.1 * i, 0.75 + 0.28 * (i % 3), 0, 0.12, 0.42, [(rng() - 0.5) * 0.2, (rng() - 0.5) * 0.2], i % 2 ? "fibre" : "fibreB", "rope", rng));
  out.push(rock("fibre", -0.5, 1.1, 0.02, 0.28, 0.16, 0.04, rng, 0.2, 0));
  // l'établi de cordier : une planche sur quatre pieds, avec deux fuseaux de bois
  out.push(box("plank", 0.9, 0.38, 0.05, -0.05, 0.85, 0.34));
  for (const [x, y] of [[-0.45, 0.7], [0.35, 0.7], [-0.45, 1.0], [0.35, 1.0]]) out.push(post(x, y, 0.34, 0.03, "pole", 5));
  out.push(rod([-0.25, 0.85, 0.4], [0.2, 0.8, 0.4], 0.03, 0.03, "polePale", 5), rod([-0.2, 0.93, 0.4], [0.25, 0.9, 0.4], 0.03, 0.03, "polePale", 5));
  // les rouleaux de corde finis : le tas de sortie
  const slots: [number, number, number][] = [[0.75, 1.1, 0], [1.15, 1.1, 0], [0.75, 0.68, 0], [1.15, 0.68, 0], [0.95, 0.9, 0.1], [0.95, 0.35, 0]];
  slots.forEach(([x, y, z], i) => {
    const jitter = (hr() - 0.5) * 0.04;
    if (i >= Math.ceil(fill * slots.length)) return;
    out.push(cyl("rope", 0.2, 0.1, x + jitter, y, z, 12, 0.19), cyl("ropeDark", 0.11, 0.012, x + jitter, y, z + 0.1, 10), cyl("ropeDark", 0.2, 0.014, x + jitter, y, z + 0.045, 12));
  });
  return out;
};

/** Charpentier : un grand tronc sur deux tréteaux avec une scie, pile de planches, rondins, billot, auvent. 3 × 3. */
const charpentier: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [pad("earth", 1.44)];
  for (const x of [-0.75, 0.75]) out.push(...trestle(x, 0, 0.5, 0.9));
  const zt = 0.5 + 0.17;
  out.push(...log([-1.35, 0, zt], [1.2, 0.0, zt], 0.2, "log", "logCut"));
  // le trait de scie, déjà entamé, et la scie à deux poignées
  out.push(box("dark", 0.9, 0.03, 0.02, 0.5, 0, zt + 0.19), box("woodCut", 0.9, 0.05, 0.015, 0.5, 0.0, zt + 0.185));
  out.push(box("steel", 0.04, 1.05, 0.12, 0.05, -0.02, zt + 0.1), post(0.05, -0.62, 0.28, 0.025, "pole", 5), post(0.05, 0.58, 0.28, 0.025, "pole", 5));
  out.push(...[0.1, 0.12, 0.08].map((_, i) => box("sawdust", 0.35 - 0.06 * i, 0.2, 0.02, 0.2 + 0.3 * i, 0.55 + 0.05 * i, 0)));
  // la pile de planches fraîches, en couches croisées : le tas de sortie
  const layers = Math.ceil(fill * 8);
  for (let k = 0; k < layers; k++) {
    for (let j = 0; j < 4; j++) {
      const role = (j + k) % 2 ? "plankPale" : "plankB", off = (hr() - 0.5) * 0.02;
      if (k % 2 === 0) out.push(board(role, 0.95 + off, 0.78 + (j - 1.5) * 0.19, 0.06 + k * 0.045, 0.85, 0.17));
      else out.push(board(role, 0.95 + (j - 1.5) * 0.2, 0.78 + off, 0.06 + k * 0.045, 0.17, 0.85));
    }
  }
  out.push(box("woodDark", 0.1, 0.8, 0.06, 0.6, 0.78, 0), box("woodDark", 0.1, 0.8, 0.06, 1.3, 0.78, 0));
  // les rondins en attente, en pyramide, au sud-ouest
  [[0.78, 0.1, 3], [0.88, 0.27, 2], [0.78, 0.43, 1]].forEach(([y, z, n]) => {
    for (let i = 0; i < n; i++) out.push(...trunk([-1.42, y + (i - (n - 1) / 2) * 0.2 + 0.1 * (n === 3 ? 1 : 0), z], [-0.4, y + (i - (n - 1) / 2) * 0.2 + 0.1 * (n === 3 ? 1 : 0) + (rng() - 0.5) * 0.04, z], 0.1, i % 2 ? "log" : "logB", "logCut", 7));
  });
  // billot et hache au nord-est
  out.push(cyl("log", 0.21, 0.3, 1.0, -0.9, 0, 12, 0.19), cyl("woodCut", 0.18, 0.012, 1.0, -0.9, 0.3, 12), rod([1.1, -0.95, 0.3], [1.28, -1.05, 0.62], 0.024, 0.02, "polePale", 5));
  out.push(rock("steel", 1.3, -1.06, 0.62, 0.1, 0.03, 0.07, rng, 0.05, 0));
  // l'auvent ouvert au nord-ouest : les planches sèchent dessous
  out.push(...shed(-1.4, -0.3, -1.45, -0.8, 0.7, 0.95, "roofWood", "roofWoodB"));
  for (let i = 0; i < 4; i++) out.push(board("plankPale", -0.85, -1.12 + (i - 1.5) * 0.03, 0.03 + 0.04 * i, 0.9, 0.2, 0.05 * (rng() - 0.5)));
  return out;
};

/** Tailleur de pierre : gros bloc dégrossi au ciseau et au maillet, blocs taillés empilés, traîneau et rouleaux, éclats. 3 × 3. */
const tailleur: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [pad("earth", 1.44)];
  // le bloc en cours de taille : face lisse à l'est, brute à l'ouest
  out.push(box("cutB", 1.0, 0.75, 0.46, -0.3, -0.35, 0, 0.1), box("cutTop", 0.52, 0.68, 0.025, -0.07, -0.35, 0.46, 0.1));
  for (let i = 0; i < 5; i++) {
    const t = (i / 4) * 2 - 1;
    out.push(rock(i % 2 ? "stone" : "stoneTop", -0.52 + 0.04 * t, -0.35 + 0.28 * t, 0.4, 0.22, 0.2, 0.17, rng, 0.2, 0));
  }
  for (let i = 0; i < 4; i++) out.push(box("dark", 0.025, 0.08, 0.02, -0.05, -0.65 + i * 0.2, 0.485, 0.1)); // les entailles
  out.push(rod([0.18, -0.2, 0.5], [0.05, -0.28, 0.62], 0.02, 0.016, "steel", 5), rod([0.28, -0.5, 0.47], [0.1, -0.42, 0.58], 0.025, 0.022, "polePale", 5), box("woodB", 0.1, 0.08, 0.08, 0.3, -0.52, 0.46, 0.4));
  // les blocs taillés, rangés : le tas de sortie
  const slots: [number, number, number][] = [[0.62, 0.2, 0], [1.12, 0.2, 0], [0.62, 0.68, 0], [1.12, 0.68, 0], [0.87, 0.2, 0.24], [0.62, 0.68, 0.24], [1.12, 0.68, 0.24], [0.87, 0.45, 0.48]];
  slots.forEach(([x, y, z], i) => {
    const rz = (hr() - 0.5) * 0.08;
    if (i >= Math.ceil(fill * slots.length)) return;
    out.push(box(i % 2 ? "cut" : "cutB", 0.47, 0.4, 0.23, x, y, z, rz), box("cutTop", 0.41, 0.34, 0.012, x, y, z + 0.23, rz));
  });
  // les pierres brutes à tailler, au nord-est
  out.push(...heap(["stone", "stoneDark", "stoneTop"], 0.95, -0.85, 0.32, 0.3, 8, 0.15, 0.3, rng));
  // le traîneau chargé d'un bloc, et ses rouleaux de bois
  for (const y of [0.7, 1.15]) out.push(rod([-1.4, y, 0.08], [-0.15, y, 0.08], 0.05, 0.045, "pole", 6));
  for (const x of [-1.2, -0.8, -0.4]) out.push(rod([x, 0.62, 0.15], [x, 1.23, 0.15], 0.03, 0.03, "polePale", 5));
  out.push(box("stone", 0.62, 0.42, 0.34, -0.85, 0.93, 0.17, 0.05), box("stoneTop", 0.5, 0.32, 0.02, -0.85, 0.93, 0.51, 0.05));
  for (const x of [0.0, 0.3]) out.push(...trunk([x, 0.6, 0.07], [x, 1.28, 0.07], 0.07, "log", "logCut", 7, 1));
  // éclats clairs partout
  for (let i = 0; i < 12; i++) {
    const t = rng() * 6.28, d = 0.35 + rng() * 0.8;
    out.push(rock("cutTop", -0.2 + d * Math.cos(t) * 0.9, -0.2 + d * Math.sin(t) * 0.7, 0.012, 0.045, 0.03, 0.02, rng, 0.2, 0));
  }
  return out;
};

/** Une écorce peinte (à plat) : fond d'écorce, deux bandes et un losange, centre (x, y), sa base en z. */
function paintedBark(x: number, y: number, z: number, w: number, h: number, rz: number, k: number): Primitive[] {
  const [c1, c2] = [["paintRed", "paintCream"], ["paintBlue", "paintOchre"], ["paintOchre", "paintBlack"], ["paintCream", "paintRed"]][k % 4];
  const out: Primitive[] = [box("barkPale", w, h, 0.03, x, y, z, rz)];
  const c = Math.cos(rz), s = Math.sin(rz), at = (dx: number, dy: number): [number, number] => [x + dx * c - dy * s, y + dx * s + dy * c];
  for (const dy of [-0.3, 0.3]) { const [px, py] = at(0, dy * h); out.push(box(c1, w * 0.9, h * 0.1, 0.012, px, py, z + 0.03, rz)); }
  const [qx, qy] = at(0, 0);
  out.push(box(c2, h * 0.3, h * 0.3, 0.012, qx, qy, z + 0.03, rz + Math.PI / 4), box(c1, h * 0.12, h * 0.12, 0.014, qx, qy, z + 0.03, rz + Math.PI / 4));
  return out;
}

/** Graveur : écorces peintes qui sèchent à plat sur une claie, d'autres appuyées, table aux pots de peinture, auvent. 3 × 3. */
const graveur: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [pad("earth", 1.44)];
  // l'auvent de chaume au nord-ouest, ouvert sur les côtés
  const roof = gable("thatch", "thatchB", "thatchB", -0.72, -0.98, 0.62, 1.4, 0.85, 0.32, 4);
  for (const [x, y] of [[-1.38, -1.35], [-0.02, -1.35], [-1.38, -0.62], [-0.02, -0.62]]) out.push(post(x, y, 0.66, 0.05, "log"));
  out.push(...roof);
  // la claie de séchage à l'est : quatre écorces peintes à plat
  for (const [x, y] of [[0.5, -1.35], [1.3, -1.35], [0.5, -0.5], [1.3, -0.5]]) out.push(post(x, y, 0.42, 0.04, "pole"));
  for (const y of [-1.3, -0.95, -0.55]) out.push(rod([0.4, y, 0.43], [1.4, y, 0.43], 0.025, 0.025, "polePale", 5));
  [[0.72, -1.12], [1.14, -1.12], [0.72, -0.72], [1.14, -0.72]].forEach(([x, y], i) => out.push(...paintedBark(x, y, 0.46, 0.4, 0.34, (rng() - 0.5) * 0.12, i + Math.floor(rng() * 4))));
  // la table de travail et ses pots de peinture
  out.push(box("plank", 1.25, 0.46, 0.05, -0.65, -0.12, 0.36));
  for (const [x, y] of [[-1.2, -0.3], [-0.1, -0.3], [-1.2, 0.05], [-0.1, 0.05]]) out.push(post(x, y, 0.36, 0.035, "pole", 5));
  ["paintRed", "paintOchre", "paintBlue", "paintBlack"].forEach((role, i) => out.push(cyl("clay", 0.065, 0.1, -1.1 + i * 0.2, -0.05, 0.41, 8, 0.055), cyl(role, 0.05, 0.012, -1.1 + i * 0.2, -0.05, 0.51, 8)));
  out.push(...paintedBark(-0.55, -0.2, 0.41, 0.5, 0.26, 0.1, 2), rod([-0.9, 0.04, 0.42], [-0.6, 0.08, 0.5], 0.012, 0.012, "pole", 4));
  // trois écorces appuyées sur une barre, côté sud
  for (const x of [-1.4, -0.1]) out.push(post(x, 0.85, 0.52, 0.04, "log"));
  out.push(rod([-1.45, 0.85, 0.52], [0.0, 0.85, 0.52], 0.03, 0.03, "pole", 6));
  const al = Math.atan2(0.5, 0.36);
  [-1.1, -0.75, -0.4].forEach((x, i) => {
    const ny = [Math.cos(-al), Math.sin(-al)]; // l'axe long de la feuille, qui descend vers le sud
    const px = x, py = 0.85 + 0.31 * Math.cos(al) + 0.0, pz = 0.5 - 0.31 * Math.sin(al);
    out.push({ shape: "box", size: [0.3, 0.62, 0.025], role: i === 1 ? "barkPale" : "barkDark", pos: [px, py, pz], rot: [-al, 0, 0] });
    const sy = py - ny[0] * 0.1, sz = pz + 0.02 - ny[1] * 0.1;
    out.push({ shape: "box", size: [0.3, 0.1, 0.012], role: ["paintRed", "paintBlue", "paintOchre"][i], pos: [px, sy, sz + 0.012], rot: [-al, 0, 0] });
  });
  // le tas d'écorces peintes finies : le tas de sortie
  const n = Math.ceil(fill * 9);
  for (let k = 0; k < n; k++) out.push(...paintedBark(0.95 + (hr() - 0.5) * 0.04, 0.85, 0.02 + k * 0.034, 0.52, 0.4, (hr() - 0.5) * 0.1, k));
  out.push(box("woodDark", 0.5, 0.06, 0.04, 0.95, 0.85, -0.01));
  return out;
};

/** Relais de porteurs : auvent de chaume, hottes sur leur bâton, brouette chargée, ballots, mât à fanion. 2 × 2. */
const relais: Piece = (_p, rng) => {
  const out: Primitive[] = [pad("earth", 0.97)];
  for (const [x, y] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, -0.3], [0.8, -0.3]]) out.push(post(x, y, 0.62, 0.05, "log"));
  out.push(...gable("thatch", "thatchB", "thatchB", 0, -0.55, 0.58, 1.75, 0.9, 0.33, 4));
  // deux hottes d'osier, l'une posée sur son bâton de repos
  const hotte = (x: number, y: number, h: number) => [
    cyl("wicker", 0.1, h, x, y, 0, 10, 0.2), cyl("wickerDark", 0.21, 0.03, x, y, h - 0.02, 10), cyl("wickerDark", 0.12, 0.012, x, y, 0.0, 10),
    ...[0, 1, 2].map((i) => cyl("wickerDark", 0.1 + 0.025 * i * 1.4 + 0.012, 0.018, x, y, 0.09 + i * 0.12, 10)),
    rock("fibre", x, y, h, 0.19, 0.19, 0.11, rng, 0.2, 0),
    rod([x - 0.2, y, h * 0.4], [x - 0.34, y, h * 0.9], 0.012, 0.012, "rope", 4),
  ];
  out.push(...hotte(-0.6, 0.3, 0.46), ...hotte(-0.3, 0.7, 0.4));
  out.push(rod([-0.86, 0.1, 0], [-0.85, 0.1, 0.55], 0.03, 0.025, "pole", 5), rod([-0.86, 0.1, 0.5], [-0.86, 0.5, 0.5], 0.02, 0.02, "pole", 5));
  // la brouette, chargée de pierres de la région
  out.push(...moved(turned(barrow(rng, ["stone", "stoneTop", "stoneDark"], 5), -0.3), 0.4, 0.5));
  // ballots à dos et sac de cuir
  out.push(sack("hide", -0.78, 0.72, 0, 0.19, rng), sack("hideB", -0.62, 0.85, 0, 0.16, rng), sack("hide", 0.0, 0.88, 0, 0.14, rng));
  // deux caisses cerclées de corde, au sud
  out.push(box("plank", 0.3, 0.24, 0.2, 0.0, 0.62, 0, 0.15), box("plankB", 0.26, 0.2, 0.16, 0.08, 0.64, 0.2, -0.2), box("rope", 0.32, 0.03, 0.02, 0.0, 0.62, 0.1, 0.15));
  // le mât à fanion, au sud-est
  out.push(post(0.68, 0.84, 1.25, 0.035, "log"), box("hideB", 0.26, 0.02, 0.2, 0.83, 0.84, 1.0), box("paintRed", 0.18, 0.025, 0.06, 0.81, 0.84, 1.07));
  // le banc de repos sous l'auvent : visible entre les poteaux
  out.push(box("plank", 1.1, 0.2, 0.04, 0, -0.52, 0.25), post(-0.45, -0.52, 0.25, 0.03, "pole", 5), post(0.45, -0.52, 0.25, 0.03, "pole", 5));
  return out;
};

/** Grenier : réserve en planches sur pilotis aux pierres anti-rongeurs, toit de chaume, échelle, sacs. 3 × 3. */
const grenier: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [pad("earth", 1.44, 1, 1)];
  for (const x of [-0.8, 0, 0.8]) for (const y of [-0.8, 0, 0.8]) out.push(post(x, y, 0.46, 0.075, "log", 7), cyl("stoneTop", 0.15, 0.05, x, y, 0.36, 8));
  out.push(box("woodB", 1.9, 1.9, 0.09, 0, 0, 0.46), box("wall", 1.74, 1.74, 0.62, 0, 0, 0.55));
  for (const [x, y] of [[-0.87, -0.87], [0.87, -0.87], [-0.87, 0.87], [0.87, 0.87]]) out.push(post(x, y, 1.18, 0.06, "log", 6));
  out.push(...gable("thatch", "thatchB", "thatchB", 0, 0, 1.12, 2.55, 2.3, 0.55, 6, 0.08));
  // le perron, la porte et l'échelle (face sud)
  out.push(box("plank", 0.8, 0.4, 0.06, 0.42, 1.12, 0.46), post(0.1, 1.32, 0.46, 0.04, "pole"), post(0.74, 1.32, 0.46, 0.04, "pole"));
  out.push(box("dark", 0.44, 0.03, 0.5, 0.42, 0.89, 0.6), box("woodDark", 0.5, 0.03, 0.05, 0.42, 0.9, 1.1));
  out.push(...ladder([0.42, 1.44, 0], [0.42, 1.2, 0.52], 0.34, 5));
  // les sacs de grain au pied : le tas de sortie
  const slots: [number, number, number][] = [[-0.95, 1.2, 0], [-0.62, 1.28, 0], [-0.3, 1.2, 0], [-0.8, 1.2, 0.2], [-0.45, 1.25, 0.2], [-0.62, 1.22, 0.4]];
  slots.forEach(([x, y, z], i) => {
    const r = hr();
    if (i < Math.ceil(fill * slots.length)) out.push(sack(i % 2 ? "fibre" : "fibreB", x, y, z, 0.2 + r * 0.03, rng), box("rope", 0.12, 0.03, 0.02, x, y - 0.02, z + 0.19));
  });
  out.push(...barrel(1.12, 1.2), ...barrel(1.25, 0.85, 0.3, 0.12));
  return out;
};

// ---------- les mines et le fourneau ----------

/** Mine : puits étayé en rondins, treuil à manivelle avec seau, tas du minerai (fer gris-bleu ou charbon noir), brouette. 3 × 3.
 *  Pas de grand disque de terre : la mine se pose sur du minerai au sol, qui doit se voir tout autour. */
function mine(rng: Rng, hr: Rng, fill: number, ore: "iron" | "coal"): Primitive[] {
  const cx = -0.3, cy = -0.35, out: Primitive[] = [];
  const hole = ore === "iron" ? "oreIron" : "coal", hi = ore === "iron" ? "oreIronHi" : "coalHi", lo = ore === "iron" ? "oreIronDark" : "coalDark";
  // les déblais : une couronne basse de terre sombre, seulement autour du puits
  out.push(pad("spoil", 0.78, 1, 1, 0.02, 0, 14));
  const hw = 0.46;
  for (let c = 0; c < 4; c++) {
    const z = 0.08 + c * 0.14, e = hw + 0.04;
    const alongX = c % 2 === 0;
    for (const s of [-1, 1]) {
      const r = 0.07, ext = hw + 0.12;
      if (alongX) out.push(...trunk([cx - ext, cy + s * e, z], [cx + ext, cy + s * e, z], r, c % 4 === 0 ? "log" : "logB", "logCut", 6));
      else out.push(...trunk([cx + s * e, cy - ext, z], [cx + s * e, cy + ext, z], r, c % 4 === 1 ? "logB" : "log", "logCut", 6));
    }
  }
  out.push(box("dark", hw * 2, hw * 2, 0.05, cx, cy, 0.02), box("pitDark", hw * 1.55, hw * 1.55, 0.02, cx, cy, 0.07));
  // le treuil : deux chevalets, un tambour de corde, une manivelle, la corde et le seau
  for (const sx of [-1, 1]) {
    out.push(rod([cx + sx * 0.82, cy - 0.25, 0], [cx + sx * 0.75, cy, 1.0], 0.045, 0.04, "log", 6), rod([cx + sx * 0.82, cy + 0.25, 0], [cx + sx * 0.75, cy, 1.0], 0.045, 0.04, "log", 6));
  }
  out.push(rod([cx - 0.9, cy, 1.0], [cx + 0.95, cy, 1.0], 0.05, 0.05, "pole", 7), rod([cx - 0.2, cy, 1.0], [cx + 0.2, cy, 1.0], 0.085, 0.085, "rope", 8));
  out.push(rod([cx + 0.95, cy, 1.0], [cx + 0.95, cy + 0.0, 1.2], 0.02, 0.02, "pole", 5), rod([cx + 0.95, cy, 1.2], [cx + 1.1, cy, 1.2], 0.022, 0.022, "polePale", 5));
  out.push(rod([cx, cy, 1.0], [cx, cy, 0.34], 0.018, 0.018, "rope", 4), cyl("wicker", 0.1, 0.16, cx, cy, 0.18, 9, 0.13), cyl(hole, 0.1, 0.03, cx, cy, 0.28, 8, 0.07));
  // le tas de minerai, à l'est et au sud : grossit avec le remplissage
  const n = 9 + 8;
  out.push(...heap([hole, hole, hi, lo], 0.7, 0.62, 0.42, 0.38, n, 0.17, 0.5, rng, 9 + Math.round(fill * 8)));
  out.push(...heap([hole, hi], 0.1, 1.2, 0.3, 0.12, 5, 0.1, 0.1, rng));
  // la brouette de minerai, à l'ouest
  out.push(...moved(turned(barrow(rng, [hole, hi, lo], 6), 0.4), -0.7, 0.95));
  // l'outillage : pic et pelle appuyés, une pile de rondins d'étai
  out.push(rod([-1.35, 0.1, 0], [-1.2, 0.0, 0.7], 0.02, 0.018, "polePale", 5), rock("steel", -1.2, 0.0, 0.7, 0.16, 0.03, 0.04, rng, 0.05, 0));
  out.push(rod([-1.3, 0.35, 0], [-1.18, 0.25, 0.75], 0.02, 0.018, "polePale", 5), box("steel", 0.12, 0.04, 0.16, -1.18, 0.25, 0.72));
  [[1.0, -1.15, 0.07], [1.0, -0.95, 0.07], [1.0, -1.05, 0.2]].forEach(([x, y, z]) => out.push(...trunk([x - 0.4, y, z], [x + 0.4, y, z], 0.085, "log", "logCut", 6)));
  if (ore === "coal") out.push(...[0, 1].map((i) => cyl("wickerDark", 0.12, 0.2, 1.1 - i * 0.28, 1.25, 0, 9, 0.15)), rock("coalHi", 1.1, 1.25, 0.2, 0.12, 0.12, 0.07, rng, 0.2, 0), rock("coal", 0.82, 1.25, 0.2, 0.12, 0.12, 0.07, rng, 0.2, 0));
  else out.push(box("steel", 0.22, 0.12, 0.08, 1.1, 1.25, 0), box("steel", 0.22, 0.12, 0.08, 1.1, 1.25, 0.09));
  return out;
}

/** Bas fourneau : tour d'argile à bandes, bouche noire à braises, soufflet de peau, tas de minerai et de charbon, lingots, fumée. 2 × 2. */
const basFourneau: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [pad("earthDark", 0.95, 1, 1, 0.012, 0, 18)];
  const cx = 0, cy = -0.12;
  for (let i = 0; i < 9; i++) {
    const t = (i / 9) * Math.PI * 2, k = 0.1 + 0.03 * rng();
    out.push(rock(i % 2 ? "stone" : "stoneDark", cx + 0.55 * Math.cos(t), cy + 0.55 * Math.sin(t), k * 0.55, k * 1.15, k, k * 0.85, rng, 0.14));
  }
  out.push({ shape: "lathe", sides: 12, role: "clay", pos: [cx, cy, 0.04], profile: [[0.52, 0], [0.44, 0.35], [0.35, 0.78], [0.28, 1.1], [0.34, 1.16], [0.34, 1.22], [0.22, 1.22]] });
  for (const [z, r] of [[0.28, 0.47], [0.58, 0.4], [0.88, 0.32]]) out.push(cyl("clayDark", r, 0.06, cx, cy, z, 12));
  // la bouche : l'arc noir et la braise devant
  out.push(box("dark", 0.28, 0.14, 0.32, cx, cy - 0.44, 0.08), box("ember", 0.2, 0.03, 0.12, cx, cy - 0.52, 0.1), box("clayPale", 0.4, 0.06, 0.06, cx, cy - 0.45, 0.4));
  out.push(cyl("ash", 0.18, 0.02, cx, cy - 0.68, 0.0, 10), cyl("ember", 0.1, 0.03, cx, cy - 0.68, 0.02, 8));
  out.push(cyl("fire", 0.07, 0.2, cx, cy - 0.68, 0.04, 6, 0.005), cyl("flame", 0.04, 0.14, cx + 0.03, cy - 0.68, 0.04, 5, 0.003));
  // la braise et la flamme du gueulard
  out.push(cyl("ember", 0.18, 0.025, cx, cy, 1.225, 10), cyl("fire", 0.13, 0.4, cx, cy, 1.23, 7, 0.008), cyl("flame", 0.08, 0.28, cx + 0.04, cy + 0.02, 1.23, 6, 0.005));
  out.push(...smoke(cx + 0.05, cy, 1.55, 4, rng, 0.13));
  // le soufflet de peau à l'ouest, relié par une tuyère d'argile
  out.push(box("plankB", 0.46, 0.24, 0.04, -0.64, 0.3, 0.12, 0.3), box("plankB", 0.46, 0.24, 0.04, -0.64, 0.3, 0.29, 0.3), rock("hide", -0.64, 0.3, 0.18, 0.28, 0.19, 0.09, rng, 0.1, 1));
  out.push(rod([-0.8, 0.4, 0.33], [-0.55, 0.55, 0.4], 0.02, 0.02, "pole", 5), rod([-0.46, 0.2, 0.2], [-0.3, -0.02, 0.2], 0.04, 0.05, "clay", 6));
  // tas de minerai (gris-bleu) et de charbon (noir), au sud
  out.push(...heap(["oreIron", "oreIronHi", "oreIronDark"], 0.45, 0.58, 0.28, 0.18, 8, 0.11, 0.2, rng));
  out.push(...heap(["coal", "coalHi", "coalDark"], -0.3, 0.75, 0.28, 0.18, 8, 0.1, 0.2, rng));
  // les lingots de fer (le tas de sortie) et deux éclats de scorie
  const n = Math.ceil(fill * 5);
  for (let i = 0; i < 5; i++) {
    const rz = (hr() - 0.5) * 0.3;
    if (i < n) out.push(box(i % 2 ? "ingot" : "ingotB", 0.3, 0.1, 0.07, 0.62 + (i > 2 ? 0.0 : 0), -0.62 + 0.1 * (i % 3) - 0.0, 0 + 0.07 * Math.floor(i / 3), rz));
  }
  out.push(rock("slag", 0.35, -0.75, 0.03, 0.1, 0.08, 0.05, rng, 0.2, 0), rock("slag", 0.82, -0.2, 0.03, 0.12, 0.09, 0.05, rng, 0.2, 0));
  return out;
};

// ---------- les maisons de rondins ----------

/** Une cabane de rondins à coins croisés : murs, porte au nord, volet, cheminée de pierre, tas de bois. `hx`, `hy` : demi-côtés du mur. */
function cabin(rng: Rng, v: number, hx: number, hy: number, courses: number, roof: "planks" | "thatch", ridgeAlongY: boolean): Primitive[] {
  const out: Primitive[] = [];
  const r = 0.09, pitch = 0.17;
  // les rondins des murs, un rang sur deux croisé aux coins
  for (let c = 0; c < courses; c++) {
    const z = 0.02 + r + c * pitch, over = 0.12 + (c % 2) * 0.03;
    const longX = c % 2 === 0;
    const role = c % 3 === 0 ? "log" : c % 3 === 1 ? "logB" : "logC";
    for (const s of [-1, 1]) {
      const a = longX ? hx + over : hx - 0.0, b = longX ? hy : hy + over;
      if (longX) out.push(...trunk([-a, s * hy, z], [a, s * hy, z], r, role, "logCut", 6));
      else out.push(...trunk([s * hx, -b, z], [s * hx, b, z], r, role, "logCut", 6));
    }
  }
  const top = 0.02 + courses * pitch;
  out.push(box("dark", hx * 2 - 0.15, hy * 2 - 0.15, 0.02, 0, 0, top - 0.08));
  // le toit
  const H = 0.55 + 0.05 * rng(), z0 = top - 0.02;
  const ra = roof === "planks" ? ["roofWood", "roofWoodB", "roofWoodB"] : ["thatch", "thatchB", "thatchB"];
  const len = (ridgeAlongY ? hy : hx) * 2 + 0.38, wid = (ridgeAlongY ? hx : hy) * 2 + 0.2;
  const g = gable(ra[0], ra[1], ra[2], 0, 0, z0, len, wid, H, 5, roof === "planks" ? 0.045 : 0.075);
  out.push(...(ridgeAlongY ? turned(g, Math.PI / 2) : g));
  // la porte au nord, entre deux jambages, et un auvent de planches
  const dy = -hy - r - 0.01;
  out.push(box("dark", 0.38, 0.05, 0.56, 0, dy, 0.03), box("woodDark", 0.08, 0.06, 0.6, -0.24, dy, 0.03), box("woodDark", 0.08, 0.06, 0.6, 0.24, dy, 0.03), box("woodDark", 0.56, 0.06, 0.07, 0, dy, 0.6));
  out.push(box("plank", 0.6, 0.24, 0.05, 0, dy - 0.17, 0.0));
  // le volet et la cheminée de pierres
  out.push(box("plankB", 0.04, 0.3, 0.26, hx + r + 0.01, 0.0, 0.3), box("dark", 0.03, 0.2, 0.18, hx + r + 0.03, 0.0, 0.34));
  const sx = v === 2 ? -1 : 1;
  const chy = ridgeAlongY ? hy * 0.45 : 0.0, chx = ridgeAlongY ? 0.0 : sx * hx * 0.5;
  out.push(box("stone", 0.36, 0.36, 0.7, chx, chy, z0 + 0.45), box("stoneDark", 0.4, 0.4, 0.06, chx, chy, z0 + 1.1), box("dark", 0.2, 0.2, 0.02, chx, chy, z0 + 1.16));
  out.push(...smoke(chx + 0.02, chy, z0 + 1.28, 2, rng, 0.08));
  return out;
}

/** Cabane de bois A : petite maison de rondins, toit de planches, 2 × 3 (largeur 2 en x, longueur 3 en y). */
const cabaneA: Piece = (_p, rng, _hr, _f, v) => {
  const out: Primitive[] = [pad("earth", 1.42, 0.7, 1.02)];
  out.push(...cabin(rng, v, 0.78, 1.08, 4, "planks", true));
  // une pile de bûches contre le mur sud
  [[-0.35, 1.38, 0.08], [-0.05, 1.38, 0.08], [-0.2, 1.38, 0.24]].forEach(([x, y, z]) => out.push(...trunk([x, y - 0.1, z], [x, y + 0.09, z], 0.075, "log", "logCut", 6)));
  return out;
};

/** Cabane de bois B : grande maison de rondins, toit de chaume, 3 × 3. */
const cabaneB: Piece = (_p, rng, _hr, _f, v) => {
  const out: Primitive[] = [pad("earth", 1.46)];
  out.push(...cabin(rng, v, 1.08, 1.0, 5, "thatch", false));
  [[1.15, 1.27, 0.08], [1.4, 1.27, 0.08], [1.28, 1.27, 0.24]].forEach(([x, y, z]) => out.push(...trunk([x, y - 0.1, z], [x, y + 0.1, z], 0.075, "log", "logCut", 6)));
  out.push(...barrel(-1.25, 1.2, 0.34, 0.14));
  return out;
};

const PIECES: Record<string, Piece> = {
  cordier, charpentier, tailleur, graveur, relais, grenier,
  mine_fer: (_p, rng, hr, fill) => mine(rng, hr, fill, "iron"),
  mine_charbon: (_p, rng, hr, fill) => mine(rng, hr, fill, "coal"),
  bas_fourneau: basFourneau, cabane_a: cabaneA, cabane_b: cabaneB,
  ...LOT2,
  ...MONUMENTS,
};

/** Le numéro de variante (0 à 2) que cache la graine de la tuile « Piece » du look (voir tileSeed de generate.ts, look.seed = 1). */
function variantOfSeed(seed: number): number {
  const base = (Math.imul(1, 7919) + (hashName("Piece") % 100000)) | 0, v = Math.round((seed - base) / 104729);
  return v >= 0 && v <= 2 ? v : (seed >>> 0) % 3;
}

/** Les noms des pièces que le kit sait dessiner. */
export const HAMEAU_PIECES = Object.keys(PIECES);

export const hameau: BuildingArchetype = {
  id: "hameau",
  label: "Hamlet: the age 2 buildings (workshops, mines, furnace, granary, relay, log cabins)",
  defaults: HAMEAU_DEFAULTS,
  palette: {
    earth: "#7a6040", earthDark: "#5b4631", spoil: "#5a4a3a", dark: "#17110d", pitDark: "#0d0a08",
    woodB: "#8a6038", log: "#7a5636", logB: "#6e4c30", logC: "#85603c", logCut: "#e6c48a", woodDark: "#5c3d22", woodCut: "#f2cf94",
    wood: "#95683d", plank: "#a37a4a", plankB: "#8f6a3f", plankPale: "#c29c68", wall: "#9c7648",
    roofWood: "#8c6a42", roofWoodB: "#7a5a37", thatch: "#a8935c", thatchB: "#8f7b48",
    pole: "#6e4f30", polePale: "#a58257", rope: "#c9ad7c", ropeDark: "#6e5a3f", wheel: "#7a5636",
    stone: "#8f908b", stoneTop: "#b4b4ac", stoneDark: "#6b6c68", cut: "#a8a395", cutB: "#989383", cutTop: "#b9b4a6", steel: "#8b9299",
    hide: "#a37a52", hideB: "#8a6240", fibre: "#c9ae62", fibreB: "#b39a4e", wicker: "#c4a05a", wickerDark: "#8d6e34",
    sawdust: "#d9be8a", barkPale: "#b88d5c", barkDark: "#8a6a45",
    paintRed: "#8e4a30", paintOchre: "#b08a46", paintBlue: "#4c6b73", paintCream: "#e2d9c0", paintBlack: "#2a2220",
    clay: "#a37459", clayDark: "#85604a", clayPale: "#bf9d80", ash: "#3a3532", ember: "#ff7a1c", fire: "#ff8a2a", flame: "#ffd76a",
    smoke: "#8d8a86", smokeB: "#a3a09b",
    oreIron: "#5d6a78", oreIronHi: "#8795a4", oreIronDark: "#434e5a", coal: "#222226", coalHi: "#3b3b42", coalDark: "#141416",
    ingot: "#7b6c5d", ingotB: "#6b5f54", slag: "#3d3733",
    brick: "#9a5f45", brickB: "#8a5640", brickPale: "#ad7a5c", tar: "#1c1815", water: "#5d6e72", linen: "#d3c79f", linenB: "#bfb184",
    flax: "#b3ac74", flaxB: "#a0985f", flaxFlower: "#7d8aa0", resin: "#c28a3a", resinDark: "#8d6226", pine: "#6f5136", clayWet: "#9d6c4a", clayWetB: "#8d5f40",
    wool: "#cbbf9f", woolDark: "#7a6a52", needle: "#4e5b3b", tarHi: "#3a332d",
    bronze: "#a9703a", bronzeHi: "#d9a45a",
  },
  materials: {
    earth: "plain", earthDark: "plain", spoil: "plain", dark: "plain", pitDark: "plain",
    log: "bark", logB: "bark", logC: "bark", logCut: "wood", woodDark: "wood", woodCut: "wood",
    wood: "wood", woodB: "wood", plank: "wood", plankB: "wood", plankPale: "wood", wall: "wood", roofWood: "wood", roofWoodB: "wood",
    thatch: "thatch", thatchB: "thatch", pole: "bark", polePale: "bark", rope: "plain", ropeDark: "plain", wheel: "wood",
    stone: "rock", stoneTop: "rock", stoneDark: "rock", cut: "masonry", cutB: "masonry", cutTop: "masonry", steel: "plain",
    hide: "hide", hideB: "hide", fibre: "thatch", fibreB: "thatch", wicker: "thatch", wickerDark: "thatch",
    sawdust: "plain", barkPale: "bark", barkDark: "bark", clay: "plaster", clayDark: "plaster", clayPale: "plaster",
    ash: "rock", ember: "plain", fire: "fire", flame: "fire", smoke: "plain", smokeB: "plain",
    oreIron: "rock", oreIronHi: "rock", oreIronDark: "rock", coal: "rock", coalHi: "rock", coalDark: "rock", ingot: "plain", ingotB: "plain", slag: "rock",
    brick: "masonry", brickB: "masonry", brickPale: "masonry", tar: "plain", water: "plain", linen: "plain", linenB: "plain",
    flax: "thatch", flaxB: "thatch", resin: "plain", resinDark: "plain", pine: "bark", clayWet: "plain", clayWetB: "plain", wool: "hide", woolDark: "hide", needle: "leaf", tarHi: "plain", bronze: "plain", bronzeHi: "plain",
  },
  generate(params: ParamTree, _shape: TileShape, ctx: KitContext): Primitive[] {
    const name = String(params.piece ?? "cordier");
    const make = PIECES[name] ?? PIECES.cordier;
    const fill = clamp01(pick(params.fill, subRng(ctx.seed, "remplissage"), 60) / 100);
    const v = variantOfSeed(ctx.seed);
    const prims = make(params, subRng(ctx.seed, "hameau"), subRng(1, "hameau-tas"), fill, v);
    // trois variantes : le dessin tel quel, son miroir est-ouest, puis son miroir nord-sud (la porte passe au sud)
    if (v === 1) return mirrored(prims, "x");
    if (v === 2) return mirrored(prims, "y");
    return prims;
  },
};

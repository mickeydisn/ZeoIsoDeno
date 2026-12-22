/**
 * Le kit « bourg » : les bâtiments de l'âge 3 (colombages, brique, tuile, enduit clair et poutres sombres).
 * Le paramètre `piece` choisit l'objet :
 *   alchimiste 3×3, forge 3×3, charpenterie 3×3, maison_colombages 3×3, four_pain 3×3
 *   cueilleur_ble 2×2, entrepot 4×4, roue_eau 2×3 (au bord de l'eau), beffroi 3×3
 * Mêmes conventions que le kit « hameau » (repère x est, y sud, z haut, origine au centre de l'emprise ;
 * `fill` 0 à 100 = le tas de sortie ; tout reste DANS l'emprise). Il reprend les outils de hameau_outils.ts
 * et les couleurs du hameau (bois, pierre, fer...), et y ajoute l'enduit, les poutres sombres et les tuiles.
 */
import { pick, subRng } from "../../../asset/voxelEnv/params.ts";
import type { Primitive, Vec3 } from "../../../asset/voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../types.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { bundle, ground, rock, rod } from "./camp.ts";
import { hameau, variantOfSeed } from "./hameau.ts";
import { barrel, barrow, beam, board, box, clamp01, cyl, heap, ladder, mirrored, moved, post, sack, shed, smoke, stairs, trestle, trunk, turned, type Rng } from "./hameau_outils.ts";
import { vial, VIALS } from "./hameau_lot3.ts";

export const BOURG_DEFAULTS: ParamTree = {
  piece: "maison_colombages",
  fill: 60,
  shade: { faceJitter: 0.05, heightAO: 0.16 },
};

type Piece = (p: ParamTree, rng: Rng, hr: Rng, fill: number, v: number) => Primitive[];

const noise = (i: number): number => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

// ---------- les outils du bourg ----------

/** Un toit de tuiles à deux pans, faîtage le long de x, centré en (cx, cy), l'égout à z0. Les tuiles elles-mêmes sont dessinées par la matière « tiles ». */
export function tileRoof(cx: number, cy: number, z0: number, len: number, wid: number, H: number, rows = 5, seed = 1, core = "plasterB"): Primitive[] {
  const out: Primitive[] = [], hw = wid / 2 - 0.03, alpha = Math.atan2(H, hw), seg = Math.hypot(H, hw) / rows;
  out.push({
    shape: "hull", role: core, pos: [cx, cy, z0],
    planes: [[1, 0, 0, len / 2 * 0.97], [-1, 0, 0, len / 2 * 0.97], [0, 0, -1, 0], [0, H / hw, 1, H * 0.95], [0, -H / hw, 1, H * 0.95]],
  });
  for (const s of [-1, 1]) {
    for (let j = 0; j < rows; j++) {
      const t = (j + 0.5) / rows, r = noise(seed * 7 + j * 13 + s * 3);
      out.push({
        shape: "box", size: [len - 0.03 * r, seg * 1.22, 0.05], role: r < 0.25 ? "tileC" : (j + (s > 0 ? 1 : 0)) % 2 ? "tile" : "tileB",
        pos: [cx, cy + s * hw * (1 - t), z0 + H * t + 0.004 * j - 0.01], rot: [-s * alpha, 0, 0],
      });
    }
  }
  out.push(box("tileRidge", len + 0.04, 0.13, 0.07, cx, cy, z0 + H - 0.02));
  return out;
}

/** Les poutres sombres d'un mur (colombage) de a à b, vu du côté `n` : lisses basse et haute, poteaux, croix de Saint-André en alternance. */
export function wallBeams(a: [number, number], b: [number, number], n: [number, number], z0: number, h: number, panel = 0.5, role = "beam"): Primitive[] {
  const out: Primitive[] = [], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m = Math.max(1, Math.round(L / panel)), off = 0.03;
  const P = (t: number, z: number): Vec3 => [a[0] + u[0] * L * t + n[0] * off, a[1] + u[1] * L * t + n[1] * off, z];
  out.push(beam(role, P(0, z0 + 0.025), P(1, z0 + 0.025), 0.06), beam(role, P(0, z0 + h - 0.03), P(1, z0 + h - 0.03), 0.06));
  for (let i = 0; i <= m; i++) out.push(beam(role, P(i / m, z0), P(i / m, z0 + h), 0.055));
  for (let i = 0; i < m; i++) {
    if (i % 2 === 0) out.push(beam(role, P(i / m, z0 + 0.03), P((i + 1) / m, z0 + h - 0.03), 0.04));
    else out.push(beam(role, P((i + 1) / m, z0 + 0.03), P(i / m, z0 + h - 0.03), 0.04));
  }
  return out;
}

/** Une ouverture à plat sur un mur (fenêtre, porte) : centre (x, y) au pied, côté `n`. */
export function opening(role: string, x: number, y: number, z: number, w: number, h: number, n: [number, number]): Primitive {
  return n[0] !== 0 ? box(role, 0.03, w, h, x + n[0] * 0.02, y, z) : box(role, w, 0.03, h, x, y + n[1] * 0.02, z);
}

/** Les quatre murs d'une maison à colombages : corps d'enduit, poutres, soubassement de pierre. [x0, x1] × [y0, y1], un étage de hauteur h au-dessus de z0. */
export function timberHouse(x0: number, x1: number, y0: number, y1: number, z0: number, h: number, panel = 0.5): Primitive[] {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return [
    box("plaster", x1 - x0, y1 - y0, h, cx, cy, z0),
    ...wallBeams([x0, y1], [x1, y1], [0, 1], z0, h, panel), ...wallBeams([x0, y0], [x1, y0], [0, -1], z0, h, panel),
    ...wallBeams([x1, y0], [x1, y1], [1, 0], z0, h, panel), ...wallBeams([x0, y0], [x0, y1], [-1, 0], z0, h, panel),
  ];
}

const bricksBond = (x0: number, x1: number, y0: number, y1: number, z0: number, h: number): Primitive[] => {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, out: Primitive[] = [box("brick", x1 - x0, y1 - y0, h, cx, cy, z0)];
  // trois bandeaux de brique pâle : ils se lisent de loin
  for (const k of [0.3, 0.65]) out.push(box("brickPale", x1 - x0 + 0.03, y1 - y0 + 0.03, 0.05, cx, cy, z0 + h * k));
  return out;
};

/** Une cheminée de brique qui dépasse du toit. */
const chimney = (x: number, y: number, z0: number, h: number, rng: Rng, lit = false): Primitive[] => [
  box("brick", 0.3, 0.3, h, x, y, z0), box("brickPale", 0.38, 0.38, 0.06, x, y, z0 + h - 0.02), box("dark", 0.2, 0.2, 0.02, x, y, z0 + h + 0.04),
  ...(lit ? [cyl("ember", 0.09, 0.02, x, y, z0 + h + 0.04, 8)] : []), ...smoke(x + 0.02, y, z0 + h + 0.16, 2, rng, 0.09),
];

/** Une fenêtre à volets : vitre sombre, deux volets, une tablette. */
const windowAt = (x: number, y: number, z: number, n: [number, number], w = 0.24, h = 0.28): Primitive[] => {
  const alongX = n[1] !== 0, d = w / 2 + 0.07;
  const sh = (s: number): Primitive => alongX ? box("shutter", 0.1, 0.035, h, x + s * d, y + n[1] * 0.03, z) : box("shutter", 0.035, 0.1, h, x + n[0] * 0.03, y + s * d, z);
  return [opening("glass", x, y, z, w, h, n), sh(-1), sh(1), alongX ? box("woodDark", w + 0.1, 0.07, 0.03, x, y + n[1] * 0.04, z - 0.03) : box("woodDark", 0.07, w + 0.1, 0.03, x + n[0] * 0.04, y, z - 0.03)];
};

/** Une porte basse de bois : battant sombre et linteau. */
const doorAt = (x: number, y: number, z: number, n: [number, number], w = 0.32, h = 0.5): Primitive[] => [
  opening("woodDark", x, y, z, w, h, n), opening("beam", x, y, z + h, w + 0.14, 0.06, n),
];

/** Une palissade basse de piquets et de lisses, de a à b. */
function fenceLine(a: [number, number], b: [number, number], h = 0.3, gap?: [number, number]): Primitive[] {
  const out: Primitive[] = [], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(L / 0.35));
  for (let i = 0; i <= m; i++) {
    const t = i / m, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
    if (gap && t > gap[0] && t < gap[1]) continue;
    out.push(post(x, y, h, 0.025, "pole", 5));
  }
  for (const z of [h * 0.45, h * 0.85]) out.push(rod([a[0], a[1], z], [b[0], b[1], z], 0.016, 0.016, "polePale", 4));
  return out;
}

/** Un chou, une salade : une boule verte aplatie. */
const veg = (x: number, y: number, rng: Rng, role = "cabbage"): Primitive => rock(role, x, y, 0.07, 0.1, 0.1, 0.07, rng, 0.2, 0);

// ---------- les maisons et ateliers ----------

/** Maison à colombages : deux étages d'enduit clair et de poutres sombres, toit de tuiles, cheminée de brique, jardinet et puits. 3 × 3. */
const maison: Piece = (_p, rng) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 401)];
  out.push(box("stone", 2.14, 1.54, 0.14, 0, -0.35, 0));
  out.push(...timberHouse(-1.0, 1.0, -1.05, 0.35, 0.14, 0.62), ...timberHouse(-1.05, 1.05, -1.1, 0.4, 0.76, 0.55));
  out.push(beam("beamB", [-1.07, 0.42, 0.74], [1.07, 0.42, 0.74], 0.08), beam("beamB", [-1.07, -1.12, 0.74], [1.07, -1.12, 0.74], 0.08));
  out.push(...tileRoof(0, -0.35, 1.28, 2.5, 2.0, 0.72, 5, 1));
  out.push(...chimney(-0.7, -0.55, 1.5, 0.85, rng));
  out.push(...doorAt(0.45, 0.35, 0.14, [0, 1]), box("stone", 0.6, 0.26, 0.05, 0.45, 0.5, 0), ...windowAt(-0.45, 0.35, 0.3, [0, 1]), ...windowAt(-0.45, 0.4, 0.86, [0, 1]), ...windowAt(0.45, 0.4, 0.86, [0, 1]));
  out.push(...windowAt(1.0, -0.4, 0.3, [1, 0]), ...windowAt(1.05, -0.4, 0.86, [1, 0]));
  // le jardinet : clôture basse, deux planches de choux, un puits, un tas de bûches, des fleurs
  out.push(...fenceLine([-1.4, 1.4], [1.4, 1.4], 0.3, [0.28, 0.4]), ...fenceLine([-1.4, 0.75], [-1.4, 1.4]), ...fenceLine([1.4, 0.75], [1.4, 1.4]));
  for (const [bx, w] of [[-0.75, 0.8], [0.0, 0.7]]) {
    out.push(box("earthDark", w, 0.34, 0.04, bx, 1.05, 0));
    for (let i = 0; i < 4; i++) out.push(veg(bx - w / 2 + 0.12 + i * ((w - 0.24) / 3), 1.05, rng, i % 2 ? "cabbage" : "cabbageB"));
  }
  out.push(cyl("stone", 0.22, 0.3, 1.0, 0.95, 0, 9, 0.2), cyl("water", 0.15, 0.012, 1.0, 0.95, 0.29, 9), post(0.8, 0.95, 0.62, 0.03, "log"), post(1.2, 0.95, 0.62, 0.03, "log"), box("tile", 0.6, 0.32, 0.04, 1.0, 0.95, 0.62), box("tileRidge", 0.6, 0.05, 0.05, 1.0, 0.95, 0.69));
  for (let i = 0; i < 3; i++) out.push(...trunk([-1.35, 0.58 + i * 0.0, 0.07 + 0.14 * i], [-1.1, 0.58 + i * 0.0, 0.07 + 0.14 * i], 0.07, i % 2 ? "log" : "logB", "logCut", 6, 2));
  for (let i = 0; i < 5; i++) out.push(rock(["flowerR", "flowerY", "flowerW"][i % 3], -0.1 + i * 0.17, 1.28, 0.05, 0.045, 0.045, 0.04, rng, 0.1, 0));
  return out;
};

/** Forge : atelier à colombages ouvert au sud sur son foyer, grande cheminée rougeoyante ; dehors l'enclume sur son billot, l'auge de trempe, le tas de charbon, les barres de fer (le tas de sortie). 3 × 3. */
const forge: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earthDark", 1.44, 1, 1, 402)];
  out.push(box("stone", 2.2, 1.3, 0.12, -0.25, -0.8, 0));
  // trois murs seulement : le nord, l'ouest, l'est ; le sud reste ouvert sur quatre poteaux
  const x0 = -1.3, x1 = 0.8, y0 = -1.4, y1 = -0.2;
  out.push(box("plaster", x1 - x0, 0.12, 0.7, (x0 + x1) / 2, y0 + 0.06, 0.12), box("plaster", 0.12, y1 - y0, 0.7, x0 + 0.06, (y0 + y1) / 2, 0.12), box("plaster", 0.12, y1 - y0, 0.7, x1 - 0.06, (y0 + y1) / 2, 0.12));
  out.push(...wallBeams([x0, y0], [x1, y0], [0, -1], 0.12, 0.7), ...wallBeams([x0, y0], [x0, y1], [-1, 0], 0.12, 0.7), ...wallBeams([x1, y0], [x1, y1], [1, 0], 0.12, 0.7));
  out.push(...[x0, -0.5, x1 - 0.1].map((x) => post(x + 0.05, y1, 0.82, 0.055, "beam", 6)));
  out.push(...tileRoof(-0.25, -0.8, 0.84, 2.4, 1.34, 0.58, 5, 2));
  // le foyer sous le toit et la grande cheminée de pierre, la braise en haut
  out.push(box("stoneDark", 0.8, 0.5, 0.32, -0.7, -1.05, 0.12), box("ember", 0.5, 0.3, 0.04, -0.7, -1.05, 0.44), box("dark", 0.5, 0.06, 0.2, -0.7, -0.78, 0.12));
  out.push(box("stone", 0.44, 0.44, 1.5, -0.95, -1.15, 0.9), box("stoneDark", 0.52, 0.52, 0.07, -0.95, -1.15, 2.36), cyl("ember", 0.14, 0.03, -0.95, -1.15, 2.43, 8), cyl("fire", 0.1, 0.3, -0.95, -1.15, 2.44, 6, 0.01), cyl("flame", 0.06, 0.2, -0.93, -1.15, 2.44, 5, 0.005));
  out.push(...smoke(-0.93, -1.15, 2.7, 3, rng, 0.1));
  // l'enclume sur son billot, le marteau, les étincelles
  const ax = 0.0, ay = 0.62;
  out.push(cyl("log", 0.22, 0.34, ax, ay, 0, 9, 0.2), cyl("logCut", 0.2, 0.012, ax, ay, 0.34, 9));
  out.push(box("iron", 0.17, 0.12, 0.07, ax, ay, 0.35), box("iron", 0.12, 0.1, 0.07, ax, ay, 0.42), box("ironHi", 0.42, 0.15, 0.07, ax, ay, 0.49), rod([ax + 0.2, ay, 0.525], [ax + 0.42, ay, 0.525], 0.06, 0.012, "iron", 6));
  out.push(rod([ax - 0.22, ay + 0.14, 0.56], [ax - 0.02, ay + 0.2, 0.58], 0.02, 0.018, "polePale", 5), box("iron", 0.1, 0.07, 0.07, ax - 0.04, ay + 0.2, 0.585));
  for (let i = 0; i < 4; i++) out.push(box("ember", 0.03, 0.03, 0.02, ax + 0.05 * i - 0.08, ay - 0.2 + 0.06 * (i % 2), 0.01 + 0.0));
  // l'auge de trempe, pleine d'eau, et le seau
  out.push(box("plankB", 0.85, 0.42, 0.26, -1.0, 0.72, 0), box("water", 0.74, 0.32, 0.012, -1.0, 0.72, 0.26), box("woodDark", 0.9, 0.05, 0.05, -1.0, 0.5, 0.27), ...barrel(-1.3, 0.1, 0.3, 0.12));
  // le tas de charbon et l'échelle de bois
  out.push(...heap(["soot", "sootHi", "coalDark"], 1.0, 0.3, 0.3, 0.28, 8, 0.12, 0.25, rng), box("plank", 0.5, 0.3, 0.05, 1.0, 0.3, 0));
  // le râtelier d'outils sur l'est : tenailles, marteaux, pinces pendus à une barre
  for (const y of [0.85, 1.35]) out.push(post(1.38, y, 0.7, 0.035, "pole"));
  out.push(rod([1.38, 0.82, 0.62], [1.38, 1.38, 0.62], 0.025, 0.025, "polePale", 5));
  for (let i = 0; i < 5; i++) out.push(rod([1.38, 0.9 + i * 0.1, 0.6], [1.38, 0.9 + i * 0.1, 0.32], 0.012, 0.012, "iron", 4), box("iron", 0.04, 0.06, 0.05, 1.38, 0.9 + i * 0.1, 0.3));
  // les barres et fers à cheval finis : le tas de sortie, au sud-est
  const n = Math.ceil(fill * 9);
  for (let i = 0; i < 9; i++) {
    const l = Math.floor(i / 3), k = i % 3, j = hr() * 0.02;
    if (i < n) out.push(box(i % 2 ? "ironBar" : "ironHi", 0.55, 0.075, 0.05, 0.4 + 0.0 + j, 1.05 + k * 0.1, 0.01 + l * 0.055, 0.0));
  }
  return out;
};

/** Charpenterie : auvent de tuiles sur poteaux, une ossature de mur couchée au sol et prête à lever, un tripode de levage avec sa poutre suspendue, tréteaux, piles de planches (le tas de sortie). 3 × 3. */
const charpenterie: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 403)];
  out.push(...shed(-1.36, 0.3, -1.36, -0.5, 0.82, 1.2, "tile", "tileB", 4));
  for (let i = 0; i < 4; i++) out.push(board("plankPale", -0.8 + (i % 2) * 0.05, -1.05 + (i - 1.5) * 0.0, 0.04 + 0.045 * i, 1.2, 0.5, 0.05 * (rng() - 0.5)));
  // l'ossature de mur couchée : lisse basse et haute, quatre poteaux, deux croix, chevilles
  const fx0 = -0.05, fx1 = 1.3, fy0 = 0.05, fy1 = 0.8, z = 0.04;
  for (const y of [fy0, fy1]) out.push(box("woodNew", fx1 - fx0, 0.11, 0.09, (fx0 + fx1) / 2, y, z));
  for (let i = 0; i < 4; i++) out.push(box("woodNew", 0.1, fy1 - fy0, 0.08, fx0 + 0.05 + i * ((fx1 - fx0 - 0.1) / 3), (fy0 + fy1) / 2, z + 0.005));
  out.push(beam("woodNewB", [fx0 + 0.05, fy0, z + 0.09], [fx0 + 0.5, fy1, z + 0.09], 0.07), beam("woodNewB", [fx1 - 0.05, fy0, z + 0.09], [fx1 - 0.5, fy1, z + 0.09], 0.07));
  for (let i = 0; i < 4; i++) for (const y of [fy0, fy1]) out.push(cyl("woodCut", 0.022, 0.02, fx0 + 0.05 + i * ((fx1 - fx0 - 0.1) / 3), y, z + 0.09, 6));
  // le tripode de levage et la grosse poutre qui pend
  const tx = -0.85, ty = 0.65;
  for (let i = 0; i < 3; i++) {
    const t = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
    out.push(rod([tx + 0.55 * Math.cos(t), ty + 0.5 * Math.sin(t), 0], [tx, ty, 1.45], 0.045, 0.035, "pole", 6));
  }
  out.push(cyl("iron", 0.07, 0.08, tx, ty, 1.38, 8), rod([tx - 0.02, ty, 1.38], [tx - 0.3, ty, 0.62], 0.012, 0.012, "rope", 4), rod([tx + 0.02, ty, 1.38], [tx + 0.34, ty, 0.62], 0.012, 0.012, "rope", 4));
  out.push(rod([tx - 0.5, ty, 0.52], [tx + 0.56, ty, 0.52], 0.07, 0.07, "woodNew", 6));
  // un tréteau avec sa poutre équarrie à l'est, la hache et la scie
  out.push(...trestle(1.0, -0.8, 0.5, 0.6), ...trestle(1.0, -0.3, 0.5, 0.6));
  out.push(box("woodNewB", 0.2, 1.3, 0.2, 1.0, -0.55, 0.5), box("woodCut", 0.1, 0.8, 0.02, 1.0, -0.55, 0.7), rod([0.65, -0.9, 0.0], [0.82, -0.95, 0.5], 0.02, 0.018, "polePale", 5), box("iron", 0.12, 0.04, 0.08, 0.84, -0.96, 0.46));
  for (let i = 0; i < 6; i++) out.push(rock("sawdust", 0.4 + rng() * 0.9, -0.5 - rng() * 0.8, 0.005, 0.07, 0.05, 0.012, rng, 0.2, 0));
  // les planches rabotées, en piles croisées : le tas de sortie, au sud
  const layers = Math.ceil(fill * 8);
  for (let k = 0; k < layers; k++) for (let j = 0; j < 3; j++) {
    const off = (hr() - 0.5) * 0.02, r = (j + k) % 2 ? "plankPale" : "plankB";
    if (k % 2 === 0) out.push(board(r, 0.55 + off, 1.1 + (j - 1) * 0.16, 0.05 + k * 0.045, 0.85, 0.15));
    else out.push(board(r, 0.55 + (j - 1) * 0.2, 1.1 + off, 0.05 + k * 0.045, 0.15, 0.6));
  }
  out.push(box("woodDark", 0.1, 0.55, 0.05, 0.2, 1.1, 0), box("woodDark", 0.1, 0.55, 0.05, 0.9, 1.1, 0));
  return out;
};

/** Poste de blé : le champ mûr (rangs dorés) à l'est, la partie fauchée à l'ouest avec ses gerbes debout, une faux, un panier d'épis, une botte ronde. 2 × 2. */
const cueilleurBle: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earth", 0.97, 1, 1, 404)];
  // le blé encore debout : six rangs de touffes serrées (tiges dorées, épis plus clairs et penchés), sur un sol labouré
  out.push(box("earthDark", 1.2, 1.62, 0.03, 0.38, -0.12, 0));
  for (let i = 0; i < 6; i++) {
    const y = -0.78 + i * 0.28;
    for (let k = 0; k < 8; k++) {
      const x = -0.12 + k * 0.145 + (rng() - 0.5) * 0.03, h = 0.34 + 0.08 * rng(), j = (rng() - 0.5) * 0.04;
      out.push(rock((i + k) % 2 ? "wheat" : "wheatB", x, y + j, h * 0.5, 0.075, 0.085, h * 0.5, rng, 0.18, 0), rock("wheatEar", x + 0.01, y + j, h * 0.96, 0.06, 0.07, 0.1, rng, 0.2, 0));
    }
  }
  // la partie fauchée : chaume, trois gerbes dressées et liées
  for (let i = 0; i < 6; i++) out.push(box("stubble", 0.5, 0.16, 0.05, -0.62, -0.78 + i * 0.28, 0.0, (rng() - 0.5) * 0.1));
  [[-0.62, -0.5], [-0.78, 0.0], [-0.5, 0.35]].forEach(([x, y], k) => {
    for (let i = 0; i < 4; i++) {
      const t = (i / 4) * 6.28 + k;
      out.push(...bundle(x + 0.06 * Math.cos(t), y + 0.06 * Math.sin(t), 0.02, 0.06, 0.56, [0.15 * Math.cos(t), 0.15 * Math.sin(t)], i % 2 ? "wheat" : "wheatB", "rope", rng));
    }
    out.push(rock("wheatEar", x, y, 0.55, 0.1, 0.1, 0.07, rng, 0.2, 0));
  });
  // la faux appuyée sur un piquet, le panier d'épis, la botte ronde (le tas de sortie)
  out.push(post(-0.95, 0.75, 0.55, 0.035, "pole"), rod([-0.9, 0.75, 0.0], [-0.65, 0.78, 0.95], 0.02, 0.016, "polePale", 5), box("iron", 0.4, 0.03, 0.05, -0.5, 0.78, 0.97, 0.2));
  out.push(cyl("wicker", 0.15, 0.2, -0.62, 0.78, 0, 9, 0.18), ...[0, 1, 2, 3, 4].map((i) => rock("wheatEar", -0.62 + 0.06 * Math.cos(i * 1.2), 0.78 + 0.06 * Math.sin(i * 1.2), 0.2, 0.08, 0.08, 0.06, rng, 0.2, 0)));
  const n = Math.ceil(fill * 3);
  for (let i = 0; i < 3; i++) {
    const j = hr() * 0.03;
    if (i < n) out.push({ shape: "frustum", r0: 0.19, r1: 0.19, h: 0.3, sides: 10, role: i % 2 ? "wheat" : "wheatB", pos: [-0.1 + i * 0.35, 0.76 + j, 0.2], rot: [0, Math.PI / 2, 0] }, { shape: "frustum", r0: 0.195, r1: 0.195, h: 0.03, sides: 10, role: "rope", pos: [0.0 + i * 0.35, 0.76 + j, 0.2], rot: [0, Math.PI / 2, 0] });
  }
  return out;
};

/** Four à pain : grand dôme de brique à gueule ardente et cheminée, fournil de colombages à toit de tuiles, table de pain doré, pelle, sacs de farine. 3 × 3. */
const fourAPain: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 405)];
  // le fournil : petit corps d'enduit à l'ouest, toit de tuiles
  out.push(box("stone", 1.7, 1.3, 0.12, -0.6, -0.8, 0), ...timberHouse(-1.4, 0.2, -1.4, -0.2, 0.12, 0.65), ...tileRoof(-0.6, -0.8, 0.77, 1.75, 1.3, 0.55, 5, 3));
  out.push(...doorAt(-0.6, -0.2, 0.12, [0, 1]), ...windowAt(-1.05, -0.2, 0.3, [0, 1]));
  out.push(...chimney(-1.1, -1.0, 1.0, 0.75, rng));
  // le four : un dôme de briques sur un socle, gueule noire cintrée, cheminée de brique
  const ox = 0.92, oy = -0.55;
  out.push(box("brickB", 1.0, 1.0, 0.3, ox, oy, 0), { shape: "lathe", sides: 12, role: "brick", pos: [ox, oy, 0.3], profile: [[0.5, 0], [0.48, 0.12], [0.4, 0.28], [0.26, 0.4], [0.1, 0.46], [0, 0.48]] } as Primitive);
  for (const [z, r] of [[0.05, 0.5], [0.22, 0.44], [0.36, 0.32]]) out.push(cyl("brickPale", r, 0.035, ox, oy, 0.3 + z, 12));
  out.push(box("dark", 0.34, 0.14, 0.26, ox, oy + 0.42, 0.34), box("brickPale", 0.46, 0.08, 0.06, ox, oy + 0.44, 0.58), box("ember", 0.2, 0.03, 0.08, ox, oy + 0.5, 0.36));
  out.push(cyl("brickPale", 0.11, 0.55, ox, oy - 0.1, 0.65, 8, 0.085), ...smoke(ox + 0.03, oy - 0.1, 1.3, 3, rng, 0.09));
  out.push(cyl("fire", 0.07, 0.18, ox, oy + 0.55, 0.36, 6, 0.005), cyl("flame", 0.04, 0.12, ox, oy + 0.55, 0.36, 5, 0.003));
  // la table de façonnage et les pains : le tas de sortie
  out.push(box("plank", 1.2, 0.5, 0.05, -0.3, 0.8, 0.36), ...[[-0.85, 0.6], [0.25, 0.6], [-0.85, 1.0], [0.25, 1.0]].map(([x, y]) => post(x, y, 0.36, 0.035, "pole", 5)));
  const n = Math.ceil(fill * 10);
  for (let i = 0; i < 10; i++) {
    const c = i % 5, r = Math.floor(i / 5), j = hr() * 0.02;
    if (i < n) out.push(rock(i % 3 ? "bread" : "breadB", -0.75 + c * 0.22 + j, 0.68 + r * 0.24, 0.41 + 0.05, 0.1, 0.075, 0.06, rng, 0.08, 0), box("flour", 0.07, 0.015, 0.008, -0.75 + c * 0.22 + j, 0.68 + r * 0.24, 0.5));
  }
  // la pelle à pain, les sacs de farine, les bûches, la huche
  out.push(rod([0.4, 0.62, 0.0], [0.62, 0.85, 0.85], 0.022, 0.02, "polePale", 5), cyl("plank", 0.11, 0.02, 0.63, 0.87, 0.84, 8));
  out.push(sack("flour", 0.9, 0.95, 0, 0.26, rng), sack("flour", 1.15, 0.8, 0, 0.22, rng), sack("flourB", 1.05, 1.2, 0, 0.2, rng));
  [[1.25, 0.2, 0.07], [1.25, 0.2 + 0.0, 0.2]].forEach(([x, y, z], i) => out.push(...trunk([x - 0.0, y - 0.15, z], [x + 0.0, y + 0.3, z], 0.07, i ? "logB" : "log", "logCut", 6, 2)));
  out.push(...trunk([1.1, -0.4 + 0.0, 0.07], [1.1, 0.05, 0.07], 0.07, "log", "logCut", 6, 2));
  return out;
};

/** Entrepôt : long bâtiment de brique et de poutres, grand toit de tuiles, portes charretières, quai de planches chargé de caisses, tonneaux et sacs (le tas de sortie), potence de levage. 4 × 4. */
const entrepot: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...moved(ground("earth", 1.95, 1, 1, 406, 0.9), 0, 0.05)];
  const x0 = -1.8, x1 = 1.8, y0 = -1.75, y1 = 0.55;
  out.push(box("stone", x1 - x0 + 0.1, y1 - y0 + 0.1, 0.16, 0, (y0 + y1) / 2, 0), ...bricksBond(x0, x1, y0, y1, 0.16, 0.95));
  for (const x of [x0, -0.9, 0.0, 0.9, x1]) out.push(beam("beam", [x, y1 + 0.025, 0.16], [x, y1 + 0.025, 1.1], 0.09));
  out.push(beam("beam", [x0, y1 + 0.025, 1.08], [x1, y1 + 0.025, 1.08], 0.1));
  out.push(...tileRoof(0, (y0 + y1) / 2, 1.1, 3.9, 2.55, 0.88, 6, 4, "brickPale"));
  // les portes charretières, les lucarnes de chargement, les trappes de toit
  out.push(box("woodDark", 1.1, 0.04, 0.78, -0.45, y1 + 0.02, 0.16), box("beam", 0.06, 0.05, 0.78, -0.45, y1 + 0.05, 0.16), box("beam", 1.2, 0.05, 0.08, -0.45, y1 + 0.05, 0.94), ...[0, 1].map((i) => beam("beam", [-1.0 + i * 1.1, y1 + 0.05, 0.2], [-0.0 + i * 1.1 - 0.05, y1 + 0.05, 0.92], 0.04)));
  out.push(box("woodDark", 0.5, 0.04, 0.4, 1.0, y1 + 0.02, 0.5), box("woodDark", 0.4, 0.04, 0.5, 1.0, y1 + 0.02, 0.5));
  for (const x of [-1.1, 1.1]) out.push(box("tileRidge", 0.42, 0.34, 0.1, x, -0.5, 1.7), box("glass", 0.3, 0.22, 0.015, x, -0.5, 1.8));
  // la potence de levage au coin sud-est : mât, bras et palan
  out.push(post(1.7, 0.85, 1.7, 0.07, "log"), rod([1.7, 0.85, 1.55], [1.7, 1.5, 1.7], 0.05, 0.04, "log", 6), rod([1.7, 1.38, 1.65], [1.7, 1.38, 1.1], 0.012, 0.012, "rope", 4), box("plankB", 0.34, 0.34, 0.2, 1.7, 1.38, 0.9), rod([1.7, 0.85, 0.0], [1.7, 1.2, 1.4], 0.035, 0.03, "pole", 5));
  // le quai : planches, caisses, tonneaux et sacs
  out.push(box("plank", 3.0, 0.8, 0.1, -0.2, 1.0, 0));
  for (let i = 0; i < 7; i++) out.push(box("plankPale", 3.0, 0.1, 0.012, -0.2, 0.67 + i * 0.12, 0.1));
  const n = Math.ceil(fill * 8);
  const crates: [number, number, number][] = [[-1.5, 1.0, 0], [-1.1, 1.05, 0], [-1.3, 1.0, 0.3], [-0.55, 1.15, 0], [-0.1, 1.1, 0], [0.4, 1.15, 0], [0.9, 1.1, 0], [0.4, 1.12, 0.3]];
  crates.forEach(([x, y, z], i) => {
    const rz = (hr() - 0.5) * 0.12;
    if (i < n) out.push(box(i % 2 ? "plank" : "plankB", 0.38, 0.32, 0.3, x, y, 0.1 + z, rz), box("woodDark", 0.4, 0.04, 0.04, x, y, 0.1 + z + 0.26, rz), box("woodDark", 0.04, 0.34, 0.04, x, y, 0.1 + z + 0.1, rz));
  });
  out.push(...barrel(1.2, 1.22, 0.4, 0.17), ...barrel(0.95, 1.5, 0.36, 0.15), sack("fibre", -0.9, 1.55, 0, 0.24, rng), sack("fibreB", -0.6, 1.62, 0, 0.2, rng), sack("fibre", -0.25, 1.55, 0, 0.22, rng));
  out.push(...moved(turned(barrow(rng, ["fibre", "fibreB"], 4), 0.1), -0.9, 1.62));
  return out;
};

/** Roue à eau : grande roue à aubes sur un cours d'eau, face au sud ; le moulin de colombages derrière elle, la goulotte qui l'alimente, les sacs de farine. 2 × 3. */
const roueAEau: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [];
  // l'eau : un bief au sud et sous la roue, bordé de pierres ; les reflets clairs courent d'est en ouest
  out.push(box("mud", 2.0, 1.75, 0.04, 0, 0.575, 0), box("river", 1.9, 1.6, 0.07, 0, 0.575, 0.0), box("riverHi", 1.5, 0.07, 0.012, 0.1, 0.5, 0.07), box("riverHi", 1.2, 0.06, 0.012, -0.25, 0.85, 0.07), box("riverHi", 1.0, 0.06, 0.012, 0.3, 1.15, 0.07), box("riverHi", 0.7, 0.05, 0.012, -0.4, 1.3, 0.07));
  for (let i = 0; i < 9; i++) out.push(rock(i % 2 ? "stone" : "stoneDark", -0.84 + i * 0.21, 1.36, 0.03, 0.11, 0.08, 0.08, rng, 0.2, 0));
  for (let i = 0; i < 4; i++) out.push(rock("stoneDark", -0.86 + (i % 2) * 1.72, -0.25 + i * 0.1, 0.0, 0.09, 0.1, 0.08, rng, 0.2, 0));
  out.push(...moved(ground("earth", 1.0, 0.95, 0.42, 407, 0.9), 0, -0.9));
  // le moulin : un petit corps de colombages, toit de tuiles, porte et sacs
  const x0 = -0.9, x1 = 0.9, y0 = -1.38, y1 = -0.45;
  out.push(box("stone", x1 - x0 + 0.06, y1 - y0 + 0.06, 0.12, 0, (y0 + y1) / 2, 0), ...timberHouse(x0, x1, y0, y1, 0.12, 0.7), ...tileRoof(0, (y0 + y1) / 2, 0.8, 1.9, 1.0, 0.5, 5, 5));
  out.push(...windowAt(-0.55, y1, 0.32, [0, 1]), ...chimney(-0.55, -1.05, 1.05, 0.5, rng));
  // la roue : axe nord-sud contre le moulin ; jante en seize segments, huit rayons de chaque côté, aubes radiales
  const hubZ = 0.98, R = 0.82, wy = 0.0, wd = 0.34, N = 16;
  const pt = (k: number, r: number): [number, number] => [r * Math.cos((k * 2 * Math.PI) / N), hubZ + r * Math.sin((k * 2 * Math.PI) / N)];
  out.push(rod([0, y1, hubZ], [0, wy + wd / 2 + 0.06, hubZ], 0.06, 0.06, "woodDark", 8));
  for (let k = 0; k < N; k++) {
    const [ax, az] = pt(k, R), [bx, bz] = pt(k + 1, R), l = Math.hypot(bx - ax, bz - az), th = Math.atan2(-(bz - az), bx - ax);
    for (const s of [-1, 1]) out.push(box("woodB", l + 0.02, 0.05, 0.07, (ax + bx) / 2, wy + s * (wd / 2 - 0.03), (az + bz) / 2, 0, 0, th));
    const [px, pz] = pt(k + 0.5, R + 0.03);
    out.push(box(k % 2 ? "plank" : "plankB", 0.2, wd, 0.05, px, wy, pz, 0, 0, -((k + 0.5) * 2 * Math.PI) / N));
  }
  for (let k = 0; k < 8; k++) {
    const [px, pz] = pt(k * 2, R - 0.02);
    for (const s of [-1, 1]) out.push(rod([0, wy + s * (wd / 2 - 0.04), hubZ], [px, wy + s * (wd / 2 - 0.04), pz], 0.03, 0.024, "woodDark", 5));
  }
  out.push(rod([0, wy - wd / 2 - 0.04, hubZ], [0, wy + wd / 2 + 0.04, hubZ], 0.09, 0.09, "woodDark", 8));
  // la goulotte de bois qui amène l'eau au-dessus de la roue, sur ses chevalets, venue de l'est
  const gz = hubZ + R + 0.14;
  out.push(box("plankB", 1.1, 0.3, 0.06, 0.45, wy, gz), box("plankB", 1.1, 0.04, 0.13, 0.45, wy - 0.17, gz), box("plankB", 1.1, 0.04, 0.13, 0.45, wy + 0.17, gz), box("riverHi", 1.1, 0.24, 0.012, 0.45, wy, gz + 0.05));
  for (const y of [wy - 0.12, wy + 0.12]) out.push(rod([0.95, y, 0], [0.95, y, gz], 0.035, 0.035, "pole", 5));
  // la meule dressée, la porte du moulin et les sacs de farine : le tas de sortie, au sud-ouest du moulin
  out.push(cyl("stoneTop", 0.3, 0.1, -0.7, -0.2, 0.0, 12), cyl("stone", 0.07, 0.11, -0.7, -0.2, 0.1, 6), box("woodDark", 0.3, 0.03, 0.5, 0.55, y1 + 0.02, 0.12), box("beam", 0.44, 0.06, 0.07, 0.55, y1 + 0.03, 0.62));
  const n = Math.ceil(fill * 4);
  for (let i = 0; i < 4; i++) if (i < n) out.push(sack(i % 2 ? "flour" : "flourB", 0.8 + 0.0, -0.28 + 0.18 * i - 0.0, 0.0, 0.2, rng));
  void hr;
  return out;
};

/** Beffroi : tour de pierre, étage de la cloche ouvert sur quatre arcs avec sa cloche de cuivre, haut toit pyramidal de tuiles et girouette, porte de bois, parvis pavé. 3 × 3. */
const beffroi: Piece = (_p, rng) => {
  const out: Primitive[] = [...ground("pave", 1.44, 1, 1, 408, 0.88)];
  // la tour : socle évasé, fût de pierre, porte au sud, meurtrières
  out.push(box("cutB", 1.8, 1.8, 0.2, 0, 0, 0), box("cut", 1.56, 1.56, 1.6, 0, 0, 0.2));
  for (const z of [0.55, 1.0, 1.45]) out.push(box("cutTop", 1.6, 1.6, 0.05, 0, 0, z));
  out.push(box("woodDark", 0.4, 0.05, 0.62, 0, 0.8, 0.2), box("beam", 0.5, 0.06, 0.08, 0, 0.82, 0.82), ...stairs("cut", "cutTop", 0, 0.9, 0.7, 2, 0.05, 0.14));
  for (const [x, z] of [[-0.45, 1.05], [0.45, 1.05]]) out.push(box("dark", 0.07, 0.04, 0.3, x, 0.8, z));
  for (const s of [-1, 1]) out.push(box("dark", 0.04, 0.07, 0.3, s * 0.78, 0.0, 1.05));
  out.push(box("cutB", 1.8, 1.8, 0.1, 0, 0, 1.8), ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => box("cut", 0.28, 0.28, 0.14, sx * 0.76, sy * 0.76, 1.9))));
  // l'étage de la cloche : quatre poteaux d'angle, garde-corps, la cloche de cuivre
  const bz = 1.9;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) out.push(box("beam", 0.14, 0.14, 0.7, sx * 0.62, sy * 0.62, bz), beam("beamB", [sx * 0.62, sy * 0.62, bz + 0.12], [sx * 0.3, sy * 0.62, bz + 0.4], 0.06), beam("beamB", [sx * 0.62, sy * 0.62, bz + 0.12], [sx * 0.62, sy * 0.3, bz + 0.4], 0.06));
  for (const s of [-1, 1]) out.push(box("beam", 1.4, 0.07, 0.07, 0, s * 0.62, bz + 0.22), box("beam", 0.07, 1.4, 0.07, s * 0.62, 0, bz + 0.22));
  out.push(rod([-0.62, 0, bz + 0.62], [0.62, 0, bz + 0.62], 0.05, 0.05, "beam", 6));
  out.push({ shape: "lathe", sides: 10, role: "copper", pos: [0, 0, bz + 0.2], profile: [[0.27, 0], [0.24, 0.1], [0.17, 0.22], [0.1, 0.3], [0.06, 0.38], [0, 0.4]] }, cyl("copperDark", 0.275, 0.025, 0, 0, bz + 0.2, 10), rod([0, 0, bz + 0.58], [0, 0, bz + 0.62], 0.03, 0.03, "iron", 5));
  // la haute flèche : pyramide de tuiles à quatre pans, boule de cuivre et girouette
  out.push({ shape: "lathe", sides: 4, phase: Math.PI / 4, role: "tile", pos: [0, 0, bz + 0.66], profile: [[1.06, 0], [1.02, 0.05], [0.62, 0.55], [0.24, 0.98], [0, 1.2]] });
  out.push({ shape: "lathe", sides: 4, phase: Math.PI / 4, role: "tileB", pos: [0, 0, bz + 0.69], profile: [[1.0, 0.0], [0.6, 0.55], [0.22, 0.99], [0, 1.2]] });
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; out.push(beam("tileRidge", [0.04 * Math.cos(a), 0.04 * Math.sin(a), bz + 1.84], [1.0 * Math.cos(a), 1.0 * Math.sin(a), bz + 0.7], 0.06)); }
  out.push(rock("copper", 0, 0, bz + 1.92, 0.08, 0.08, 0.08, rng, 0.05, 0), rod([0, 0, bz + 1.95], [0, 0, bz + 2.3], 0.014, 0.01, "iron", 4), box("copper", 0.3, 0.02, 0.1, 0.14, 0, bz + 2.2));
  // des bancs et des tonneaux sur le parvis, des bannières
  out.push(box("plank", 0.6, 0.18, 0.05, -1.05, 1.1, 0.2), post(-1.25, 1.1, 0.2, 0.03, "pole", 5), post(-0.85, 1.1, 0.2, 0.03, "pole", 5), ...barrel(1.2, 1.15, 0.36, 0.15));
  out.push(post(-0.55, 1.25, 1.0, 0.03, "pole"), box("paintRed", 0.28, 0.02, 0.5, -0.55, 1.25, 0.5));
  return out;
};

/** Alchimiste : tour ronde de pierre à toit conique de tuiles, un alambic de cuivre sur son fourneau, des fioles des quatre couleurs, des herbes qui sèchent. 3 × 3. */
const alchimiste: Piece = (_p, rng, hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 409)];
  // la tour ronde : pierre, deux bandeaux, porte, étroites fenêtres, toit conique de tuiles et pointe
  const tx = -0.4, ty = -0.52;
  out.push({ shape: "lathe", sides: 12, role: "cut", pos: [tx, ty, 0], profile: [[0.82, 0], [0.76, 0.2], [0.72, 1.3], [0.8, 1.38], [0.8, 1.45]] });
  for (const z of [0.5, 0.95]) out.push(cyl("cutTop", 0.76, 0.045, tx, ty, z, 12));
  out.push({ shape: "lathe", sides: 12, role: "tile", pos: [tx, ty, 1.45], profile: [[0.9, 0], [0.84, 0.06], [0.52, 0.45], [0.27, 0.78], [0.08, 1.0], [0, 1.05]] });
  out.push({ shape: "lathe", sides: 12, role: "tileB", pos: [tx, ty, 1.47], phase: 0.26, profile: [[0.85, 0], [0.52, 0.45], [0.27, 0.78], [0.08, 1.0], [0, 1.04]] });
  out.push(rod([tx, ty, 2.45], [tx, ty, 2.85], 0.02, 0.012, "iron", 4), rock("copper", tx, ty, 2.47, 0.07, 0.07, 0.07, rng, 0.05, 0), box("copper", 0.24, 0.02, 0.08, tx + 0.12, ty, 2.75));
  out.push(box("woodDark", 0.32, 0.06, 0.55, tx, ty + 0.77, 0.15, 0), box("beam", 0.42, 0.07, 0.07, tx, ty + 0.79, 0.7), box("glass", 0.12, 0.05, 0.3, tx + 0.5, ty + 0.6, 0.85, 0.6), box("glass", 0.12, 0.05, 0.3, tx - 0.5, ty + 0.6, 0.85, -0.6));
  out.push(cyl("tileC", 0.2, 0.3, tx + 0.55, ty - 0.45, 1.35, 8, 0.18), cyl("dark", 0.13, 0.02, tx + 0.55, ty - 0.45, 1.65, 8), ...smoke(tx + 0.55, ty - 0.45, 1.8, 3, rng, 0.09).map((p) => ({ ...p, role: p.role === "smoke" ? "smokeG" : "smokeGB" })));
  // l'alambic de cuivre sur son fourneau de brique : cucurbite, chapiteau, long col, serpentin, récipient
  const ax = 0.85, ay = 0.35;
  out.push(box("brick", 0.62, 0.5, 0.34, ax, ay, 0), box("brickPale", 0.68, 0.56, 0.04, ax, ay, 0.34), box("dark", 0.2, 0.04, 0.18, ax, ay + 0.26, 0.06), box("ember", 0.14, 0.02, 0.06, ax, ay + 0.285, 0.08));
  out.push({ shape: "lathe", sides: 10, role: "copper", pos: [ax - 0.05, ay, 0.38], profile: [[0.18, 0], [0.24, 0.1], [0.26, 0.24], [0.2, 0.36], [0.11, 0.44], [0.07, 0.5], [0.0, 0.5]] });
  out.push(cyl("copperDark", 0.19, 0.03, ax - 0.05, ay, 0.38, 10), rod([ax - 0.05, ay, 0.86], [ax - 0.25, ay - 0.1, 0.8], 0.04, 0.03, "copper", 6), rod([ax - 0.25, ay - 0.1, 0.8], [ax - 0.7, ay - 0.35, 0.55], 0.028, 0.022, "copper", 6));
  out.push(cyl("copper", 0.19, 0.3, ax - 0.95, ay - 0.45, 0.0, 9, 0.17), cyl("copperDark", 0.2, 0.03, ax - 0.95, ay - 0.45, 0.3, 9), ...vial("vialC", ax - 0.75, ay - 0.15, 0.0, 1.0));
  // l'étagère extérieure aux fioles des quatre couleurs, devant la tour
  out.push(box("plank", 1.3, 0.28, 0.04, -0.7, 0.75, 0.42), ...[[-1.3, 0.62], [-0.1, 0.62], [-1.3, 0.88], [-0.1, 0.88]].map(([x, y]) => post(x, y, 0.42, 0.03, "pole", 5)));
  VIALS.forEach((r, i) => out.push(...vial(r, -1.15 + i * 0.3, 0.72, 0.46, 1.1), ...vial(r, -1.0 + i * 0.3, 0.8, 0.46, 0.95)));
  // les herbes qui sèchent en bottes accrochées, le chaudron, les caisses : le tas de sortie, à l'est
  for (let i = 0; i < 4; i++) out.push(...bundle(0.1 + i * 0.17, -1.35, 0.02, 0.06, 0.4, [0.04, 0.0], i % 2 ? "herb" : "herbB", "rope", rng));
  out.push(cyl("iron", 0.22, 0.2, 0.55, -1.05, 0, 9, 0.26), cyl("herb", 0.2, 0.012, 0.55, -1.05, 0.2, 9));
  const n = Math.ceil(fill * 8);
  for (let i = 0; i < 8; i++) {
    const j = hr() * 0.02;
    if (i < n) out.push(...vial(VIALS[i % 4], 0.35 + (i % 4) * 0.17 + j, 1.15 + Math.floor(i / 4) * 0.18, 0.0, 1.0));
  }
  out.push(box("plankB", 0.8, 0.05, 0.1, 0.62, 1.04, 0), box("plankB", 0.8, 0.05, 0.1, 0.62, 1.4, 0));
  return out;
};

const PIECES: Record<string, Piece> = {
  maison_colombages: maison, forge, charpenterie, cueilleur_ble: cueilleurBle, four_pain: fourAPain, entrepot, roue_eau: roueAEau, beffroi, alchimiste,
};

/** Les noms des pièces que le kit sait dessiner. */
export const BOURG_PIECES = Object.keys(PIECES);

export const bourg: BuildingArchetype = {
  id: "bourg",
  label: "Town: the age 3 buildings (half-timbered houses and workshops, bakery, warehouse, water wheel, belfry)",
  defaults: BOURG_DEFAULTS,
  palette: {
    ...hameau.palette,
    plaster: "#dcd2b9", plasterB: "#cdc1a4", beam: "#3b2a1f", beamB: "#4a3526", woodNew: "#b88f5c", woodNewB: "#a37c4a",
    tile: "#a4502c", tileB: "#8f4427", tileC: "#b26038", tileRidge: "#6c3420", shutter: "#587258", glass: "#323d44",
    pave: "#8b867a", cabbage: "#7aa24f", cabbageB: "#628c40", flowerR: "#b4452f", flowerY: "#d4aa38", flowerW: "#e4dfd0",
    iron: "#4c4f53", ironHi: "#6d7176", ironBar: "#5e6266",
    wheat: "#c7a444", wheatB: "#b58f36", wheatEar: "#dcbc5c", stubble: "#a98f50",
    bread: "#b9803f", breadB: "#a46c30", flour: "#dcd2bb", flourB: "#cfc4a8",
    copper: "#c9783a", copperDark: "#8f5128", herb: "#6d8d48", herbB: "#5b7a3b", smokeG: "#7c8780", smokeGB: "#98a59c", waterHi: "#7f9ca0", river: "#3a6878", riverHi: "#6f9aa6", mud: "#4e4a3a",
  },
  materials: {
    ...hameau.materials,
    plaster: "plaster", plasterB: "plaster", beam: "wood", beamB: "wood", woodNew: "wood", woodNewB: "wood",
    tile: "tiles", tileB: "tiles", tileC: "tiles", tileRidge: "tiles", shutter: "wood", glass: "glass", pave: "rock",
    cabbage: "leaf", cabbageB: "leaf", flowerR: "plain", flowerY: "plain", flowerW: "plain",
    iron: "plain", ironHi: "plain", ironBar: "plain", wheat: "thatch", wheatB: "thatch", wheatEar: "thatch", stubble: "thatch",
    bread: "plain", breadB: "plain", flour: "plain", flourB: "plain", copper: "plain", copperDark: "plain", herb: "leaf", herbB: "leaf", smokeG: "plain", smokeGB: "plain", waterHi: "plain", river: "plain", riverHi: "plain", mud: "soil",
  },
  generate(params: ParamTree, _shape: TileShape, ctx: KitContext): Primitive[] {
    const make = PIECES[String(params.piece ?? "maison_colombages")] ?? PIECES.maison_colombages;
    const fill = clamp01(pick(params.fill, subRng(ctx.seed, "remplissage"), 60) / 100);
    const v = variantOfSeed(ctx.seed);
    const prims = make(params, subRng(ctx.seed, "bourg"), subRng(1, "bourg-tas"), fill, v);
    // trois variantes : le dessin tel quel, son miroir est-ouest, puis son miroir nord-sud
    if (v === 1) return mirrored(prims, "x");
    if (v === 2) return mirrored(prims, "y");
    return prims;
  },
};
void ladder;

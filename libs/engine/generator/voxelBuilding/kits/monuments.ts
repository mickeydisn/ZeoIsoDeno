/**
 * Les monuments des âges 2 et 3 (kit « hameau ») : la grande halle 4 × 4 et le beffroi 3 × 3.
 * Mêmes conventions que hameau.ts : x à l'est, y au sud (la porte est au nord, y < 0), z en haut,
 * l'origine au centre de l'emprise, rien ne dépasse de la grille. Pas de disque de terre :
 * le bâtiment pose sur un socle de pierre. Les rôles « fire » et « flame » deviennent de vraies flammes.
 */
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import type { ParamTree } from "../types.ts";
import { rod } from "./camp.ts";
import { box, cyl, gable, mirrored, post, smoke, trunk, type Rng } from "./hameau_outils.ts";

type Piece = (p: ParamTree, rng: Rng, hr: Rng, fill: number, v: number) => Primitive[];

/** Un poteau sculpté et peint de bandes (rouge, ocre, crème), au sommet un chapeau de bois clair. */
function carvedPost(x: number, y: number, h: number, r: number): Primitive[] {
  const out: Primitive[] = [cyl("log", r * 1.15, h, x, y, 0, 9, r)];
  const bands = ["paintRed", "paintCream", "paintOchre", "paintRed"];
  bands.forEach((role, i) => out.push(cyl(role, r * 1.2, h * 0.09, x, y, h * (0.45 + i * 0.12), 9)));
  out.push(cyl("logCut", r * 1.25, 0.05, x, y, h, 9));
  return out;
}

/** Un brasero de pierre avec de vraies flammes. */
function brazier(x: number, y: number, s = 1): Primitive[] {
  return [
    cyl("stoneDark", 0.2 * s, 0.24 * s, x, y, 0, 9, 0.14 * s),
    cyl("ember", 0.13 * s, 0.03, x, y, 0.24 * s, 8),
    cyl("fire", 0.11 * s, 0.26 * s, x, y, 0.25 * s, 7, 0.03 * s),
    cyl("flame", 0.06 * s, 0.2 * s, x, y, 0.27 * s, 6, 0.01 * s),
  ];
}

/** Grande halle : longue salle de rondins sur socle de pierre, grand toit de planches, porche aux poteaux peints, deux braseros, fumée au faîtage. 4 × 4. */
const grandeHalle: Piece = (_p, rng) => {
  const out: Primitive[] = [];
  const L = 3.5, W = 2.5, y0 = 0.15, hx = L / 2, hy = W / 2; // la salle est un peu au sud, le porche au nord
  // le socle de pierre taillée, en deux marches
  out.push(box("cutB", L + 0.3, W + 0.3, 0.12, 0, y0, 0), box("cut", L + 0.1, W + 0.1, 0.1, 0, y0, 0.12), box("cutTop", L + 0.1, W + 0.1, 0.012, 0, y0, 0.22));
  // les murs : un noyau sombre, puis des rangs de rondins épais sur les quatre côtés, bouts qui dépassent aux angles
  const wz = 0.23, rows = 5, rh = 0.15;
  out.push(box("dark", L - 0.1, W - 0.1, rows * rh, 0, y0, wz));
  for (let i = 0; i < rows; i++) {
    const z = wz + 0.08 + i * rh, ov = 0.08 + (i % 2) * 0.06;
    for (const s of [-1, 1]) {
      out.push(...trunk([-hx - ov, y0 + s * hy, z], [hx + ov, y0 + s * hy, z], 0.085, i % 2 ? "logB" : "log", "logCut", 7));
      out.push(...trunk([s * hx, y0 - hy - ov, z], [s * hx, y0 + hy + ov, z], 0.085, i % 2 ? "log" : "logB", "logCut", 7));
    }
  }
  // la grande porte au nord, avec son linteau peint et trois marches
  const dy = y0 - hy;
  out.push(box("dark", 0.85, 0.12, 0.62, 0, dy - 0.04, wz), box("paintRed", 1.1, 0.14, 0.1, 0, dy - 0.07, wz + 0.62), box("paintOchre", 1.1, 0.04, 0.04, 0, dy - 0.15, wz + 0.68));
  for (const s of [-1, 1]) out.push(box("plankB", 0.12, 0.14, 0.66, s * 0.5, dy - 0.07, wz));
  for (let i = 0; i < 3; i++) out.push(box("cut", 1.3 + 0.2 * i, 0.16, 0.07 + 0.0 * i, 0, dy - 0.3 - 0.14 * i, 0.04 * (2 - i)));
  // le porche : deux poteaux peints, une poutre, un petit toit
  const px = 0.8, py = dy - 0.55;
  out.push(...carvedPost(-px, py, 1.1, 0.085), ...carvedPost(px, py, 1.1, 0.085));
  out.push(box("woodDark", 2.0, 0.14, 0.12, 0, py, 1.12));
  out.push(...gable("roofWood", "roofWoodB", "plankB", 0, py + 0.2, 1.24, 2.2, 1.0, 0.28, 3));
  // le grand toit : planches en rangées, bouts de poutres croisés aux pignons, bannières
  const rz = wz + rows * rh - 0.02;
  const RW = W + 0.4, RH = 0.8, rhw = RW / 2 - 0.045, alpha = Math.atan2(RH, rhw), slope = Math.hypot(RH, rhw);
  out.push(...gable("roofWood", "roofWoodB", "plankB", 0, y0, rz, L + 0.34, RW, RH, 6, 0.06));
  // trois bandes peintes qui descendent chaque pan, et le faîtage rouge : on lit la halle de loin
  for (const x of [-1.2, 0, 1.2]) for (const s of [-1, 1]) {
    out.push(box(x === 0 ? "paintOchre" : "paintRed", 0.34, slope * 1.0, 0.04, x, y0 + s * rhw / 2, rz + RH / 2 + 0.11, 0, -s * alpha));
  }
  out.push(box("paintRed", L + 0.45, 0.2, 0.1, 0, y0, rz + RH - 0.03));
  for (const s of [-1, 1]) {
    out.push(rod([s * (hx + 0.05), y0 - 0.5, rz + RH + 0.3], [s * (hx + 0.14), y0 + 0.5, rz + RH - 0.35], 0.04, 0.035, "log", 6));
    out.push(rod([s * (hx + 0.05), y0 + 0.5, rz + RH + 0.3], [s * (hx + 0.14), y0 - 0.5, rz + RH - 0.35], 0.04, 0.035, "log", 6));
    out.push(cyl("paintCream", 0.06, 0.14, s * (hx + 0.12), y0, rz + RH + 0.2, 6));
  }
  out.push(...trunk([-hx - 0.12, y0, rz + RH + 0.04], [hx + 0.12, y0, rz + RH + 0.04], 0.07, "woodDark", "logCut", 7));
  // le trou à fumée du faîtage
  out.push(box("dark", 0.5, 0.35, 0.12, 0.7, y0, rz + RH - 0.1), ...smoke(0.7, y0, rz + RH + 0.1, 3, rng, 0.08));
  // trois mâts à fanions sur le faîtage
  for (const x of [-1.2, 0, 1.2]) out.push(cyl("polePale", 0.03, 0.7, x, y0, rz + RH, 5), box(x === 0 ? "paintBlue" : "paintOchre", 0.3, 0.02, 0.2, x + 0.17, y0, rz + RH + 0.52));
  // deux bannières qui pendent du porche, et les braseros de chaque côté de l'entrée
  for (const [s, role] of [[-1, "paintRed"], [1, "paintBlue"]] as const) {
    out.push(box(role, 0.26, 0.03, 0.62, s * 1.18, py - 0.02, 0.5, 0, 0.04), box("paintCream", 0.26, 0.035, 0.07, s * 1.18, py - 0.03, 0.82));
    out.push(...brazier(s * 1.5, dy - 0.64, 1.1));
  }
  // des tas de bois et un râtelier à lances contre le mur est
  for (let i = 0; i < 3; i++) out.push(...trunk([hx + 0.02, y0 - 0.5 + i * 0.5, 0.1], [hx + 0.23, y0 - 0.5 + i * 0.5, 0.1], 0.08, "log", "logCut", 6));
  out.push(cyl("polePale", 0.03, 0.8, -hx - 0.2, y0 + 0.6, 0.05, 5), cyl("polePale", 0.03, 0.85, -hx - 0.1, y0 + 0.75, 0.05, 5), cyl("polePale", 0.03, 0.78, -hx - 0.21, y0 + 0.82, 0.05, 5));
  return out;
};

/** Beffroi : socle de pierre et de brique, tour de charpente en bois, étage ouvert avec une grande cloche de bronze, toit pointu, brasero au pied, fanion. 3 × 3. */
const beffroi: Piece = (_p, rng) => {
  const out: Primitive[] = [];
  // le pied : pierre de taille, bandeau de brique, brasero et fumée à l'ouest
  out.push(box("cutB", 1.9, 1.9, 0.2, 0, 0, 0), box("cut", 1.7, 1.7, 0.55, 0, 0, 0.2), box("cutTop", 1.74, 1.74, 0.05, 0, 0, 0.75));
  for (let i = 0; i < 3; i++) out.push(box(i % 2 ? "brickB" : "brick", 1.74, 1.74, 0.06, 0, 0, 0.3 + i * 0.16));
  out.push(box("dark", 0.5, 0.08, 0.5, 0, -0.84, 0.2), box("cutTop", 0.7, 0.14, 0.06, 0, -0.84, 0.7));
  for (let i = 0; i < 3; i++) out.push(box("cut", 0.9 + 0.2 * i, 0.16, 0.06, 0, -1.0 - 0.13 * i, 0.04 * (2 - i)));
  // l'étage de bois : quatre gros poteaux qui penchent un peu, croix de Saint-André, planchers
  const z0 = 0.8, z1 = 2.1, b = 0.72, t = 0.5;
  const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [sx, sy] of corners) out.push(rod([sx * b, sy * b, z0], [sx * t, sy * t, z1], 0.1, 0.085, "log", 8));
  for (const s of [-1, 1]) {
    out.push(rod([-b * 0.9, s * b * 0.9, z0 + 0.1], [t * 0.9, s * t * 0.9, z0 + 0.95], 0.04, 0.04, "plankPale", 5));
    out.push(rod([b * 0.9, s * b * 0.9, z0 + 0.1], [-t * 0.9, s * t * 0.9, z0 + 0.95], 0.04, 0.04, "plankPale", 5));
    out.push(rod([s * b * 0.9, -b * 0.9, z0 + 0.1], [s * t * 0.9, t * 0.9, z0 + 0.95], 0.04, 0.04, "plankPale", 5));
  }
  out.push(box("plankB", 1.7, 1.7, 0.1, 0, 0, z0 - 0.02), box("plank", 1.45, 1.45, 0.07, 0, 0, z0 + 0.95), box("woodDark", 1.2, 1.2, 0.1, 0, 0, z1));
  // la galerie du haut, ouverte : garde-corps, la cloche pendue à une poutre, son battant
  const g = 0.88;
  for (const [sx, sy] of corners) out.push(cyl("polePale", 0.045, 0.32, sx * g, sy * g, z1 + 0.1, 6));
  for (const s of [-1, 1]) out.push(box("plankPale", 1.8, 0.06, 0.06, 0, s * g, z1 + 0.28), box("plankPale", 0.06, 1.8, 0.06, s * g, 0, z1 + 0.28));
  out.push(box("plank", 1.9, 1.9, 0.05, 0, 0, z1 + 0.1));
  const cz = z1 + 0.14, top = cz + 0.95;
  for (const s of [-1, 1]) out.push(cyl("log", 0.07, top - cz, s * 0.5, 0, cz, 7, 0.06));
  out.push(...trunk([-0.62, 0, top], [0.62, 0, top], 0.075, "woodDark", "logCut", 7));
  out.push({ shape: "lathe", sides: 12, role: "bronze", pos: [0, 0, top - 0.62], profile: [[0.3, 0], [0.27, 0.12], [0.2, 0.3], [0.13, 0.46], [0.06, 0.55], [0.0, 0.57]] });
  out.push(cyl("bronzeHi", 0.31, 0.04, 0, 0, top - 0.62, 12), cyl("bronzeHi", 0.05, 0.12, 0, 0, top - 0.08, 6), cyl("woodDark", 0.025, 0.14, 0, 0, top - 0.64, 5));
  // le toit pointu en planches, débord large, pointe et fanion
  const rz = top + 0.1, hw = 1.05, H = 1.0;
  out.push({ shape: "hull", role: "roofWood", pos: [0, 0, rz], planes: [[0, 0, -1, 0], [H / hw, 0, 1, H], [-H / hw, 0, 1, H], [0, H / hw, 1, H], [0, -H / hw, 1, H]] });
  out.push(box("roofWoodB", 2.1, 2.1, 0.06, 0, 0, rz - 0.01));
  for (let i = 0; i < 4; i++) {
    const w = (2.0 - i * 0.45) * 0.98;
    out.push(box(i % 2 ? "roofWoodB" : "plankPale", w, w, 0.025, 0, 0, rz + 0.12 + i * 0.2));
  }
  out.push(cyl("polePale", 0.03, 0.55, 0, 0, rz + H - 0.05, 5));
  out.push(box("paintRed", 0.4, 0.02, 0.22, 0.2, 0, rz + H + 0.28, 0), box("paintOchre", 0.4, 0.022, 0.05, 0.2, 0, rz + H + 0.36));
  // le brasero du guet à l'angle nord-ouest du pied, avec de la fumée
  out.push(...brazier(-0.95, -1.05, 1.0), ...smoke(-0.95, -1.05, 0.7, 3, rng, 0.09));
  // une échelle de rondins appuyée au pied de l'étage, côté est
  out.push(rod([1.0, -0.2, 0.75], [0.8, -0.2, z0 + 0.9], 0.025, 0.025, "polePale", 5), rod([1.0, 0.2, 0.75], [0.8, 0.2, z0 + 0.9], 0.025, 0.025, "polePale", 5));
  return out;
};

/** Dessinés face au nord, retournés : la façade regarde la caméra (le sud). */
const facingCamera = (piece: Piece): Piece => (p, rng, hr, fill, v) => mirrored(piece(p, rng, hr, fill, v), "y");

export const MONUMENTS: Record<string, Piece> = { grande_halle: facingCamera(grandeHalle), beffroi: facingCamera(beffroi) };

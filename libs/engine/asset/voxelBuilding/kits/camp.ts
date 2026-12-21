/**
 * Le kit « camp » : les constructions posables de l'âge 1 (préhistoire), toutes
 * dessinées d'un seul tenant autour du centre de leur emprise (1 × 1 ou 2 × 2 cases).
 * Le paramètre `piece` choisit l'objet :
 *   stone_slab    pierre plate (dalle ovale, éclats)            1 × 1
 *   fire_ring     feu de camp (cercle de pierres, braise)       1 × 1
 *   wood_pile     tas de bois, `fill` 0..100 % en 5 paliers     1 × 1
 *   gather_post   poste de cueilleur (billot, hache, râtelier)  2 × 2
 *   stone_post    poste de pierres (traîneau et cailloux)      2 × 2
 *   fibre_post    poste de fibres (claie jaune paille)          2 × 2
 *   totem         mât sculpté et peint                          2 × 2
 *   site          chantier : piquets bleus et corde (`span` cases, `fill` = avancement en %)
 *   log_seats, basket, quern, spear_rack : petits objets de décor autour des huttes
 * Tout reste DANS l'emprise : rien ne dépasse de la grille où le joueur pose.
 * Repère : x vers l'est, y vers le sud, z vers le haut ; l'origine est le centre de l'emprise.
 * Formes rondes seulement : troncs, blobs de pierre, cordes qui pendent.
 */
import { alignZ } from "../../voxelEnv/primitives.ts";
import { pick, pickInt, subRng } from "../../voxelEnv/params.ts";
import type { Primitive, Vec3 } from "../../voxelEnv/types.ts";
import type { ParamTree, TileShape } from "../types.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { bentStick } from "./hut.ts";

export const CAMP_DEFAULTS: ParamTree = {
  piece: "stone_slab",
  /** Remplissage en % : tas de bois (5 paliers), avancement du chantier. */
  fill: 100,
  /** Côté du chantier, en cases. */
  span: 2,
  /** Nombre de petits éléments (éclats, copeaux, cailloux...). */
  count: [6, 9],
  /** Grosseur générale (1 = normal). */
  scale: 1,
  shade: { faceJitter: 0.05, heightAO: 0.16 },
};

/** Les paliers du tas de bois : 0, 25, 50, 75, 100 %. */
export const FILL_LEVELS = 5;
/** Pourcentage (0..100) -> palier 0..4. */
export const fillLevel = (percent: number): number => Math.max(0, Math.min(FILL_LEVELS - 1, Math.round(percent / 25)));

type Rng = () => number;

/** Un bâton droit de a à b, de rayon r0 à r1. */
export function rod(a: Vec3, b: Vec3, r0: number, r1: number, role: string, sides = 7): Primitive {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  return { shape: "frustum", r0, r1, h: Math.hypot(...d), sides, role, pos: a, rot: alignZ(d) };
}

/** Un galet ou une pierre irrégulière (blob), posé en (x, y, z). */
export function rock(role: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, rng: Rng, jitter = 0.16, detail = 1): Primitive {
  return { shape: "blob", detail, role, jitter, seed: Math.floor(rng() * 100000), pos: [x, y, z], rot: [0, 0, rng() * Math.PI * 2], scale: [sx, sy, sz] };
}

/** Un disque plat (ovale si sx != sy), posé au sol. */
export function disc(role: string, r: number, h: number, z = 0, sx = 1, sy = 1, angle = 0, sides = 22): Primitive {
  return { shape: "frustum", r0: r, r1: r, h, sides, role, pos: [0, 0, z], scale: [sx, sy, 1], rot: [0, 0, angle] };
}

/** Terre battue sombre sous l'objet : il se lit sur un sol terne. */
const earth = (r: number, sx = 1, sy = 1): Primitive => disc("earth", r, 0.012, 0, sx, sy, 0);

/** Un tronc couché, entre a et b, avec ses deux bouts clairs. */
export function log(a: Vec3, b: Vec3, r: number, body: string, cut: string): Primitive[] {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), u = d.map((v) => v / l) as Vec3;
  const rot = alignZ(d);
  const cap = (p: Vec3): Primitive => ({ shape: "frustum", r0: r * 0.8, r1: r * 0.8, h: 0.012, sides: 8, role: cut, pos: p, rot });
  return [
    { shape: "frustum", r0: r, r1: r * 0.97, h: l, sides: 8, role: body, pos: a, rot },
    cap([a[0] - u[0] * 0.003, a[1] - u[1] * 0.003, a[2] - u[2] * 0.003]),
    cap([b[0] - u[0] * 0.009, b[1] - u[1] * 0.009, b[2] - u[2] * 0.009]),
  ];
}

/** Une corde molle entre deux points : petits tronçons le long d'une courbe qui pend de `sag`. */
export function rope(a: Vec3, b: Vec3, sag: number, r: number, role: string, pieces = 6): Primitive[] {
  const at = (t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * Math.sin(Math.PI * t)];
  const out: Primitive[] = [];
  for (let i = 0; i < pieces; i++) out.push(rod(at(i / pieces), at((i + 1) / pieces), r, r, role, 5));
  return out;
}

/** Une botte : fagot ficelé en deux endroits, plus large vers le haut (axe z, base en b). */
export function bundle(x: number, y: number, z: number, r: number, h: number, tilt: [number, number], role: string, band: string, rng: Rng): Primitive[] {
  const rot: Vec3 = [tilt[0], tilt[1], rng() * 6];
  return [
    { shape: "frustum", r0: r * 0.7, r1: r * 1.0, h, sides: 9, role, pos: [x, y, z], rot },
    { shape: "frustum", r0: r * 0.74, r1: r * 0.74, h: 0.03, sides: 9, role: band, pos: [x, y, z + h * 0.32], rot },
    { shape: "blob", detail: 0, role, jitter: 0.2, seed: Math.floor(rng() * 9999), pos: [x, y, z + h * 1.0], scale: [r * 1.05, r * 1.05, r * 0.55], rot },
  ];
}

// ---------- les pièces ----------

/** Pierre plate : dalle ovale claire, marteau, éclats autour. 1 × 1. */
function stoneSlab(p: ParamTree, rng: Rng): Primitive[] {
  const a = rng() * Math.PI, k = pick(p.scale, rng, 1);
  const out: Primitive[] = [earth(0.47, 1, 0.95)];
  out.push({ ...rock("stone", 0, 0, 0.05, 0.37 * k, 0.27 * k, 0.085, rng, 0.07), rot: [0, 0, a] });
  out.push({ ...rock("stoneTop", 0.0, 0, 0.104, 0.31 * k, 0.21 * k, 0.03, rng, 0.03), rot: [0, 0, a] });
  // un percuteur rond et deux éclats taillés posés sur la dalle
  out.push(rock("stoneDark", -0.1, 0.03, 0.15, 0.06, 0.055, 0.05, rng, 0.1, 1));
  out.push({ ...rock("flint", 0.1, -0.03, 0.13, 0.075, 0.025, 0.014, rng, 0.08, 0), rot: [0, 0, a + 0.7] });
  out.push({ ...rock("flint", 0.04, 0.07, 0.125, 0.06, 0.02, 0.012, rng, 0.08, 0), rot: [0, 0, a - 0.5] });
  // les éclats qui ont sauté autour
  const n = pickInt(p.count, rng, 7);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2 + rng() * 0.5, d = 0.34 + rng() * 0.11, s = 0.022 + rng() * 0.03;
    out.push(rock(i % 3 ? "flint" : "stoneDark", d * Math.cos(t), d * Math.sin(t) * 0.92, s * 0.5, s * 1.4, s, s * 0.6, rng, 0.2, 0));
  }
  return out;
}

/** Feu de camp : cercle de pierres, cendre, bûches en étoile, braise orange. 1 × 1. */
function fireRing(p: ParamTree, rng: Rng): Primitive[] {
  const out: Primitive[] = [disc("ash", 0.31, 0.02, 0, 1, 1, 0, 18)];
  const n = 10, R = 0.355;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2 + (rng() - 0.5) * 0.15, k = 0.07 + 0.025 * rng();
    out.push(rock(i % 2 ? "stone" : "stoneDark", R * Math.cos(t), R * Math.sin(t), k * 0.55, k * 1.2, k * 1.0, k * 0.85, rng, 0.14));
  }
  // braise : un disque orange vif au cœur, que la flamme du jeu recouvre
  out.push(disc("ember", 0.17, 0.03, 0.02, 1, 1, 0, 14));
  out.push({ shape: "frustum", r0: 0.11, r1: 0.025, h: 0.2, sides: 8, role: "ember", pos: [0, 0, 0.04] });
  // des bûches posées en étoile, leur bout dans la braise
  const logs = 5, off = rng() * 6;
  for (let i = 0; i < logs; i++) {
    const t = off + (i / logs) * Math.PI * 2;
    out.push(...log([0.17 * Math.cos(t), 0.17 * Math.sin(t), 0.025], [0.045 * Math.cos(t), 0.045 * Math.sin(t), 0.12 + 0.02 * (i % 2)], 0.028, "log", "logCut"));
  }
  // la flamme : remplacée dans le jeu par de vraies flammes
  out.push({ shape: "frustum", r0: 0.09, r1: 0.004, h: 0.26, sides: 6, role: "fire", pos: [0, 0, 0.1] });
  out.push({ shape: "frustum", r0: 0.05, r1: 0.003, h: 0.18, sides: 5, role: "flame", pos: [0.03, 0.015, 0.1], rot: [0.1, 0.15, 0.4] });
  return out;
}

/** Tas de bois : rondins en rangs carrés entre quatre piquets ; `fill` donne le palier (0..4 rangs). 1 × 1. */
function woodPile(p: ParamTree, rng: Rng): Primitive[] {
  const level = fillLevel(pick(p.fill, rng, 100));
  const out: Primitive[] = [earth(0.48, 1, 0.98)];
  const r = 0.068, cols = 5, len = 0.74 + 0.03 * rng();
  // quatre piquets d'angle, plus hauts que le tas plein
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const x = sx * (len / 2 + 0.05), y = sy * 0.4;
    out.push({ shape: "frustum", r0: 0.036, r1: 0.03, h: 0.66, sides: 7, role: "woodDark", pos: [x, y, 0] });
    out.push({ shape: "blob", detail: 0, role: "woodDark", jitter: 0.1, seed: 5, pos: [x, y, 0.67], scale: [0.036, 0.036, 0.03] });
  }
  for (let row = 0; row < level; row++) {
    for (let c = 0; c < cols; c++) {
      const y = (c - (cols - 1) / 2) * (2 * r + 0.004), z = r + row * (2 * r - 0.004);
      const sl = (rng() - 0.5) * 0.04, rr = r * (0.94 + 0.12 * rng());
      const role = (row + c) % 2 ? "wood" : "woodB";
      out.push(...log([-len / 2 + sl, y, z], [len / 2 + sl, y + (rng() - 0.5) * 0.01, z], rr, role, "woodCut"));
    }
  }
  // quelques copeaux au pied ; plus de copeaux quand le tas est vide
  const chips = level === 0 ? 6 : 3;
  for (let i = 0; i < chips; i++) {
    const t = rng() * Math.PI * 2, d = 0.3 + rng() * 0.12;
    out.push(rock("woodCut", d * Math.cos(t), d * Math.sin(t) * 0.9, 0.012, 0.035, 0.015, 0.01, rng, 0.2, 0));
  }
  return out;
}

/** Poste de cueilleur : billot avec la hache plantée, râtelier à perches, bûches fendues. 2 × 2. */
function gatherPost(p: ParamTree, rng: Rng): Primitive[] {
  const out: Primitive[] = [earth(0.95, 1, 0.97)];
  // le billot (gros rondin debout) et la hache plantée dedans
  const bx = -0.28, by = 0.22;
  out.push({ shape: "frustum", r0: 0.33, r1: 0.29, h: 0.36, sides: 16, role: "log", pos: [bx, by, 0] });
  out.push({ shape: "frustum", r0: 0.285, r1: 0.285, h: 0.014, sides: 16, role: "woodCut", pos: [bx, by, 0.36] });
  out.push({ shape: "frustum", r0: 0.17, r1: 0.17, h: 0.016, sides: 14, role: "woodB", pos: [bx, by, 0.362] });
  out.push({ shape: "frustum", r0: 0.07, r1: 0.07, h: 0.018, sides: 10, role: "woodCut", pos: [bx, by, 0.364] });
  const ax = rng() * 0.6 - 0.3;
  out.push(rod([bx + 0.12, by - 0.05, 0.34], [bx + 0.12 + 0.28 * Math.sin(ax), by - 0.05 - 0.1, 0.9], 0.026, 0.02, "pole", 7));
  out.push({ shape: "blob", detail: 1, role: "stone", jitter: 0.08, seed: 3, pos: [bx + 0.12 + 0.24 * Math.sin(ax), by - 0.1, 0.8], scale: [0.14, 0.04, 0.085], rot: [0, 0.3, ax * 0.6] });
  // le râtelier au nord : deux fourches, une barre, des perches appuyées
  const ry = -0.72, rx = 0.62;
  for (const s of [-1, 1]) {
    out.push(rod([s * rx, ry, 0], [s * rx * 0.97, ry, 0.68], 0.045, 0.034, "log", 7));
    out.push(rod([s * rx, ry, 0.6], [s * rx + s * 0.07, ry, 0.78], 0.02, 0.016, "log", 5));
  }
  out.push(rod([-rx - 0.1, ry, 0.62], [rx + 0.1, ry, 0.62], 0.032, 0.032, "log", 7));
  const nl = 4;
  for (let i = 0; i < nl; i++) {
    const x = -0.46 + (i * 0.92) / (nl - 1) + (rng() - 0.5) * 0.05;
    out.push(rod([x, ry + 0.34 + 0.04 * rng(), 0.02], [x, ry + 0.02, 0.6 + 0.06 * (i % 2)], 0.022, 0.016, i % 2 ? "pole" : "wood", 6));
  }
  // un morceau de tissu orange sur la barre : la couleur du bois
  out.push({ shape: "box", size: [0.22, 0.014, 0.2], role: "cloth", pos: [0.28, ry + 0.045, 0.43], rot: [0, 0.05, 0.03] });
  // bûches fendues empilées à droite
  const lx = 0.55, ly = 0.45;
  for (let row = 0; row < 3; row++) for (let c = 0; c < 3 - row; c++) {
    const y = ly + (c - (2 - row) / 2) * 0.17, z = 0.075 + row * 0.15;
    out.push(...log([lx - 0.3, y, z], [lx + 0.3, y + (rng() - 0.5) * 0.02, z], 0.082, (row + c) % 2 ? "wood" : "woodB", "woodCut"));
  }
  // copeaux et deux bûches par terre
  const n = pickInt(p.count, rng, 7);
  for (let i = 0; i < n; i++) {
    const t = rng() * Math.PI * 2, d = 0.25 + rng() * 0.35;
    out.push(rock("woodCut", bx + d * Math.cos(t), by + d * Math.sin(t), 0.012, 0.045, 0.02, 0.012, rng, 0.2, 0));
  }
  out.push(...log([-0.85, -0.2, 0.07], [-0.4, -0.45, 0.07], 0.07, "woodB", "woodCut"));
  return out;
}

/** Poste de pierres : traîneau à patins relevés chargé de cailloux gris-bleu, tas à côté. 2 × 2. */
function stonePost(p: ParamTree, rng: Rng): Primitive[] {
  const out: Primitive[] = [earth(0.95, 1, 0.97)];
  // deux patins courbes, relevés à l'avant (vers l'est)
  for (const s of [-1, 1]) {
    out.push(...bentStick([-0.82, s * 0.3 - 0.1, 0.06], [0.1, s * 0.3 - 0.1, 0.035], [0.74, s * 0.3 - 0.1, 0.3], 0.052, 0.04, "pole", 6));
  }
  for (let i = 0; i < 4; i++) {
    const x = -0.62 + i * 0.36;
    out.push(rod([x, -0.46, 0.13], [x, 0.14, 0.13], 0.034, 0.034, "polePale", 6));
  }
  // la charge : un tas de cailloux, les plus clairs dessus
  const n = 12;
  for (let i = 0; i < n; i++) {
    const t = i / n, x = -0.6 + 0.95 * ((i * 0.618) % 1), y = -0.1 + 0.34 * Math.sin(i * 2.1) * (1 - 0.25 * t), k = 0.11 + 0.08 * rng();
    const top = 0.17 + 0.2 * (1 - Math.min(1, (Math.abs(x + 0.1) / 0.55) ** 2 + (Math.abs(y + 0.0) / 0.34) ** 2));
    out.push(rock(i % 3 === 0 ? "stoneTop" : i % 3 === 1 ? "stone" : "stoneDark", x, y - 0.1, top + k * 0.3, k * 1.2, k, k * 0.85, rng, 0.2));
  }
  // la corde de traction, de l'avant du traîneau vers le sol
  out.push(...rope([0.74, -0.1, 0.3], [0.95, 0.42, 0.03], 0.04, 0.02, "rope", 5));
  // un tas de pierres posé à côté, et un marteau de pierre
  const px = 0.35, py = 0.66;
  for (let i = 0; i < 7; i++) {
    const k = 0.1 + 0.07 * rng(), x = px + (rng() - 0.5) * 0.55, y = py + (rng() - 0.5) * 0.3;
    out.push(rock(i % 2 ? "stone" : "stoneTop", x, y, k * 0.55 + (i > 4 ? 0.1 : 0), k * 1.15, k, k * 0.8, rng, 0.2));
  }
  out.push(rock("stoneDark", -0.7, 0.66, 0.06, 0.1, 0.09, 0.07, rng, 0.1));
  out.push(rod([-0.55, 0.66, 0.04], [-0.3, 0.7, 0.05], 0.02, 0.016, "pole", 5));
  return out;
}

/** Poste de fibres : claie de séchage jaune paille chargée de bottes, bottes debout devant. 2 × 2. */
function fibrePost(p: ParamTree, rng: Rng): Primitive[] {
  const out: Primitive[] = [earth(0.95, 1, 0.97)];
  // quatre poteaux courbes, deux longerons, une grille de lattes
  const px = 0.62, py = 0.55, top = 0.62;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    out.push(...bentStick([sx * (px + 0.04) - 0.2, sy * py, 0], [sx * (px + 0.02) - 0.2, sy * py, top * 0.55], [sx * px - 0.2, sy * py, top], 0.04, 0.03, "pole", 3));
  }
  for (const sy of [-1, 1]) out.push(rod([-px - 0.12 - 0.2, sy * py, top], [px + 0.12 - 0.2, sy * py, top], 0.03, 0.03, "pole", 6));
  for (let i = 0; i < 7; i++) {
    const x = -px - 0.2 + (i * 2 * px) / 6;
    out.push(rod([x, -py - 0.05, top + 0.02], [x, py + 0.05, top + 0.02], 0.016, 0.016, "polePale", 5));
  }
  // les bottes couchées en travers de la claie : jaune paille, ficelées de corde
  for (let i = 0; i < 6; i++) {
    const x = -px - 0.2 + 0.12 + (i * (2 * px - 0.24)) / 5, off = (rng() - 0.5) * 0.08;
    out.push({ shape: "frustum", r0: 0.075, r1: 0.085, h: 1.0, sides: 9, role: i % 2 ? "fibre" : "fibreB", pos: [x, -0.5 + off, top + 0.1], rot: [-Math.PI / 2, 0, 0] });
    out.push({ shape: "frustum", r0: 0.088, r1: 0.088, h: 0.03, sides: 9, role: "rope", pos: [x, -0.18, top + 0.1], rot: [-Math.PI / 2, 0, 0] });
    out.push({ shape: "frustum", r0: 0.09, r1: 0.09, h: 0.03, sides: 9, role: "rope", pos: [x, 0.2, top + 0.1], rot: [-Math.PI / 2, 0, 0] });
  }
  // des bottes debout au pied, à droite
  for (let i = 0; i < 4; i++) {
    const x = 0.7 + 0.2 * (i % 2) - 0.1, y = -0.62 + i * 0.4 + (rng() - 0.5) * 0.1;
    out.push(...bundle(x, y, 0, 0.1 + 0.02 * rng(), 0.38 + 0.08 * rng(), [(rng() - 0.5) * 0.2, (rng() - 0.5) * 0.2], i % 2 ? "fibre" : "fibreB", "rope", rng));
  }
  // brins tombés
  const n = pickInt(p.count, rng, 7);
  for (let i = 0; i < n; i++) {
    const t = rng() * Math.PI * 2, d = 0.3 + rng() * 0.6;
    out.push({ ...rock("fibre", -0.2 + d * Math.cos(t) * 0.8, d * Math.sin(t) * 0.75, 0.01, 0.07, 0.012, 0.008, rng, 0.2, 0) });
  }
  return out;
}

/** Totem du clan : gros mât trapu sculpté et peint (visage, crâne à cornes, bras à cornes et plumes), pierres et deux braseros. 2 × 2. */
function totem(p: ParamTree, rng: Rng): Primitive[] {
  // dessiné face au nord, puis retourné : le visage regarde la caméra (le sud)
  return flipY(totemNorth(p, rng));
}

/** Le miroir nord-sud d'une scène (y devient -y). */
function flipY(prims: Primitive[]): Primitive[] {
  return prims.map((q) => {
    const pos = q.pos ?? [0, 0, 0], rot = q.rot ?? [0, 0, 0];
    return { ...q, pos: [pos[0], -pos[1], pos[2]] as Vec3, rot: [-rot[0], rot[1], -rot[2]] as Vec3 };
  });
}

function totemNorth(p: ParamTree, rng: Rng): Primitive[] {
  const k = pick(p.scale, rng, 1) * 1.22; // tall: the biggest landmark of age 1
  const out: Primitive[] = [];
  const R = 0.39, H = (z: number) => z * k;
  const box = (role: string, sx: number, sy: number, sz: number, x: number, y: number, z: number, tilt = 0): Primitive =>
    ({ shape: "box", size: [sx, sy, sz], role, pos: [x, y, z], rot: [0, tilt, 0] });
  const ring = (role: string, z: number, h: number, r = R * 1.08): Primitive => ({ shape: "frustum", r0: r, r1: r, h, sides: 12, role, pos: [0, 0, z] });
  // a few low pebbles and dry tufts: the carved foot stays visible
  for (let i = 0; i < 11; i++) {
    const t = (i / 11) * Math.PI * 2 + rng() * 0.2, r = 0.49, s = 0.055 + 0.025 * rng();
    out.push(rock(i % 2 ? "stone" : "stoneDark", r * Math.cos(t), r * Math.sin(t), s * 0.4, s * 1.3, s * 1.1, s * 0.8, rng, 0.16));
  }
  // the trunk: one continuous weathered log, painted in wide bands
  out.push({ shape: "frustum", r0: R * 1.1, r1: R, h: H(0.22), sides: 16, role: "totemWood", pos: [0, 0, 0] });
  out.push({ shape: "frustum", r0: R, r1: R * 0.97, h: H(1.98), sides: 16, role: "totemWood", pos: [0, 0, H(0.22)] });
  const band = (role: string, z0: number, z1: number) => out.push(ring(role, H(z0), H(z1 - z0), R * 1.012));
  band("totemRed", 0.22, 0.6);
  band("totemRedDark", 0.66, 1.64);
  band("totemRed", 1.7, 2.14);
  for (const z of [0.6, 1.64]) {
    band("totemCream", z, z + 0.06);
    band("totemBlue", z + 0.06, z + 0.11);
  }
  for (let i = 0; i < 9; i++) {
    const t = Math.PI * (0.08 + i * 0.3), r = R * 1.015, z = H(0.02 + rng() * 0.1);
    out.push(rod([r * Math.cos(t), r * Math.sin(t), z], [r * Math.cos(t), r * Math.sin(t), z + H(0.14)], 0.012, 0.005, "totemGrain", 4));
  }
  // the front of the trunk at x: carved features sit on the curve
  const front = (x: number) => -Math.sqrt(Math.max(0, R * R - x * x)) - 0.015;
  const at = (x: number, z: number, lift = 0): Vec3 => [x, front(x) - lift, H(z)];
  const line = (role: string, pts: [number, number][], r: number, lift = 0.01) => {
    for (let i = 1; i < pts.length; i++) out.push(rod(at(pts[i - 1][0], pts[i - 1][1], lift), at(pts[i][0], pts[i][1], lift), r, r, role, 6));
  };
  // a flat almond eye: cream rim, black centre
  const eye = (x: number, z: number, rx: number, rz: number) => {
    const pts: [number, number][] = [[x - rx, z], [x - rx * 0.45, z + rz], [x + rx * 0.45, z + rz], [x + rx, z], [x + rx * 0.45, z - rz], [x - rx * 0.45, z - rz], [x - rx, z]];
    out.push(rock("totemDark", x, front(x), H(z), rx * 0.62, 0.028, rz * 0.7, rng, 0, 1));
    line("totemCream", pts, 0.022, 0.02);
  };
  const tooth = (x: number, z: number, len: number) => out.push(rod(at(x, z, 0.05), at(x, z + len, 0.05), 0.027, 0.004, "totemCream", 4));
  // middle face, the dominant one: large almond eyes, long cream nose, curved red mouth with tight teeth
  for (const s of [-1, 1]) eye(s * 0.175, 1.44, 0.135, 0.085);
  out.push(rod(at(0, 1.56, 0.02), at(0, 1.13, 0.09), 0.028, 0.07, "totemCream", 4));
  for (const [x, z] of [[-0.2, 0.93], [-0.1, 0.875], [0, 0.86], [0.1, 0.875], [0.2, 0.93]]) out.push(rock("totemDark", x, front(x), H(z), 0.085, 0.022, 0.095, rng, 0, 1));
  line("totemRed", [[-0.29, 1.07], [-0.15, 0.99], [0, 0.97], [0.15, 0.99], [0.29, 1.07]], 0.04, 0.035);
  line("totemRed", [[-0.29, 1.07], [-0.18, 0.82], [0, 0.73], [0.18, 0.82], [0.29, 1.07]], 0.04, 0.035);
  for (const x of [-0.18, -0.108, -0.036, 0.036, 0.108, 0.18]) tooth(x, x * x > 0.02 ? 0.99 : 0.965, -0.095);
  for (const x of [-0.072, 0, 0.072]) tooth(x, 0.785, 0.075);
  // lower face: a big red shield pointing down, edged with cream
  line("totemCream", [[-0.29, 0.56], [0, 0.23], [0.29, 0.56], [-0.29, 0.56]], 0.026, 0.035);
  for (let i = 0; i < 4; i++) line("totemDark", [[-0.2 + i * 0.05, 0.5 - i * 0.06], [0.2 - i * 0.05, 0.5 - i * 0.06]], 0.028, 0.012);
  line("totemRed", [[-0.17, 0.51], [0, 0.32], [0.17, 0.51]], 0.035, 0.03);
  // upper face: two large oval rings and a small mouth
  for (const s of [-1, 1]) eye(s * 0.155, 1.93, 0.115, 0.12);
  line("totemCream", [[-0.11, 1.75], [0.11, 1.75]], 0.026, 0.02);
  // rope bindings between the faces
  for (const z of [0.69, 1.6]) for (let i = 0; i < 2; i++) out.push(ring("rope", H(z) + i * 0.03, 0.022, R * 1.07));
  // the arms: a lashed crossbar ending in horns, with long hanging feathers
  const bz = H(2.12);
  out.push(rod([-0.68, 0, bz], [0.68, 0, bz], 0.078, 0.078, "totemWood", 8));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) out.push(rod([s * (0.44 + i * 0.045), 0, bz], [s * (0.465 + i * 0.045), 0, bz], 0.095, 0.095, i % 2 ? "totemRed" : "rope", 8));
    out.push(rope([s * 0.34, -0.09, bz + 0.09], [s * 0.2, -R, bz - 0.12], 0, 0.018, "rope", 1)[0]);
    out.push(rod([s * 0.68, 0, bz], [s * 0.86, 0, bz + 0.07], 0.072, 0.05, "totemBone", 7));
    out.push(rod([s * 0.86, 0, bz + 0.07], [s * 0.95, 0, bz + 0.3], 0.05, 0.008, "totemBone", 7));
    for (let j = 0; j < 3; j++) {
      const x = s * (0.42 + j * 0.13), len = 0.92 - j * 0.14 + rng() * 0.08, sway = s * (0.02 + rng() * 0.07), top = bz - 0.03;
      out.push(rod([x, -0.07, top], [x + sway * 0.5, -0.09, top - len * 0.45], 0.028, 0.065, j === 1 ? "totemRed" : "feather", 4));
      out.push(rod([x + sway * 0.5, -0.09, top - len * 0.45], [x + sway, -0.1, top - len], 0.065, 0.008, j === 1 ? "totemRedDark" : "featherB", 4));
    }
  }
  // the head of the pole: a worn cut top, big horns and a cracked bison skull
  const tz = H(2.36);
  out.push({ shape: "frustum", r0: R * 0.96, r1: R * 0.8, h: 0.14, sides: 12, role: "totemWood", pos: [0, 0, tz - 0.02] });
  out.push({ shape: "frustum", r0: R * 0.78, r1: R * 0.74, h: 0.02, sides: 12, role: "logCut", pos: [0, 0, tz + 0.12] });
  for (const d of [-0.11, 0, 0.11]) out.push(rod([-0.2, d, tz + 0.145], [0.2, d * 0.7, tz + 0.145], 0.01, 0.01, "totemGrain", 3));
  for (const s of [-1, 1]) {
    out.push(rod([s * 0.22, -0.05, tz + 0.02], [s * 0.52, -0.05, tz + 0.1], 0.07, 0.052, "totemBone", 7));
    out.push(rod([s * 0.52, -0.05, tz + 0.1], [s * 0.62, -0.05, tz + 0.42], 0.052, 0.008, "totemBone", 7));
  }
  const sy = -R - 0.09, sk = tz + 0.04;
  out.push(rod([0, sy, sk + 0.13], [0, sy - 0.05, sk - 0.08], 0.19, 0.095, "totemSkull", 4));
  out.push(rod([0, sy - 0.05, sk - 0.08], [0, sy - 0.14, sk - 0.4], 0.095, 0.028, "totemSkull", 5));
  for (const s of [-1, 1]) {
    out.push(rock("totemDark", s * 0.1, sy - 0.14, sk + 0.01, 0.055, 0.03, 0.045, rng, 0, 1));
    out.push(rod([s * 0.13, sy - 0.02, sk + 0.1], [s * 0.3, sy - 0.04, sk + 0.11], 0.042, 0.03, "totemBone", 6));
    out.push(rod([s * 0.3, sy - 0.04, sk + 0.11], [s * 0.34, sy - 0.04, sk + 0.25], 0.03, 0.004, "totemBone", 6));
  }
  out.push(rod([0.012, sy - 0.17, sk + 0.1], [-0.02, sy - 0.18, sk - 0.08], 0.007, 0.007, "totemDark", 3));
  // two rough torches: crooked stakes, a charred wrapped head, a real flame
  for (const s of [-1, 1]) {
    const x = s * 0.84, y = -0.5;
    out.push(rod([x, y, 0], [x + s * 0.06, y - 0.03, 0.4], 0.04, 0.03, "totemWood", 5));
    out.push(rod([x + s * 0.05, y - 0.025, 0.32], [x + s * 0.075, y - 0.038, 0.48], 0.045, 0.062, "totemDark", 6));
    out.push(rod([x + s * 0.05, y - 0.025, 0.34], [x + s * 0.052, y - 0.026, 0.37], 0.055, 0.055, "rope", 6));
    out.push({ shape: "frustum", r0: 0.05, r1: 0.01, h: 0.17, sides: 5, role: "fire", pos: [x + s * 0.075, y - 0.038, 0.47] });
    out.push({ shape: "frustum", r0: 0.025, r1: 0.004, h: 0.12, sides: 4, role: "flame", pos: [x + s * 0.075, y - 0.038, 0.49] });
  }
  return out;
}

/** Chantier : quatre piquets bleus et une corde bleue qui se remplit avec l'avancement. `span` cases de côté. */
function site(p: ParamTree, rng: Rng): Primitive[] {
  const span = Math.max(1, pick(p.span, rng, 2)), h = span / 2 - 0.16, frac = Math.max(0, Math.min(1, pick(p.fill, rng, 0) / 100));
  const out: Primitive[] = [];
  const corners: [number, number][] = [[-h, -h], [h, -h], [h, h], [-h, h]];
  corners.forEach(([x, y], i) => {
    const lean = (rng() - 0.5) * 0.12, top = 0.46 + 0.06 * rng();
    out.push({ shape: "frustum", r0: 0.05, r1: 0.04, h: top, sides: 8, role: "stake", pos: [x, y, 0], rot: [lean, -lean, 0] });
    out.push(rock("stakeTop", x + lean * top * -0.0, y, top + 0.01, 0.062, 0.062, 0.06, rng, 0.04, 1));
    out.push(rock("earth", x, y, 0.01, 0.12, 0.12, 0.02, rng, 0.2, 0));
  });
  // la corde, tronçon par tronçon, dans le sens des aiguilles d'une montre
  const per = Math.max(8, Math.round(span * 6)), total = per * 4, doneUpTo = Math.round(total * frac);
  const at = (e: number, t: number): Vec3 => {
    const [ax, ay] = corners[e], [bx, by] = corners[(e + 1) % 4];
    return [ax + (bx - ax) * t, ay + (by - ay) * t, 0.3 - 0.045 * Math.sin(Math.PI * t)];
  };
  for (let e = 0; e < 4; e++) for (let i = 0; i < per; i++) {
    const idx = e * per + i, a = at(e, i / per), b = at(e, (i + 1) / per);
    if (idx < doneUpTo) out.push(rod(a, b, 0.032, 0.032, "ropeBlue", 6));
    else if (idx % 2 === 0) out.push(rod(a, b, 0.013, 0.013, "ropeGhost", 4));
  }
  // un nœud et un petit tas de terre au coin de départ
  out.push(rock("ropeBlue", -h, -h + 0.04, 0.3, 0.06, 0.06, 0.06, rng, 0.1, 0));
  return out;
}

// ---------- petits objets de décor (sans emprise : à poser librement près des huttes) ----------

/** Rondins-sièges : trois troncs debout, ronds, autour du feu. */
function logSeats(p: ParamTree, rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  const spots: [number, number][] = [[-0.22, -0.18], [0.2, -0.12], [0.0, 0.24]];
  spots.forEach(([x, y], i) => {
    const r = 0.13 + 0.02 * rng(), h = 0.17 + 0.07 * rng();
    out.push({ shape: "frustum", r0: r * 1.08, r1: r, h, sides: 12, role: "log", pos: [x, y, 0] });
    out.push({ shape: "frustum", r0: r * 0.93, r1: r * 0.93, h: 0.012, sides: 12, role: "woodCut", pos: [x, y, h] });
    if (i === 1) out.push({ shape: "frustum", r0: r * 0.5, r1: r * 0.5, h: 0.014, sides: 10, role: "woodB", pos: [x, y, h + 0.002] });
  });
  return out;
}

/** Panier tressé, rond, avec des fruits. */
function basket(p: ParamTree, rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  out.push({ shape: "frustum", r0: 0.12, r1: 0.18, h: 0.2, sides: 14, role: "wicker", pos: [0, 0, 0] });
  out.push({ shape: "frustum", r0: 0.185, r1: 0.185, h: 0.03, sides: 14, role: "wickerDark", pos: [0, 0, 0.19] });
  for (let i = 0; i < 7; i++) {
    const t = rng() * 6.28, d = rng() * 0.09;
    out.push(rock("berry", d * Math.cos(t), d * Math.sin(t), 0.22, 0.045, 0.045, 0.045, rng, 0.05, 0));
  }
  out.push(...bentStick([-0.17, 0, 0.2], [0, 0, 0.5], [0.17, 0, 0.2], 0.014, 0.014, "wickerDark", 5));
  return out;
}

/** Meule : pierre plate ronde, pierre ronde dessus, grains. */
function quern(p: ParamTree, rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  out.push({ shape: "frustum", r0: 0.3, r1: 0.28, h: 0.1, sides: 18, role: "stone", pos: [0, 0, 0] });
  out.push({ shape: "frustum", r0: 0.2, r1: 0.17, h: 0.07, sides: 16, role: "stoneTop", pos: [0, 0, 0.1] });
  out.push(rod([0.06, 0, 0.17], [0.16, 0, 0.3], 0.017, 0.015, "pole", 5));
  for (let i = 0; i < 9; i++) {
    const t = rng() * 6.28, d = 0.22 + rng() * 0.08;
    out.push(rock("fibre", d * Math.cos(t), d * Math.sin(t), 0.1, 0.018, 0.012, 0.01, rng, 0.2, 0));
  }
  return out;
}

/** Porte-lances : trois perches croisées en trépied, lances à pointe de pierre appuyées. */
function spearRack(p: ParamTree, rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  for (let i = 0; i < 3; i++) {
    const t = (i / 3) * Math.PI * 2 + 0.4;
    out.push(rod([0.32 * Math.cos(t), 0.32 * Math.sin(t), 0], [0.02 * Math.cos(t + 1), 0.02 * Math.sin(t + 1), 0.74], 0.022, 0.016, "log", 6));
  }
  for (let i = 0; i < 4; i++) {
    const t = (i / 4) * Math.PI * 2 + 0.9 + rng() * 0.2;
    out.push(rod([0.3 * Math.cos(t), 0.3 * Math.sin(t), 0.01], [0.04 * Math.cos(t), 0.04 * Math.sin(t), 0.8 + 0.06 * (i % 2)], 0.014, 0.01, "pole", 5));
    out.push({ shape: "frustum", r0: 0.03, r1: 0.003, h: 0.1, sides: 5, role: "stone", pos: [0.04 * Math.cos(t), 0.04 * Math.sin(t), 0.8 + 0.06 * (i % 2)] });
  }
  out.push({ shape: "frustum", r0: 0.05, r1: 0.05, h: 0.035, sides: 8, role: "rope", pos: [0, 0, 0.55] });
  return out;
}

const PIECES: Record<string, (p: ParamTree, rng: Rng) => Primitive[]> = {
  stone_slab: stoneSlab, fire_ring: fireRing, wood_pile: woodPile, gather_post: gatherPost, stone_post: stonePost, fibre_post: fibrePost,
  totem, site, log_seats: logSeats, basket, quern, spear_rack: spearRack,
};

/** Les noms des pièces que le kit sait dessiner. */
export const CAMP_PIECES = Object.keys(PIECES);

export const camp: BuildingArchetype = {
  id: "camp",
  label: "Camp: the age 1 buildings (stone slab, fire, wood pile, posts, totem, site) and small camp props",
  defaults: CAMP_DEFAULTS,
  palette: {
    earth: "#8a6844", earthLight: "#a07c54",
    stone: "#8f908b", stoneTop: "#b4b4ac", stoneDark: "#6b6c68", flint: "#eef2f4",
    ash: "#2e2927", ember: "#ff7a1c", fire: "#ff8a2a", flame: "#ffd76a",
    log: "#7a5636", logCut: "#e6c48a",
    wood: "#95683d", woodB: "#845a33", woodDark: "#7e4a1c", woodCut: "#f2cf94",
    pole: "#6e4f30", polePale: "#a58257", rope: "#c2a075", cloth: "#a5683a",
    fibre: "#c9ae62", fibreB: "#b39a4e",
    paintRed: "#9c3f26", paintOchre: "#b9873c", paintCream: "#f2ebd8", paintBlack: "#2a2220", paintBlue: "#4c6b73",
    stake: "#5aa9ff", stakeTop: "#d6e9ff", ropeBlue: "#5aa9ff", ropeGhost: "#9fc4ec",
    totemWood: "#4a3024", totemGrain: "#6b4a36", totemDark: "#24150f", totemRed: "#8c5b51", totemRedDark: "#764237",
    totemBone: "#a99a7c", totemCream: "#d8c8a8", totemSkull: "#bcae90", totemBlue: "#465457", feather: "#b9ab90", featherB: "#6d5b4a", moss: "#66704a",
    wicker: "#c9a45a", wickerDark: "#8d6e34", berry: "#d9534f",
  },
  materials: {
    earth: "plain", earthLight: "plain", stone: "rock", stoneTop: "rock", stoneDark: "rock", flint: "rock", ash: "rock",
    paintRed: "wood", paintOchre: "wood", paintCream: "wood", paintBlack: "wood", paintBlue: "wood",
    ember: "plain", fire: "fire", flame: "fire", log: "bark", logCut: "wood", wood: "bark", woodB: "bark", woodDark: "bark", woodCut: "wood",
    pole: "bark", polePale: "bark", rope: "plain", cloth: "plain", fibre: "thatch", fibreB: "thatch",
    stake: "wood", stakeTop: "plain", ropeBlue: "plain", ropeGhost: "plain",
    totemWood: "bark", totemGrain: "bark", totemDark: "wood", totemRed: "wood", totemRedDark: "wood", totemBone: "plain", totemCream: "plain", totemSkull: "rock", totemBlue: "wood",
    feather: "plain", featherB: "plain", moss: "rock",
  },
  generate(params: ParamTree, _shape: TileShape, ctx: KitContext): Primitive[] {
    const name = String(params.piece ?? "stone_slab");
    const make = PIECES[name] ?? PIECES.stone_slab;
    return make(params, subRng(ctx.seed, "camp"));
  },
};

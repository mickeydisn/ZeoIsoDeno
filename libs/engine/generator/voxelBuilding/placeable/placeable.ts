/**
 * The buildings the player can place, as flat coloured faces on the map's grid: what each one is, the tiles it
 * takes, and its faces turned and moved there. Shared by the 3D game (which makes meshes of them) and the iso
 * sheets (which render them). The data is `placeableData.ts`. Pure: no DOM, no Deno, no Math.random.
 *
 *   placeableFaces(id, { x, y, r, seed, fill? })  ->  ColoredFace[]
 *
 *
 * - (x, y) : la case en haut à gauche de l'emprise (une case = un pas de 1 sur la carte).
 * - r : quarts de tour (0 à 3). L'emprise est carrée, donc elle ne change pas en tournant.
 * - seed : choisit une des 3 variantes (forme et couleurs). La même graine rend toujours
 *   le même maillage, et JAMAIS une autre emprise : tout reste dans les cases de `footprint`.
 * - fill : remplissage en pourcentage (0 à 100). Tas de bois : 5 paliers (0, 25, 50, 75, 100).
 *   Chantier : avancement de la corde.
 * - size : côté du chantier en cases (1 à 3, 2 par défaut).
 * - lvl : niveau du sol (le maillage est à y = 0, la page le monte au sommet de ce niveau).
 */
import { planTiles, tileFaces } from "../generate.ts";
import { turnPoint } from "../model/edges.ts";
import { fillLevel } from "../kits/camp/camp.ts";
import type { ColoredFace, LookConf, ParamTree, Vec3 } from "../types.ts";
import { movingOf } from "../kits/village/hameau.ts";
import { hashName } from "../../../asset/voxelEnv/params.ts";
import { editedData } from "./buildingEdits.ts";
import { AGE2, AGE3, LATER_IDS, PIECE_TILE, PLACEABLE_DATA, PLACEABLES, type PlaceableData, type PlaceableDef } from "./placeableData.ts";

export { PLACEABLES, NINE } from "./placeableData.ts";
export type { PlaceableDef } from "./placeableData.ts";

export interface PlaceOpts {
  x: number;
  y: number;
  /** Quarts de tour, 0 à 3 (tout entier est accepté, il est ramené à 0..3). */
  r: number;
  seed: number;
  fill?: number;
  size?: number;
  lvl?: number;
  /** Numéro du bâtiment pour la page (0 par défaut). */
  uid?: number;
  /** A kit drawn part by part (the town totem): which one. */
  part?: string;
  /** Keep the moving parts (see MOVING in the hameau kit) apart in `moving`, for the page to turn them; else everything is one fixed mesh. */
  split?: boolean;
}

/** Nombre de variantes de chaque construction. */
export const VARIANTS = 3;

/** La définition d'une construction (son emprise, son nom). */
export function placeableDef(id: string): PlaceableDef {
  const d = PLACEABLES.find((p) => p.id === id);
  if (!d) throw new Error(`construction posable inconnue : "${id}"`);
  return d;
}

/** Le côté du chantier : 1 à 3 cases (2 par défaut). */
const siteSize = (size?: number): number => Math.max(1, Math.min(3, Math.round(size ?? 2)));

/** L'emprise d'une pose : largeur et hauteur en cases (le chantier prend son `size`). */
export function footprintSize(id: string, size?: number): { w: number; h: number } {
  const d = placeableDef(id);
  if (id === "chantier") return { w: siteSize(size), h: siteSize(size) };
  return { w: d.w, h: d.h };
}

/** Les cases couvertes par la pose (vide pour un petit objet de décor). */
export function footprint(id: string, o: { x: number; y: number; r?: number; size?: number }): { x: number; y: number }[] {
  const { w, h } = footprintSize(id, o.size), out: { x: number; y: number }[] = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.push({ x: o.x + i, y: o.y + j });
  return out;
}

/** Quelle variante (0 à 2) donne cette graine : un hachage, jamais Math.random. */
export const variantOf = (seed: number, id: string): number => ((Math.imul(seed | 0, 2654435761) ^ hashName(id)) >>> 0) % VARIANTS;

/** Les paramètres du kit que la pose change (remplissage, côté du chantier). */
function overridesFor(id: string, o: PlaceOpts): ParamTree | undefined {
  if (o.part !== undefined) return { part: o.part };
  if (id === "tas_de_bois") return { fill: fillLevel(o.fill ?? 100) * 25 };
  if (id === "chantier") return { fill: Math.max(0, Math.min(100, o.fill ?? 0)), span: siteSize(o.size) };
  // âge 2 : le remplissage (0 à 100) fait grandir le tas de sortie ; sans `fill`, le kit prend 60
  if (o.fill !== undefined && (AGE2.includes(id) || AGE3.includes(id) || LATER_IDS.includes(id))) return { fill: Math.max(0, Math.min(100, o.fill)) };
  return undefined;
}

/** Les faces de la construction dans le repère de la carte, tournées et déplacées sur leur emprise. */
export function placeableFaces(id: string, o: PlaceOpts, data: PlaceableData = PLACEABLE_DATA): ColoredFace[] {
  placeableDef(id);
  data = editedData(data, id);
  const building = data.buildings[id], base = data.looks[id];
  if (!building || !base) throw new Error(`données manquantes pour "${id}"`);
  const over = overridesFor(id, o);
  const look: LookConf = over ? { ...base, layers: { ...base.layers, H: { ...base.layers.H, overrides: { ...base.layers.H.overrides, ...over } } } } : base;
  const { plans } = planTiles(look, building, data.kits);
  const plan = plans.find((p) => p.tile === PIECE_TILE);
  if (!plan) throw new Error(`"${id}" : case de départ introuvable`);
  const v = variantOf(o.seed, id);
  const faces = tileFaces(look, plan, v, {}, v);
  const { w, h } = footprintSize(id, o.size);
  // une emprise qui n'est pas carrée (cabane 2 × 3) ne tourne que par demi-tours : elle ne change jamais de cases
  const q = (((Math.round(o.r) % 4) + 4) % 4) & (w === h ? 3 : 2);
  // centre de l'emprise : la case (x, y) a son centre en (x, y)
  const cx = o.x + (Math.max(w, 1) - 1) / 2, cy = o.y + (Math.max(h, 1) - 1) / 2;
  // `fit`: a decor a little wider than its tile, drawn smaller (placeables/decor.ts)
  const fit = typeof plan.kit.params.fit === "number" ? plan.kit.params.fit : 1;
  return faces.map((f) => ({
    ...f,
    pts: f.pts.map((p) => {
      const t = turnPoint(fit === 1 ? p : [p[0] * fit, p[1] * fit, p[2] * fit], q);
      return [t[0] + cx, t[1] + cy, t[2]] as Vec3;
    }),
  }));
}

/** The frame change of a placed building: quarter turns about the footprint's middle, then the middle's position. */
export function placement(id: string, o: PlaceOpts): { turn: (p: Vec3) => Vec3; dir: (p: Vec3) => Vec3 } {
  const { w, h } = footprintSize(id, o.size);
  const q = (((Math.round(o.r) % 4) + 4) % 4) & (w === h ? 3 : 2);
  const cx = o.x + (Math.max(w, 1) - 1) / 2, cy = o.y + (Math.max(h, 1) - 1) / 2;
  return { turn: (p) => { const t = turnPoint(p, q); return [t[0] + cx, t[1] + cy, t[2]]; }, dir: (p) => turnPoint(p, q) };
}

/** Where the artisan of a workshop with a moving part stands and looks, in the map's frame (x E, z S in the page's frame), or undefined. */
export function placeableStand(id: string, o: PlaceOpts): { x: number; y: number; fx: number; fz: number } | undefined {
  const m = movingOf(id, variantOf(o.seed, id));
  if (!m?.stand || !m.face) return undefined;
  const pl = placement(id, o), s = pl.turn(m.stand), f = pl.dir(m.face);
  return { x: s[0], y: s[1], fx: f[0], fz: f[1] };
}

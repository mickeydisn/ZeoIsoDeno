/**
 * How tall the iso sheets draw a model beside a person of 0.8 tile (the 3D counts 0.6: kits/SCALE.md).
 * The drawings are stretched upwards, their footprint unchanged: by 4/3 at least, so that a door drawn for the
 * 3D is a door here, and more for a building one walks into that stays too low. Pure.
 */
import { HUTS } from "../../../game/eraLook.ts";
import type { CartoonFace } from "../../../asset/cartoon/render.ts";
import type { Vec3 } from "../types.ts";
import { footprintSize } from "./placeable.ts";

/** A person of Iso game 2, in tiles. */
export const ISO_PERSON = 0.8;
/** From the 3D's person to this one. */
const BASE = ISO_PERSON / 0.6;
/** Nothing is stretched more: past it a drawing looks pulled. */
const MOST = 2;

/** The heights a building must reach, in tiles: 1.9 and 2.2 persons (hut, cabin). */
export const LEAST = { hut: 1.9 * ISO_PERSON, building: 2.2 * ISO_PERSON };

/** Yards, pits, decks and crops: nobody walks into them. */
export const OPEN = ["chantier", "glaisiere", "tailleur", "ponton", "quai_pierre", "cueilleur_ble", "poste_cueilleur", "relais", "fosse_goudron", "carriere_selenite", "poste_corail", "bourgade_quay", "bourgade_nets"];
/** Drawn at the game's size already (boats), or drawn anew for the iso game. */
const AS_DRAWN = ["barque_peche", "voilier", "lampadaire", "poteau", "viaduc"];
/** Fences and walls were grown once for the iso game (isoDress.ts). */
const LOW: Record<string, number> = { bourgade_fence: 0.9, bourgade_gate: 0.9, mur_age1: 1.15, mur_age2: 1.15, mur_age3: 1.15, mur_age4: 1.15, mur_age5: 1.15 };

/** The height under which 97 % of the surface of the drawing lies: its masts, poles and wires left aside. */
export function mainHeight(faces: readonly CartoonFace[]): number {
  const tops = faces.map(({ pts: [a, b, c], pts }) => {
    const u = [0, 1, 2].map((k) => b[k] - a[k]), v = [0, 1, 2].map((k) => c[k] - a[k]);
    return { z: Math.max(...pts.map((p) => p[2])), area: Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) };
  }).sort((a, b) => a.z - b.z);
  let left = tops.reduce((n, t) => n + t.area, 0) * 0.97;
  for (const t of tops) if ((left -= t.area) <= 0) return t.z;
  return tops.at(-1)?.z ?? 0;
}

/** The least height of model `id`, or 0: a hut, or a building of 2 x 2 tiles and more that one walks into. */
export function leastHeight(id: string): number {
  if (HUTS.includes(id)) return LEAST.hut;
  const { w, h } = footprintSize(id);
  return w * h >= 4 && !OPEN.includes(id) && !AS_DRAWN.includes(id) ? LEAST.building : 0;
}

/** By how much the sheet of `id` stretches upwards the drawing whose faces are `faces`. */
export function heighten(id: string, faces: readonly CartoonFace[]): number {
  if (AS_DRAWN.includes(id)) return 1;
  if (LOW[id]) return LOW[id];
  const main = mainHeight(faces) || 1;
  // the towers and the monuments are tall enough: less, to keep their cell small
  if (main * BASE >= 4) return 1.2;
  return Math.min(MOST, Math.max(BASE, leastHeight(id) / main));
}

/** The round huts grow a little wider too, so that they stay round: their footprint has the room. */
const WIDEN = 1.15;

/** `faces` of model `id` stretched by `k` (heighten), each about the middle of its footprint. */
export function stretched<F extends { pts: Vec3[] }>(id: string, faces: F[], k: number): F[] {
  const wide = HUTS.includes(id) ? WIDEN : 1;
  if (k === 1 && wide === 1) return faces;
  const { w, h } = footprintSize(id), cx = (Math.max(1, w) - 1) / 2, cy = (Math.max(1, h) - 1) / 2;
  return faces.map((f) => ({ ...f, pts: f.pts.map((p) => [cx + (p[0] - cx) * wide, cy + (p[1] - cy) * wide, p[2] * k] as Vec3) }));
}

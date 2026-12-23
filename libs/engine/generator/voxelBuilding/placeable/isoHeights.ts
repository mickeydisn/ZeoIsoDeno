/**
 * How tall the iso sheets draw what a person enters or climbs: huts, houses, halls, towers, chimneys, beside a
 * person of 0.8 tile (the 3D counts 0.6: kits/SCALE.md). Only they rise, by 1.35 at most, footprints
 * unchanged. Inside such a model the round and known things keep their shape (wheels, moving parts, barrels,
 * vats, domes, the small things on the ground): they are only carried up with what bears them. Pure.
 */
import { HUTS } from "../../../game/eraLook.ts";
import type { Vec3 } from "../types.ts";
import { footprintSize } from "./placeable.ts";

/** A person of Iso game 2, in tiles. */
export const ISO_PERSON = 0.8;
/** A hut door drawn 0.69 tile high comes to 0.93, a storey of 0.81 to 1.09. */
export const RISE = 1.35;
/** Already far above everyone. */
const TOWERS = ["beffroi", "antenne"];

/**
 * The models with something one enters or climbs. Not here, so drawn as the 3D has them: what is all wheel,
 * reel, bowl or a shape everyone knows (rope walk, carpenter's wheel, mines, stone post, capsule, pits, yards,
 * carts, boats, fountains) and the little things.
 */
export const RISING: readonly string[] = [
  ...HUTS,
  "ecole", "cabane_a", "cabane_b", "cabane_peche", "grande_halle", "grenier", "bas_fourneau", "four_briques", "metier_tisser", "graveur",
  "alchimiste", "bas_fourneau_cuivre", "beffroi", "charpenterie", "entrepot", "forge", "four_pain", "maison_colombages", "roue_eau",
  "acierie", "moulin_vent", "papeterie", "relieur", "saunerie",
  "boussolier", "caisserie", "caravanserail", "cartographe", "conserverie_gres", "entrepot_tri", "fromagerie", "phare", "port", "poulieur", "tour_guet",
  "atelier_machines", "bureau_dessin", "chaudronnerie", "fonderie_vapeur", "grande_forge", "laminoir", "machine_vapeur", "maison_brique",
  "scierie_vapeur", "taillerie_engrenages", "tuyauterie",
  "immeuble_a", "immeuble_b", "immeuble_c", "immeuble_d", "immeuble_e", "immeuble_coin",
  "atelier_locomotives", "bureau_depeches", "chantier_traverses", "conserverie", "fabrique_encre", "ferblanterie", "gare", "moulin_vapeur", "wagonnerie",
  "antenne", "atelier_dynamos", "centrale", "chambre_froide", "fabrique_batteries", "laboratoire_radio", "lamperie", "studio", "trefilerie",
  "aeroport", "atelier_coques", "atelier_moteurs", "base_robots", "centre_calcul", "four_chaux", "immeuble", "pas_de_tir", "plasturgie",
  "raffinerie", "usine_circuits", "usine_rations",
];

/** By how much the sheet of `id` stretches upwards what rises in it. */
export const heighten = (id: string): number => !RISING.includes(id) ? 1 : TOWERS.includes(id) ? 1.2 : RISE;

interface Face {
  pts: Vec3[];
  solid?: number;
  part?: number;
}

interface Solid {
  min: number[];
  max: number[];
  pts: Vec3[];
  /** Area of its faces by the way they look. */
  looks: Map<string, number>;
  /** The moving part it belongs to, 0 if none. */
  part: number;
}

function solidsOf(faces: readonly Face[]): Map<number, Solid> {
  const out = new Map<number, Solid>();
  for (const f of faces) {
    if (f.solid === undefined) continue;
    let s = out.get(f.solid);
    if (!s) out.set(f.solid, s = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], pts: [], looks: new Map(), part: 0 });
    s.part ||= f.part ?? 0;
    for (const p of f.pts) {
      s.pts.push(p);
      for (let k = 0; k < 3; k++) s.min[k] = Math.min(s.min[k], p[k]), s.max[k] = Math.max(s.max[k], p[k]);
    }
    const [a, b, c] = f.pts, u = [0, 1, 2].map((k) => b[k] - a[k]), v = [0, 1, 2].map((k) => c[k] - a[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...n);
    if (!len) continue;
    const way = n.map((x) => Math.round(x / len * 8)).join();
    s.looks.set(way, (s.looks.get(way) ?? 0) + len);
  }
  return out;
}

/** A flat disc: its widest face is a ring of corners, all as far from its middle, all around. */
function disc(s: Solid): boolean {
  const thin = [0, 1, 2].reduce((best, k) => s.max[k] - s.min[k] < s.max[best] - s.min[best] ? k : best, 0);
  const [i, j] = [0, 1, 2].filter((k) => k !== thin), mid = (k: number) => (s.min[k] + s.max[k]) / 2;
  const corners = s.pts.map((p) => [Math.hypot(p[i] - mid(i), p[j] - mid(j)), Math.atan2(p[j] - mid(j), p[i] - mid(i))]);
  const far = Math.max(...corners.map((c) => c[0])), ring = corners.filter((c) => c[0] > 0.9 * far).map((c) => c[1]).sort((a, b) => a - b);
  return ring.length >= 8 && ring.every((a, n) => (n ? a - ring[n - 1] : a + 2 * Math.PI - ring.at(-1)!) < 1);
}

/** Round: a disc, or a shape whose six widest ways of looking are not nearly all of it (a box has six). */
function round(s: Solid): boolean {
  const areas = [...s.looks.values()].sort((a, b) => b - a);
  return areas.slice(0, 6).reduce((n, a) => n + a, 0) < 0.85 * areas.reduce((n, a) => n + a, 0) || disc(s);
}

/** A short rod that does not stand upright: a piece of a wheel, a spoke, a tooth. */
function spoke(s: Solid): boolean {
  const dist = (p: Vec3, q: Vec3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const far = (from: Vec3) => s.pts.reduce((best, p) => dist(p, from) > dist(best, from) ? p : best, from);
  const a = far(s.pts[0]), b = far(a), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], long = Math.hypot(...d);
  if (long > 0.75 || Math.abs(d[2]) > 0.93 * long) return false;
  const thick = Math.max(...s.pts.map((p) => {
    const along = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / long;
    return Math.sqrt(Math.max(0, dist(p, a) ** 2 - along * along));
  }));
  return thick < 0.1 && long > 2.5 * thick;
}

/** Whether a solid keeps its shape in a model that rises. A hut or a log cabin rises whole, its things apart. */
function rigid(s: Solid, whole: boolean): boolean {
  const [dx, dy, dz] = [0, 1, 2].map((k) => s.max[k] - s.min[k]);
  if (s.part) return true;
  if (s.min[2] < 0.1 && dz < 0.45 && Math.max(dx, dy) < 0.5) return true;
  // a hall is round too (the vault of a hangar), but wide enough to walk under
  if (whole || (dz >= 0.9 && Math.max(dx, dy) >= 1.6)) return false;
  // a chimney, a silo or a tower is round too, but taller than wide: it rises
  if (round(s)) return !(dz >= 0.7 && dz > 0.8 * Math.max(dx, dy) && Math.max(dx, dy) < 1.6 * Math.min(dx, dy));
  return spoke(s);
}

/** How a solid goes up: its foot by `lift`, the rest of it `k` times as tall (1: it keeps its shape). */
interface Rise {
  foot: number;
  lift: number;
  k: number;
}

/**
 * Each solid stands on what bears it and goes up with it, from the ground: a window with its wall, a spire with
 * its roof. The pieces of one wheel, or of one moving part, go up as one.
 */
function rises(all: Map<number, Solid>, whole: boolean, k: number): Map<number, Rise> {
  const out = new Map<number, Rise>();
  const stiff = new Map([...all.keys()].map((i) => [i, rigid(all.get(i)!, whole)]));
  // what is one thing: a moving part, or spokes that touch
  const one = new Map<number, number>();
  const find = (i: number): number => !one.has(i) || one.get(i) === i ? i : find(one.get(i)!);
  const touch = (a: Solid, b: Solid) => [0, 1, 2].every((j) => a.min[j] <= b.max[j] + 0.01 && b.min[j] <= a.max[j] + 0.01);
  const spokes = [...all.keys()].filter((i) => !all.get(i)!.part && stiff.get(i) && spoke(all.get(i)!));
  spokes.forEach((i, n) => spokes.slice(n + 1).forEach((j) => touch(all.get(i)!, all.get(j)!) && find(i) !== find(j) && one.set(find(i), find(j))));
  const parts = new Map<number, number>();
  for (const [i, s] of all) if (s.part) parts.has(s.part) ? one.set(i, parts.get(s.part)!) : parts.set(s.part, i);
  const groups = new Map<number, number[]>();
  for (const i of all.keys()) groups.set(find(i), [...groups.get(find(i)) ?? [], i]);
  const low = (ids: number[]) => Math.min(...ids.map((i) => all.get(i)!.min[2]));
  for (const ids of [...groups.values()].sort((a, b) => low(a) - low(b))) {
    const foot = low(ids);
    let lift = 0;
    if (foot > 0.1) {
      let borne = false;
      for (const i of ids) {
        const s = all.get(i)!;
        for (const [j, r] of out) {
          const t = all.get(j)!;
          const under = t.min[2] < foot - 0.02 && t.max[2] >= foot - 0.08 && [0, 1].every((a) => s.min[a] <= t.max[a] + 0.03 && t.min[a] <= s.max[a] + 0.03);
          if (!under) continue;
          const up = r.lift + (r.k - 1) * (Math.min(foot, t.max[2]) - r.foot);
          lift = borne ? Math.max(lift, up) : up, borne = true;
        }
      }
      // borne by nothing that could be told: as high as it was in proportion
      if (!borne) lift = (k - 1) * foot;
    }
    for (const i of ids) out.set(i, { foot, lift, k: stiff.get(i) ? 1 : k });
  }
  return out;
}

/** The round huts grow a little wider too, so that they stay round: their footprint has the room. */
const WIDEN = 1.15;
/** Built of round things from the ground to the roof: they rise whole. */
const LOGS = ["cabane_a", "cabane_b"];

/** `faces` of model `id` with what one enters or climbs stretched by `k` (heighten). */
export function stretched<F extends Face>(id: string, faces: F[], k: number): F[] {
  if (k === 1) return faces;
  const wide = HUTS.includes(id) ? WIDEN : 1;
  const up = rises(solidsOf(faces), HUTS.includes(id) || LOGS.includes(id), k);
  const { w, h } = footprintSize(id), cx = (Math.max(1, w) - 1) / 2, cy = (Math.max(1, h) - 1) / 2;
  return faces.map((f) => {
    const r = f.solid === undefined ? undefined : up.get(f.solid);
    const z = (at: number) => r ? r.foot + r.lift + r.k * (at - r.foot) : at * k;
    return { ...f, pts: f.pts.map((p) => [cx + (p[0] - cx) * wide, cy + (p[1] - cy) * wide, z(p[2])] as Vec3) };
  });
}

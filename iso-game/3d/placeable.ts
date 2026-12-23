/**
 * Les constructions posables de l'âge 1, prêtes à poser sur la grille du jeu.
 *
 * The page's meshes of those buildings (`placeable` gives the format of `buildingMeshes`). The buildings themselves,
 * their tiles and their faces are pure and shared with the iso sheets: libs/engine/generator/voxelBuilding/placeable/.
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
 *
 * Pur : ni DOM, ni Deno, ni Math.random. Les données viennent de `placeableData.ts`
 * (les mêmes que les JSON de `iso-config/batiments-posables/`).
 */
import { facesMesh } from "@iso-engine/generator/voxelBuilding/generate.ts";
import { materialId } from "@iso-engine/generator/voxelBuilding/materials.ts";
import type { ColoredFace, Vec3 } from "@iso-engine/generator/voxelBuilding/types.ts";
import { SMOKE_PART } from "@iso-engine/generator/voxelBuilding/kits/worksMoving.ts";
import { movingOf } from "@iso-engine/generator/voxelBuilding/kits/hameau.ts";
import type { BuildingMesh } from "./buildings.ts";
import { placeableFaces, placement, type PlaceOpts, variantOf } from "@iso-engine/generator/voxelBuilding/placeable/placeable.ts";
import { PLACEABLE_DATA, type PlaceableData } from "@iso-engine/generator/voxelBuilding/placeable/placeableData.ts";

export * from "@iso-engine/generator/voxelBuilding/placeable/placeable.ts";

/**
 * Lisse la lumière : un sommet partagé par plusieurs faces prend la moyenne de leurs
 * normales quand elles ne font pas un angle franc (moins de 55 degrés). Les troncs,
 * pierres et cordes deviennent ronds ; les arêtes des caisses et des planches restent vives.
 */
function softNormals(pos: Float32Array, nor: Float32Array): void {
  const key = (i: number) => `${Math.round(pos[i * 3] * 400)},${Math.round(pos[i * 3 + 1] * 400)},${Math.round(pos[i * 3 + 2] * 400)}`;
  const n = pos.length / 3, groups = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const k = key(i), g = groups.get(k);
    if (g) g.push(i);
    else groups.set(k, [i]);
  }
  const out = new Float32Array(nor);
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    for (const i of g) {
      let sx = 0, sy = 0, sz = 0;
      for (const j of g) {
        if (nor[i * 3] * nor[j * 3] + nor[i * 3 + 1] * nor[j * 3 + 1] + nor[i * 3 + 2] * nor[j * 3 + 2] < 0.57) continue;
        sx += nor[j * 3], sy += nor[j * 3 + 1], sz += nor[j * 3 + 2];
      }
      const l = Math.hypot(sx, sy, sz);
      if (l > 1e-6) out.set([sx / l, sy / l, sz / l], i * 3);
    }
  }
  nor.set(out);
}

/** Où sont les faces de feu : un feu par tas (x, hauteur, z, taille), comme `buildingMeshes`. */
function firesOf(faces: ColoredFace[]): number[] {
  const heaps: { x: number; z: number; low: number; top: number }[] = [];
  for (const f of faces) {
    if (f.material !== "fire") continue;
    for (const [x, z, y] of f.pts) {
      const h = heaps.find((q) => Math.hypot(q.x - x, q.z - z) < 0.45);
      if (h) h.low = Math.min(h.low, y), h.top = Math.max(h.top, y);
      else heaps.push({ x, z, low: y, top: y });
    }
  }
  return heaps.flatMap((h) => [h.x, h.low, h.z, (h.top - h.low) * 1.5]);
}

/** Where the drawn puffs stand: one chimney per column of puffs, at its lowest one. */
function chimneysOf(faces: ColoredFace[]): number[] {
  const columns: { x: number; z: number; low: number; wide: number }[] = [];
  for (const f of faces) {
    for (const [x, z, y] of f.pts) {
      const c = columns.find((q) => Math.hypot(q.x - x, q.z - z) < 0.55);
      if (c) c.low = Math.min(c.low, y), c.wide = Math.max(c.wide, Math.hypot(c.x - x, c.z - z));
      else columns.push({ x, z, low: y, wide: 0 });
    }
  }
  // a fat chimney breathes a fat thread
  return columns.flatMap((c) => {
    const size = Math.min(0.75, Math.max(0.3, c.wide * 1.7)), one = [c.x, c.low - 0.25, c.z, size];
    return size > 0.45 ? [...one, c.x + 0.08, c.low, c.z, size * 1.2] : one;
  });
}

/** Baked occlusion where a building meets the ground: darker in the lowest half tile. */
function contactShade(colors: Float32Array, pos: Float32Array, base: number): void {
  for (let i = 0; i < pos.length; i += 3) {
    const k = 0.68 + 0.32 * Math.sqrt(Math.min(1, Math.max(0, pos[i + 1] + base) / 0.45));
    colors[i] *= k, colors[i + 1] *= k, colors[i + 2] *= k;
  }
}

const HIDE = materialId("hide");
const WOODS = new Set(["bark", "wood", "stripped"].map(materialId));

/**
 * Which way the grain of a wooden face runs, from its longest edge: +0.2 along x, -0.2 along y
 * of the map, 0 upright. Added to the material number (the shader rounds it back).
 */
function grainOf(pts: Vec3[]): number {
  let best = 0, grain = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length], d = [0, 1, 2].map((k) => Math.abs(q[k] - p[k])), l = Math.hypot(...d);
    if (l > best) best = l, grain = d[0] > d[1] && d[0] > d[2] ? 0.2 : d[1] > d[2] ? -0.2 : 0;
  });
  return grain;
}

/** One mesh of the page from flat faces (map frame, taken from `at`), in the page's frame (y up). */
export function meshOfFaces(all: ColoredFace[], seed: number, at: Vec3 = [0, 0, 0]): Omit<BuildingMesh, "id" | "look" | "lvl" | "fires"> {
  const faces = all.map((f, i) => ({ ...f, i }));
  const m = facesMesh(faces.map((f) => ({ ...f, pts: f.pts.map((p) => [p[0] - at[0], p[1] - at[1], p[2] - at[2]] as Vec3) })));
  const fx = new Float32Array((m.positions.length / 3) * 4);
  let v = 0;
  faces.forEach((f, i) => {
    // a sewn hide is one cloth: its pattern must not change from one face to the next
    const mat = materialId(f.material), roll = ((Math.imul(mat === HIDE ? 1 : (f.solid ?? f.i) + 1, 2654435761) ^ seed) >>> 0) / 0x100000000;
    const grain = WOODS.has(mat) ? grainOf(f.pts) : 0;
    for (let k = 0; k < f.pts.length; k++, v++) {
      const n = m.normals.subarray(v * 3, v * 3 + 3);
      fx.set([mat + grain, roll, Math.atan2(n[1], n[0]), n[2]], v * 4);
    }
  });
  void faces.length;
  // carte (x E, y S, z haut) -> page (x, z en hauteur, y) : un miroir, donc les triangles tournent dans l'autre sens
  const pos = new Float32Array(m.positions.length), nor = new Float32Array(m.normals.length);
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] = m.positions[i], pos[i + 1] = m.positions[i + 2], pos[i + 2] = m.positions[i + 1];
    nor[i] = m.normals[i], nor[i + 1] = m.normals[i + 2], nor[i + 2] = m.normals[i + 1];
  }
  const index = new Uint32Array(m.index.length);
  for (let i = 0; i < index.length; i += 3) index[i] = m.index[i], index[i + 1] = m.index[i + 2], index[i + 2] = m.index[i + 1];
  softNormals(pos, nor);
  contactShade(m.colors, pos, at[2]);
  return { positions: pos, normals: nor, colors: m.colors, fx, index };
}

/** Le maillage d'une construction posée, au format de la page (y vers le haut, x et z en cases). */
export function placeable(id: string, o: PlaceOpts, data: PlaceableData = PLACEABLE_DATA): BuildingMesh {
  const all = placeableFaces(id, o, data);
  // la flamme dessinée par le kit laisse la place aux vraies flammes de la page
  // with `split` the drawn puffs of smoke leave the mesh: the page smokes the chimneys itself
  const faces = all.filter((f) => f.material !== "fire" && !(o.split && f.part === SMOKE_PART)), fires = firesOf(all);
  const smoke = o.split ? chimneysOf(all.filter((f) => f.part === SMOKE_PART)) : undefined;
  const seed = o.seed | 0, mv = o.split ? movingOf(id, variantOf(o.seed, id)) : undefined;
  if (!mv) return { id: o.uid ?? 0, look: id, lvl: o.lvl ?? 0, ...meshOfFaces(faces, seed), fires, smoke };
  // the parts that turn are drawn apart, each from its own pivot (the page spins it about its axis)
  const pl = placement(id, o), moving = mv.parts.map((q) => {
    const pivot = pl.turn(q.pivot), axis = pl.dir(q.axis);
    return { pivot: [pivot[0], pivot[2], pivot[1]] as Vec3, axis: [axis[0], axis[2], axis[1]] as Vec3, speed: q.speed, swing: q.swing, lamp: q.lamp, ...meshOfFaces(faces.filter((f) => f.part === q.part), seed, pivot) };
  });
  const apart = new Set(mv.parts.map((q) => q.part));
  return { id: o.uid ?? 0, look: id, lvl: o.lvl ?? 0, ...meshOfFaces(faces.filter((f) => !f.part || !apart.has(f.part)), seed), fires, smoke, moving };
}

/**
 * The geometry of the player's buildings, made once per drawing and shared by every
 * building that looks the same (same model, fill, turn and variant): a town of
 * hundreds keeps a few dozen geometries, and most of them cost nothing to show.
 */
// @ts-types="npm:@types/three@0.128.0"
import type * as THREE from "three";
import { placeable, type PlaceOpts, variantOf, VARIANTS } from "@iso-game/3d/placeable.ts";
import type { BuildingMesh } from "@iso-game/3d/buildings.ts";
import type { PartModel } from "../../../libs/3d/movingParts.ts";

export interface SharedModel {
  geometry: THREE.BufferGeometry;
  fires: BuildingMesh["fires"];
  /** Its moving parts, apart from the fixed mesh, and its chimneys ([x, height, z, size]). */
  parts: PartModel[];
  smoke: number[];
}

/** One seed for each variant of a model: the drawing no longer depends on which building it is. */
function seedOfVariant(id: string, seed: number): number {
  const v = variantOf(seed, id);
  for (let s = 1; s < 64 * VARIANTS; s++) if (variantOf(s, id) === v) return s;
  return seed;
}

export class BuildingModels {
  private cache = new Map<string, SharedModel>();

  constructor(private geometry: (m: BuildingMesh) => THREE.BufferGeometry) {}

  /** True when this drawing is already made (showing it costs nothing). */
  has(id: string, o: PlaceOpts): boolean {
    return this.cache.has(key(id, o));
  }

  get(id: string, o: PlaceOpts): SharedModel {
    const k = key(id, o);
    let m = this.cache.get(k);
    if (!m) {
      const b = placeable(id, { ...o, seed: seedOfVariant(id, o.seed), split: true });
      const parts = (b.moving ?? []).map((q) => ({ pivot: q.pivot, axis: q.axis, speed: q.speed, swing: q.swing, lamp: q.lamp, geometry: this.geometry({ ...b, ...q }) }));
      this.cache.set(k, m = { geometry: this.geometry(b), fires: b.fires, parts, smoke: b.smoke ?? [] });
    }
    return m;
  }

  clear(): void {
    for (const m of this.cache.values()) for (const g of [m.geometry, ...m.parts.map((q) => q.geometry)]) g.dispose();
    this.cache.clear();
  }
}

const key = (id: string, o: PlaceOpts) => `${id}|${o.fill ?? ""}|${o.r}|${o.size ?? ""}|${variantOf(o.seed, id)}`;

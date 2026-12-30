/**
 * The uniforms of the texture pack of the buildings, read by the shaders of wallFx.ts:
 * no pack is loaded, so the drawn patterns stay.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { MATERIALS } from "@iso-engine/generator/voxelBuilding/model/materials.ts";

/** The uniforms every building material shares. */
export const PACK = {
  uPackOn: { value: 0 },
  uPackAlbedo: { value: null as THREE.Texture | null },
  uPackRelief: { value: null as THREE.Texture | null },
  /** For each material number: its layer (-1: none) and the times the picture repeats in a tile. */
  uPackKinds: { value: MATERIALS.map(() => new THREE.Vector2(-1, 1)) },
};

/// <reference lib="dom" />
/**
 * The texture pack of the buildings (built by apps/game-3d/tools/texture-pack.py): one array of
 * neutral albedos and one of relief (normal x, normal y, occlusion). Loaded behind the title;
 * until it is there, or without it, the drawn patterns of wallFx.ts stay.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { groundKinds } from "./groundPack.ts";
import { MATERIALS } from "@iso-engine/generator/voxelBuilding/materials.ts";

export interface PackInfo {
  size: number;
  /** Layers side by side in the pictures. */
  cols?: number;
  layers: { id: string; scale: number }[];
  /** Material name -> layer. */
  kinds: Record<string, number>;
}

/** The uniforms every building material shares. */
export const PACK = {
  uPackOn: { value: 0 },
  uPackAlbedo: { value: null as THREE.Texture | null },
  uPackRelief: { value: null as THREE.Texture | null },
  /** For each material number: its layer (-1: none) and the times the picture repeats in a tile. */
  uPackKinds: { value: MATERIALS.map(() => new THREE.Vector2(-1, 1)) },
};

/** Points every material at its layer. */
export function packKinds(info: PackInfo): void {
  MATERIALS.forEach((m, i) => {
    const layer = info.kinds[m] ?? -1;
    PACK.uPackKinds.value[i].set(layer, info.layers[layer]?.scale ?? 1);
  });
}

/** One array texture from a sheet of square layers, `cols` in a row. */
async function array(url: string, size: number, count: number, cols: number): Promise<THREE.Texture> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!, data = new Uint8Array(size * size * 4 * count);
  for (let i = 0; i < count; i++) {
    ctx.drawImage(image, (i % cols) * size, Math.floor(i / cols) * size, size, size, 0, 0, size, size);
    data.set(ctx.getImageData(0, 0, size, size).data, i * size * size * 4);
  }
  const texture = new THREE.DataTexture2DArray(data, size, size, count);
  texture.format = THREE.RGBAFormat;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Loads the pack of the folder `base`; false (and nothing changes) when it is not there. WebGL2 only. */
export async function loadTexturePack(renderer: THREE.WebGLRenderer, base: string): Promise<boolean> {
  if (!renderer.capabilities.isWebGL2) return false;
  try {
    const res = await fetch(`${base}/pack.json`);
    if (!res.ok) return false;
    const info: PackInfo = await res.json();
    const n = info.layers.length;
    PACK.uPackAlbedo.value = await array(`${base}/albedo.webp`, info.size, n, info.cols ?? 1);
    PACK.uPackRelief.value = await array(`${base}/relief.webp`, info.size, n, info.cols ?? 1);
    packKinds(info);
    PACK.uPackOn.value = 1;
    groundKinds(info.layers.map((l) => l.id), PACK.uPackAlbedo.value);
    return true;
  } catch (e) {
    console.warn("texture pack not loaded", e);
    return false;
  }
}

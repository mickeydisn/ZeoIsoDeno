/** The drawings of the train kits as three.js meshes: the colours, the matters and the textures of the works. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { hexColor, modelFaces } from "@iso-engine/asset/voxelEnv/stylize.ts";
import type { Primitive, Vec3 } from "@iso-engine/asset/voxelEnv/types.ts";
import { hashName, subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { WORKS_MATERIALS, WORKS_PALETTE } from "@iso-engine/generator/voxelBuilding/kits/worksPalette.ts";
import type { ColoredFace } from "@iso-engine/generator/voxelBuilding/types.ts";
import { meshOfFaces } from "@iso-game/3d/placeable.ts";
import { addWallTexture } from "@iso-game/3d/wallFx.ts";

const geos = new Map<string, THREE.BufferGeometry>();

/**
 * The geometry of a drawing, made once for each `key` and shared by every car. Kit frame
 * (x across, y ahead, z up) to the page's (y up, z ahead). `drop` lowers it afterwards (wheels).
 */
export function kitGeometry(key: string, draw: () => Primitive[], drop = 0): THREE.BufferGeometry {
  let g = geos.get(key);
  if (g) return g;
  const rnd = subRng(hashName(key), "shade");
  const faces = modelFaces(draw()).map((f): ColoredFace => {
    const c = hexColor(WORKS_PALETTE[f.role] ?? "#ff00ff"), k = 1 + 0.05 * (rnd() * 2 - 1);
    return { pts: f.pts, color: [c[0] * k, c[1] * k, c[2] * k] as Vec3, material: WORKS_MATERIALS[f.role], solid: f.solid };
  });
  const m = meshOfFaces(faces, hashName(key));
  g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(m.normals, 3));
  g.setAttribute("color", new THREE.BufferAttribute(m.colors, 3));
  g.setAttribute("aFx", new THREE.BufferAttribute(m.fx, 4));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  g.translate(0, -drop, 0);
  g.computeBoundingSphere();
  geos.set(key, g);
  return g;
}

let plain: THREE.MeshPhongMaterial | null = null, tinted: THREE.MeshPhongMaterial | null = null;

/** The one material of the trains and the track: the works' textures, kept on the part while it moves. */
export const trainMaterial = () => plain ??= worksMaterial();

/**
 * The same, for instanced meshes that have a colour for each instance (the belts). It must be another object:
 * three.js keeps the first program of a material, and one with colours used on the rails stops the page.
 */
export const tintedMaterial = () => tinted ??= worksMaterial();

function worksMaterial(): THREE.MeshPhongMaterial {
  const shared = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 18, specular: 0x222222 });
  addWallTexture(shared);
  const patch = shared.onBeforeCompile;
  shared.onBeforeCompile = (shader, renderer) => {
    patch.call(shared, shader, renderer);
    // the patterns are read in the part's own frame: else they would slide over a rolling car
    shader.vertexShader = shader.vertexShader.replace("vWallWorld = (modelMatrix * ww).xyz;", "vWallWorld = ww.xyz;").replace("vWallNormal = mat3(modelMatrix) * wn;", "vWallNormal = wn;");
  };
  shared.customProgramCacheKey = () => "wallfx-train";
  return shared;
}

export function kitMesh(geometry: THREE.BufferGeometry): THREE.Mesh {
  const m = new THREE.Mesh(geometry, trainMaterial());
  m.castShadow = m.receiveShadow = true;
  return m;
}

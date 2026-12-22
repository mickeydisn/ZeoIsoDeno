/** Every texture of the people in one picture of 4 x 4 tiles: one material for a whole person, one draw. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { makeGrains } from "./grain.ts";
import type { People } from "./load.ts";

export const TILES = [
  "tunic", "trousers", "red", "wrap", "straps", "fur", "leather", "rope",
  "wood", "bark", "cut", "plain", "ranger", "skin", "hair", "eyes", "face", "skin_female", "cloth",
] as const;
/** `steel` and `edge` are the plain tile tinted; `face` is the painted face, when there is one. */
export type Tile = typeof TILES[number] | "steel" | "edge";

/** Tile -> [number in the atlas, colour that multiplies it]. */
export function tileOf(tile: Tile): [number, number] {
  if (tile === "steel") return [11, 0x7c766e];
  if (tile === "edge") return [11, 0xc4c2bc];
  if (tile === "face") return [TILES.indexOf("face"), 0xc8b8b0];
  return [TILES.indexOf(tile), 0xffffff];
}

const SIDE = 512;

export function makeAtlas(people: People): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = SIDE * 4;
  canvas.height = SIDE * 5;
  const ctx = canvas.getContext("2d")!, grains = makeGrains() as unknown as Record<string, THREE.MeshPhongMaterial>;
  const put = (image: CanvasImageSource, i: number) => ctx.drawImage(image, (i % 4) * SIDE, Math.floor(i / 4) * SIDE, SIDE, SIDE);
  TILES.forEach((name, i) => {
    const texture = people.painted(name) ?? people.texture(name === "skin" ? "skin_male" : name);
    if (name === "face") return; // only a painted one
    if (texture) put(texture.image, i);
    else if (grains[name]?.map) put(grains[name].map!.image, i);
    else {
      ctx.fillStyle = "#fff";
      ctx.fillRect((i % 4) * SIDE, Math.floor(i / 4) * SIDE, SIDE, SIDE);
    }
  });
  const face = people.painted("face_bearded");
  if (face) put(face.image, TILES.indexOf("face"));
  const atlas = new THREE.CanvasTexture(canvas);
  atlas.flipY = false;
  atlas.anisotropy = 4;
  return atlas;
}

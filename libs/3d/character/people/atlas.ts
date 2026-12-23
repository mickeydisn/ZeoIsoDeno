/** Every texture of the people in one picture of 4 tiles a row: one material for a whole person, one draw. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { makeGrains } from "./grain.ts";
import type { People } from "./load.ts";

export const TILES = [
  "tunic", "trousers", "red", "wrap", "straps", "fur", "leather", "rope",
  "wood", "bark", "cut", "plain", "ranger", "skin", "hair", "eyes", "face", "skin_female", "stub", "steel", "edge", "linen", "weave", "cotton",
] as const;

/** Rows of the atlas (4 tiles a row). */
export const ROWS = 6;
/** `steel` and `edge` are the plain tile tinted; `face` is the painted face, when there is one. */
export type Tile = typeof TILES[number];

/** Tile -> [number in the atlas, colour that multiplies it]. */
export function tileOf(tile: Tile): [number, number] {
  if (tile === "steel") return [TILES.indexOf("steel"), 0x42454a];
  if (tile === "edge") return [TILES.indexOf("edge"), 0xa8b0ba];
  if (tile === "face") return [TILES.indexOf("face"), 0xc8b8b0];
  return [TILES.indexOf(tile), 0xffffff];
}

const SIDE = 512;

export function makeAtlas(people: People): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = SIDE * 4;
  canvas.height = SIDE * ROWS;
  const ctx = canvas.getContext("2d")!, grains = makeGrains() as unknown as Record<string, THREE.MeshPhongMaterial>;
  const put = (image: CanvasImageSource, i: number, upside = false) => {
    ctx.save();
    ctx.translate((i % 4) * SIDE, Math.floor(i / 4) * SIDE + (upside ? SIDE : 0));
    ctx.scale(1, upside ? -1 : 1);
    ctx.drawImage(image, 0, 0, SIDE, SIDE);
    ctx.restore();
  };
  TILES.forEach((name, i) => {
    const texture = people.painted(name) ?? people.texture(name === "skin" ? "skin_male" : name);
    if (name === "face") return; // only a painted one
    if (texture) put(texture.image, i);
    // a grain on its own is read upside down by three (flipY): the same here
    else if (grains[name]?.map) put(grains[name].map!.image, i, true);
    else {
      ctx.fillStyle = "#fff";
      ctx.fillRect((i % 4) * SIDE, Math.floor(i / 4) * SIDE, SIDE, SIDE);
    }
  });
  const face = people.painted("face_bearded");
  if (face) put(face.image, TILES.indexOf("face"));
  const atlas = new THREE.CanvasTexture(canvas);
  atlas.flipY = false;
  atlas.anisotropy = 8;
  return atlas;
}

/** The relief of the pack's boots, flat everywhere else. */
export function makeRelief(people: People): THREE.Texture {
  const canvas = document.createElement("canvas"), boots = people.texture("ranger_normal")!.image, i = TILES.indexOf("ranger");
  canvas.width = SIDE * 4;
  canvas.height = SIDE * ROWS;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#8080ff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(boots, (i % 4) * SIDE, Math.floor(i / 4) * SIDE, SIDE, SIDE);
  const relief = new THREE.CanvasTexture(canvas);
  relief.flipY = false;
  return relief;
}

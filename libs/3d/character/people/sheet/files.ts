/** A person painted from sheets (apps/game-3d/tools/people/sheet writes him): one mesh, one texture, his own joints. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Range } from "../format.ts";

export interface SheetFile {
  /** The joints of the mesh, "@tool" last. */
  names: string[];
  /** Where each joint is at rest, in metres. */
  joints: Record<string, [number, number, number]>;
  /** Where the closed right hand holds a haft. */
  grip: [number, number, number];
  /** [first index, count] of each variant: body, hands, fists, axe. */
  ranges: Record<"body" | "hands" | "fists" | "axe", [number, number]>;
  mesh: Record<"position" | "normal" | "uv" | "joint" | "weight" | "index", Range>;
}

export interface Sheet {
  file: SheetFile;
  bin: ArrayBuffer;
  paint?: THREE.Texture;
}

export async function loadSheet(base: string, name: string): Promise<Sheet> {
  const get = async (file: string) => {
    const res = await fetch(`${base}/${file}`);
    if (!res.ok) throw new Error(`${file}: ${res.status}`);
    return res;
  };
  const file: SheetFile = await (await get(`${name}.json`)).json();
  const bin = await (await get(`${name}.bin`)).arrayBuffer();
  const paint = await new THREE.TextureLoader().loadAsync(`${base}/${name}.webp`);
  paint.flipY = false; // the texture coordinates count from the top
  paint.anisotropy = 4;
  return { file, bin, paint };
}

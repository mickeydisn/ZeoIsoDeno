/** Writes the meshes and the clips in the compact files of `libs/3d/character/people/format.ts`. */
import { type MeshEntry, NORMAL_ONE, POSITION_ONE, QUAT_ONE, type Range, UV_ONE } from "../../../../libs/3d/character/people/format.ts";
import type { Primitive } from "./gltf.ts";

export class Bin {
  private chunks: Uint8Array[] = [];
  private size = 0;

  /** Appends an array (kept aligned on 4 bytes) and says where it is. */
  add(a: Int16Array | Int8Array | Uint8Array | Uint16Array | Float32Array): Range {
    const bytes = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), pad = (4 - bytes.length % 4) % 4;
    const at: Range = [this.size, a.length];
    this.chunks.push(bytes, new Uint8Array(pad));
    this.size += bytes.length + pad;
    return at;
  }

  bytes(): Uint8Array {
    const out = new Uint8Array(this.size);
    let at = 0;
    for (const c of this.chunks) {
      out.set(c, at);
      at += c.length;
    }
    return out;
  }
}

const scaled = (a: number[], one: number) => a.map((v) => Math.round(v * one));

/** Weights in bytes whose sum is exactly 255. */
function weightBytes(w: number[]): Uint8Array {
  const out = new Uint8Array(w.length);
  for (let i = 0; i < w.length; i += 4) {
    const four = w.slice(i, i + 4), total = four.reduce((a, b) => a + b, 0) || 1;
    const bytes = four.map((v) => Math.round((v / total) * 255));
    bytes[bytes.indexOf(Math.max(...bytes))] += 255 - bytes.reduce((a, b) => a + b, 0);
    out.set(bytes, i);
  }
  return out;
}

export function packMesh(bin: Bin, p: Primitive, light: number[]): MeshEntry {
  return {
    triangles: p.index.length / 3,
    position: bin.add(Int16Array.from(scaled(p.position, POSITION_ONE))),
    normal: bin.add(Int8Array.from(scaled(p.normal, NORMAL_ONE))),
    uv: bin.add(Int16Array.from(scaled(p.uv, UV_ONE))),
    light: bin.add(Uint8Array.from(scaled(light, 255))),
    joints: bin.add(Uint8Array.from(p.joints)),
    weights: bin.add(weightBytes(p.weights)),
    index: bin.add(Uint16Array.from(p.index)),
  };
}

export const packTurns = (bin: Bin, values: number[]): Range => bin.add(Int16Array.from(scaled(values, QUAT_ONE)));

/**
 * Grounds that are more than three colours: that of the works (« Livraison chrono », « La Fonderie »), slabs of concrete,
 * roads of tar with yellow sides, yards of steel plates; that of a dungeon, with its own ways and what lies about there.
 * Each tile about its middle, `z`: the height of its ground. Pure.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import type { DungeonId } from "@iso-engine/generator/building/grow/dungeons/dungeonConfig.ts";
import { paint } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { tone } from "@iso-engine/generator/voxelBuilding/model/tone.ts";
import { DUNGEON_PALETTE, DUNGEON_STYLES } from "@iso-engine/generator/voxelBuilding/kits/dungeons/dungeons.ts";
import type { ColoredFace } from "@iso-engine/generator/voxelBuilding/types.ts";

/** One tile to be drawn. `open`: whether the tile on each side (+x, +y, -x, -y) is of another sort; `stain`: 0 the ground, 1 a broad stain, 2 a light patch. */
export interface Spot { x: number; y: number; z: number; seed: number; stain: number; open: readonly boolean[] }
type Draw = (s: Spot) => ColoredFace[];
export interface Floor {
  /** The set of the ground (groundSets.ts) that gives its edge and its stains. */
  site: string;
  /** The side of a step. */
  cliff: string;
  ground: Draw;
  way: Draw;
  yard: Draw;
}

/** A flat piece, `h` over the ground; u and v from -0.5 to 0.5. */
const flat = (z: number, h: number, u0: number, v0: number, u1: number, v1: number, hex: string, light = 1): ColoredFace => ({ pts: [[u0, v0, z + h], [u1, v0, z + h], [u1, v1, z + h], [u0, v1, z + h]], color: tone(hex, light) });
/** Along a side of the tile (+x, +y, -x, -y): from `a` to `b` along it, from `near` to `far` in from the edge. */
function side(k: number, z: number, h: number, a: number, b: number, near: number, far: number, hex: string, light = 1): ColoredFace {
  const p = 0.5 - far, q = 0.5 - near;
  return k === 0 ? flat(z, h, p, a, q, b, hex, light) : k === 1 ? flat(z, h, a, p, b, q, hex, light) : k === 2 ? flat(z, h, -q, a, -p, b, hex, light) : flat(z, h, a, -q, b, -p, hex, light);
}
/** A stain with eight sides. */
function blot(z: number, h: number, u: number, v: number, r: number, hex: string, light = 1): ColoredFace {
  return { pts: Array.from({ length: 8 }, (_, i): [number, number, number] => [u + Math.cos(i * Math.PI / 4) * r, v + Math.sin(i * Math.PI / 4) * r * 0.8, z + h]), color: tone(hex, light) };
}
const odd = (n: number) => Math.abs(n) % 2;

const SLAB = ["#9a9c98", "#8b8e8c", "#a7a8a2"], JOINT = "#6d706f", CINDER = ["#7b7670", "#6d6964"], TAR = "#55585c", LINE = "#e3b53a", STEEL = ["#7c8790", "#727d87"], SEAM = "#4f5961", OIL = "#3f4145", RUST = "#96603f", WEED = "#7f8f58";
export const FLOOR_OF_WORKS: Floor = {
  site: "foundry_hills", cliff: "#75787a",
  ground({ x, y, z, seed, stain }) {
    const rng = subRng(seed, `works ${x},${y}`);
    // (the broad stains: no slab there, cinders and some weeds)
    if (stain === 1) {
      const out = [flat(z, -0.02, -0.5, -0.5, 0.5, 0.5, CINDER[odd(x + y)], 0.97 + rng() * 0.06)];
      for (let n = Math.floor(rng() * 3); n > 0; n--) { const u = rng() * 0.7 - 0.4, v = rng() * 0.7 - 0.4; out.push(flat(z, -0.012, u, v, u + 0.12, v + 0.09, rng() < 0.3 ? WEED : SLAB[1], 0.92)); }
      return out;
    }
    // slabs of two by two tiles, a joint between them
    const u0 = odd(x) ? -0.5 : -0.46, v0 = odd(y) ? -0.5 : -0.46, of = subRng(seed, `slab ${Math.floor(x / 2)},${Math.floor(y / 2)}`)();
    const out = [flat(z, -0.02, -0.5, -0.5, 0.5, 0.5, JOINT), flat(z, -0.014, u0, v0, 0.5, 0.5, SLAB[stain ? 2 : of < 0.3 ? 1 : 0], 0.96 + of * 0.08)], luck = rng();
    if (luck < 0.035) out.push(blot(z, -0.01, rng() * 0.3 - 0.15, rng() * 0.3 - 0.15, 0.18 + rng() * 0.14, OIL, 1.35));
    // (a grating over a drain)
    else if (luck < 0.05) { out.push(flat(z, -0.01, -0.3, -0.3, 0.3, 0.3, SEAM)); for (let i = 0; i < 4; i++) out.push(flat(z, -0.006, -0.25, -0.24 + i * 0.13, 0.25, -0.17 + i * 0.13, STEEL[0])); }
    else if (luck < 0.075) out.push(flat(z, -0.01, -0.36, -0.1, 0.1, 0.06, RUST, 1.15));
    return out;
  },
  way({ x, y, z, seed, open }) {
    const rng = subRng(seed, `road ${x},${y}`), out = [flat(z, -0.012, -0.5, -0.5, 0.5, 0.5, TAR, 0.95 + rng() * 0.08)];
    open.forEach((yes, k) => yes && out.push(side(k, z, -0.004, -0.5, 0.5, 0, 0.07, SLAB[2]), side(k, z, -0.004, -0.5, 0.5, 0.13, 0.19, LINE)));
    // (tar laid again)
    if (rng() < 0.1) out.push(flat(z, -0.007, -0.25, -0.2, 0.22, 0.2, TAR, 0.8));
    return out;
  },
  yard({ x, y, z, open }) {
    const out = [flat(z, -0.012, -0.5, -0.5, 0.5, 0.5, SEAM), flat(z, -0.006, -0.47, -0.47, 0.47, 0.47, STEEL[odd(x + y)])];
    for (const [u, v] of [[-0.4, -0.4], [0.34, -0.4], [-0.4, 0.34], [0.34, 0.34]]) out.push(flat(z, 0, u, v, u + 0.06, v + 0.06, SEAM));
    // yellow and black along its edge
    open.forEach((yes, k) => { if (yes) for (let i = 0; i < 4; i++) out.push(side(k, z, 0.002, -0.5 + i / 4, -0.25 + i / 4, 0, 0.13, i % 2 ? "#2f3133" : LINE)); });
    return out;
  },
};

/** The ground of a dungeon, as « Le donjon » lays it (dungeonScene.ts): its colours, its ways, its courts, bones and stones. */
export function floorOfDungeon(id: string): Floor {
  const style = DUNGEON_STYLES[id as DungeonId], hex = (role: string) => DUNGEON_PALETTE[role] ?? role;
  return {
    site: id, cliff: hex(style.cliff[1]),
    ground({ x, y, z, seed, stain }) {
      const rng = subRng(seed, `lair ${x},${y}`), out = [flat(z, -0.02, -0.5, -0.5, 0.5, 0.5, hex(style.ground[stain]), 0.98 + rng() * 0.03)];
      if (rng() < 0.05) { const u = rng() * 0.5 - 0.25, v = rng() * 0.5 - 0.25; out.push(...paint(style.litter(subRng(seed, `litter ${x},${y}`)), rng, ([a, b, c]) => [a + u, b + v, c + z - 0.01])); }
      return out;
    },
    way({ x, y, z, open }) {
      const out = [flat(z, -0.012, -0.5, -0.5, 0.5, 0.5, hex(style.path[odd(x + y)]), 1.04)];
      open.forEach((yes, k) => yes && out.push(side(k, z, -0.006, -0.5, 0.5, 0, 0.1, hex(style.path[0]), 0.72)));
      return out;
    },
    yard({ x, y, z }) {
      return [flat(z, -0.012, -0.5, -0.5, 0.5, 0.5, hex(style.path[0]), 0.75), flat(z, -0.006, -0.46, -0.46, 0.46, 0.46, style.plaza, odd(x + y) ? 0.9 : 0.84)];
    },
  };
}

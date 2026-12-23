/// <reference lib="dom" />
/**
 * What the game asks the drawn world: the ground, the plants, the tile under a
 * click.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { compileMap, generateRegion, oreAmountAt } from "@iso-engine/generator/map/generate.ts";
import { groundOfCells, isWetSample, refusal } from "@iso-engine/generator/map/ground.ts";
import { hasTrunk, isOre, trunkRadius } from "@iso-engine/generator/map/plants.ts";
import { isRoadColor } from "./look/palette.ts";
import { CHUNK, tileId, type PlantRef, type PlantInstance, still } from "./chunkTypes.ts";
import { ChunkLoading } from "./chunkLoading.ts";

export abstract class ChunkQueries extends ChunkLoading {
  /**
   * The ground under point (x, z), in units: its height as drawn (the column's
   * top in "cubes", else the surface between the 4 nearest tiles) and whether
   * it can be walked on (no sea, no river, no building). Null while its chunk
   * is not loaded.
   */
  groundAt(x: number, z: number): { y: number; dry: boolean; wade?: boolean } | null {
    const tx = Math.round(x), ty = Math.round(z);
    const own = this.byKey.get(`${Math.floor(tx / CHUNK) * CHUNK},${Math.floor(ty / CHUNK) * CHUNK}`);
    const s = own && this.sample(tx, ty, own);
    if (!own || !s || !this.conf) return null;
    const [d, i] = s;
    let dry = !this.isWater(d, i);
    // water by the bank is shallow: one wades there; the middle is too deep
    const wade = !dry && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => {
      const n = this.sample(tx + a, ty + b, own);
      return !!n && !this.isWater(n[0], n[1]);
    });
    const r = this.centre;
    if (dry && r?.building && this.grain === 1) {
      const cx = tx - r.x, cy = ty - r.y;
      if (cx >= 0 && cy >= 0 && cx < r.size && cy < r.size && r.building[cy * r.size + cx]) dry = false;
    }
    if (this.mode === "cubes") return { y: this.top(d.lvl[i]), dry, wade };
    const x0 = Math.floor(x), z0 = Math.floor(z), fx = x - x0, fz = z - z0;
    const h = (a: number, b: number) => this.surfaceY(a, b, own, 1);
    const top = h(x0, z0) * (1 - fx) + h(x0 + 1, z0) * fx;
    const bottom = h(x0, z0 + 1) * (1 - fx) + h(x0 + 1, z0 + 1) * fx;
    return { y: top * (1 - fz) + bottom * fz, dry, wade };
  }

  /** Lowest, highest and mean ground of a set of tiles, and whether water or a building of the world is there. Null: not loaded. */
  groundOf(cells: { x: number; y: number }[]): { y: number; slope: number; dry: boolean } | null {
    return groundOfCells(cells, (x, y) => this.groundAt(x, y));
  }

  /** Why the ground refuses a building on these tiles, as a text code of the rules, or null. */
  blocked(cells: { x: number; y: number }[]): string | null {
    return refusal(this.groundOf(cells), cells, (x, y) => {
      const p = this.plantAt(x, y);
      return !!p && p.sheet === "VoxRock" && !isOre(p.label);
    });
  }

  /** Green ground at (x, z), its height and its map colour (0-255); null on a road, water, rock or earth (a green yard has grass; under a house it does not show). */
  grassAt(x: number, z: number): { y: number; r: number; g: number; b: number } | null {
    const tx = Math.round(x), ty = Math.round(z);
    const own = this.byKey.get(`${Math.floor(tx / CHUNK) * CHUNK},${Math.floor(ty / CHUNK) * CHUNK}`);
    const s = own && this.sample(tx, ty, own);
    if (!s || s[0].step !== 1) return null;
    const [d, i] = s, r = d.rgb[i * 3], g = d.rgb[i * 3 + 1], b = d.rgb[i * 3 + 2];
    if (g < r || g < b + 18 || isRoadColor(r, g, b) || this.isWater(d, i)) return null;
    const at = this.groundAt(x, z);
    return at ? { y: at.y, r, g, b } : null;
  }

  /** Map colour (0-255) of the ground at (x, z), or null when it is not loaded (the footsteps). */
  colorAt(x: number, z: number): [number, number, number] | null {
    const tx = Math.round(x), ty = Math.round(z);
    const own = this.byKey.get(`${Math.floor(tx / CHUNK) * CHUNK},${Math.floor(ty / CHUNK) * CHUNK}`);
    const s = own && this.sample(tx, ty, own);
    return s ? [s[0].rgb[s[1] * 3], s[0].rgb[s[1] * 3 + 1], s[0].rgb[s[1] * 3 + 2]] : null;
  }

  /** The tile under the 3D point (x, z), as the plants are drawn. */
  tileOf(x: number, z: number): { x: number; y: number } {
    return this.mode === "cubes" ? { x: Math.round(x), y: Math.round(z) } : { x: Math.floor(x), y: Math.floor(z) };
  }

  /**
   * The plant of tile (tx, ty), or null: no plant, not loaded, or not at full detail (grain 1 only).
   * A plant the game took is null unless `withTaken`.
   */
  plantAt(tx: number, ty: number, withTaken = false): PlantRef | null {
    if (this.grain !== 1 || !this.flora.size) return null;
    if (!withTaken && this.taken.has(tileId(tx, ty))) return null;
    const own = this.byKey.get(`${Math.floor(tx / CHUNK) * CHUNK},${Math.floor(ty / CHUNK) * CHUNK}`);
    const d = own?.data;
    if (!d || d.step !== 1) return null;
    const it = d.item[(ty - d.y) * d.size + (tx - d.x)];
    if (it === undefined || it < 0) return null;
    const label = this.flora.labels[this.flora.itemLabel[it] ?? 0];
    if (!label || label.name === "cone") return null;
    const box = label.shapes[0].geo.boundingBox ?? (label.shapes[0].geo.computeBoundingBox(), label.shapes[0].geo.boundingBox);
    return { x: tx, y: ty, sheet: label.sheet, label: label.name, height: (box?.max.y ?? 1) * label.scale, tree: label.tree };
  }

  /** Is this item of the map a tree with a trunk? */
  isTrunk(item: number): boolean {
    const l = item < 0 ? undefined : this.flora.labels[this.flora.itemLabel[item] ?? 0];
    return !!l?.tree && l.name !== "cone" && !/bush|fern|reed/.test(l.name);
  }

  /** The trunks and the large rocks around (x, z), as discs nobody walks through. */
  trunksNear(x: number, z: number, radius: number): { x: number; z: number; r: number }[] {
    const out: { x: number; z: number; r: number }[] = [];
    for (let ty = Math.floor(z - radius); ty <= Math.ceil(z + radius); ty++) {
      for (let tx = Math.floor(x - radius); tx <= Math.ceil(x + radius); tx++) {
        const p = this.plantAt(tx, ty);
        if (!p || !hasTrunk(p)) continue;
        out.push({ x: tx, z: ty, r: trunkRadius(p.label) });
      }
    }
    return out;
  }

  /** Map tiles of water, by chunk, for what lies beyond the drawn chunks (boats cross the map). */
  private seas = new Map<string, Uint8Array>();
  private seasOf: unknown = null;

  /** Is tile (tx, ty) water, loaded or not? From the drawn chunk when there is one, else from the map generator. */
  wetTile(tx: number, ty: number): boolean {
    if (!this.conf) return false;
    const cx = Math.floor(tx / CHUNK) * CHUNK, cy = Math.floor(ty / CHUNK) * CHUNK, key = `${cx},${cy}`;
    const own = this.byKey.get(key), s = own && this.sample(tx, ty, own);
    if (s && s[0].step === 1) return this.isWater(s[0], s[1]);
    if (this.seasOf !== this.conf) this.seas.clear(), this.seasOf = this.conf;
    let sea = this.seas.get(key);
    if (!sea) {
      const r = generateRegion(this.conf, { x: cx, y: cy, size: CHUNK, step: 1 }), level = this.conf.world.waterLvl;
      this.seas.set(key, sea = Uint8Array.from(r.peakType, (p, i) => +(isWetSample(r.fields.fLvl[i], p, level))));
    }
    return !!sea[(ty - cy) * CHUNK + tx - cx];
  }

  /** The pieces in an ore tile (undefined: the tile has none). */
  oreAt(tx: number, ty: number): number | undefined {
    if (!this.conf) return undefined;
    if (this.oreOf !== this.conf) {
      this.oreOf = this.conf;
      this.oreMap = compileMap(this.conf);
      this.ores.clear();
    }
    const k = tileId(tx, ty);
    let n = this.ores.get(k);
    if (n === undefined) this.ores.set(k, n = oreAmountAt(this.oreMap!, tx, ty));
    return n || undefined;
  }

  /** The copies drawn inside the rectangle [x0, x1) × [z0, z1) (3D units), of the chunks that hold it. */
  plantInstances(x0: number, z0: number, x1: number, z1: number): PlantInstance[] {
    const out: PlantInstance[] = [];
    for (let cy = Math.floor(z0 / CHUNK) * CHUNK; cy < z1; cy += CHUNK) {
      for (let cx = Math.floor(x0 / CHUNK) * CHUNK; cx < x1; cx += CHUNK) {
        const g = this.byKey.get(`${cx},${cy}`)?.plants;
        if (!g) continue;
        for (const mesh of g.children as THREE.InstancedMesh[]) {
          const a = mesh.instanceMatrix.array;
          for (let i = 0; i < mesh.count; i++) {
            const x = a[i * 16 + 12], z = a[i * 16 + 14];
            if (x >= x0 && x < x1 && z >= z0 && z < z1) out.push({ mesh, i, x, z });
          }
        }
      }
    }
    return out;
  }

  /** The copies of one tile. */
  tileInstances(tx: number, ty: number): PlantInstance[] {
    const s = this.mode === "cubes" ? -0.5 : 0;
    return this.plantInstances(tx + s, ty + s, tx + s + 1, ty + s + 1);
  }

  /** A mesh still drawn: its chunk has not drawn its plants again since. */
  alive(mesh: THREE.Object3D): boolean {
    return mesh.parent?.parent === this.group;
  }

  /** The number `taken` holds for a tile. */
  tileKeyOf(x: number, y: number): number {
    return tileId(x, y);
  }

  /** The plants of these tiles are not drawn again until `showTiles`. */
  hideTiles(tiles: { x: number; y: number }[]): void {
    for (const t of tiles) this.taken.add(tileId(t.x, t.y));
  }

  /** Draws these tiles' plants again: the chunk that holds them draws its plants again. */
  showTiles(tiles: { x: number; y: number }[]): void {
    for (const t of tiles) {
      this.taken.delete(tileId(t.x, t.y));
      const c = this.byKey.get(`${Math.floor(t.x / CHUNK) * CHUNK},${Math.floor(t.y / CHUNK) * CHUNK}`);
      if (c) c.plantsDirty = true;
    }
  }

  /** The first ground point the ray hits, or null. Only the chunks the ray crosses are tested, nearest first. */
  pick(ray: THREE.Raycaster): THREE.Vector3 | null {
    const p = new THREE.Vector3();
    const near = this.chunks
      .filter((c) => c.ground?.visible && ray.ray.intersectBox(c.box, p))
      .map((c) => ({ c, d: p.distanceToSquared(ray.ray.origin) }))
      .sort((a, b) => a.d - b.d);
    for (const { c } of near) {
      const hit = ray.intersectObject(c.ground!, false)[0];
      if (hit) return hit.point;
    }
    return null;
  }
}

/// <reference lib="dom" />
/**
 * The ground of a chunk: its smooth or faceted surface, its water and road
 * mask, and the mist over the mountains.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { type Cells } from "./cells.ts";
import { disposeMist, mistGroup } from "./mist.ts";
import { isRoadColor } from "./look/palette.ts";
import { CHUNK, BANK_BLUR, PATH_BLUR, LAND_FALLBACK, MIST_PUFFS, MIST_SIZE, MIST_SHARE, tileHash, type Chunk } from "./chunkTypes.ts";
import { oreGround } from "./flora.ts";
import { ChunkState } from "./chunkState.ts";

export abstract class ChunkGround extends ChunkState {
  /** Height of the surface at tile (tx, ty): the column top, softened over its neighbours in "natural". */
  protected surfaceY(tx: number, ty: number, own: Chunk, mod: number): number {
    const at = (x: number, y: number) => this.heightAt(x, y, own);
    if (this.mode !== "natural") return at(tx, ty);
    // 3 × 3 average, the middle counted twice: terraces become slopes
    let sum = at(tx, ty), n = 1;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        sum += at(tx + dx * mod, ty + dy * mod);
        n++;
      }
    }
    return sum / n;
  }

  /** Is sample `i` of `d` water (sea or river)? The same test as `groundAt`. */
  protected isWater(d: Cells, i: number): boolean {
    return d.peakType[i] === 1 || Math.floor(d.fLvl[i]) < (this.conf?.world.waterLvl ?? 0);
  }

  /** Colour (0-255) of the land around tile (tx, ty): mean of the samples that are neither road nor water, 1 to 3 steps away. */
  protected landAround(tx: number, ty: number, own: Chunk, mod: number): number[] {
    for (let ring = 1; ring <= 3; ring++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (const [dx, dy] of ChunkState.DIRS8) {
        const s = this.sample(tx + dx * ring * mod, ty + dy * ring * mod, own);
        if (!s) continue;
        const [d, i] = s, cr = d.rgb[i * 3], cg = d.rgb[i * 3 + 1], cb = d.rgb[i * 3 + 2];
        if (this.isWater(d, i) || isRoadColor(cr, cg, cb)) continue;
        r += cr, g += cg, b += cb, n++;
      }
      if (n) return [r / n, g / n, b / n];
    }
    return LAND_FALLBACK;
  }

  /**
   * One surface per chunk, its vertices on the tiles every `mod` tiles, its last
   * row and column on the neighbours' first ones, so chunks of the same detail
   * join. A skirt hangs from its four edges, under the joins between details.
   *
   * Besides the colour, each vertex carries a mask `aMask` = (road, water, light,
   * depth, or minus the thickness of the trees on dry land) for the ground shader (groundFx.ts): it paints crisp roads and water
   * where the mask passes 0.5. A road or water vertex takes the colour of the land
   * around it, so no grey or blue fringe bleeds into the grass. The normals are
   * computed from the heights around, neighbour chunks included, so the light does
   * not change at a chunk's edge (the bands seen on the ground).
   */
  protected drawSurface(c: Chunk, mod: number, k: number): void {
    const n = k + 1, color = this.color;
    const waterLvl = this.conf?.world.waterLvl ?? 0;
    const pos: number[] = [], col: number[] = [], idx: number[] = [], mask: number[] = [], nor: number[] = [];
    // heights on a grid one ring wider than the chunk (for the normals)
    const w = n + 2, hs = new Float32Array(w * w);
    for (let j = -1; j <= n; j++) {
      for (let i = -1; i <= n; i++) hs[(j + 1) * w + i + 1] = this.surfaceY(c.x + i * mod, c.y + j * mod, c, mod);
    }
    // the water's tiles, averaged the same way: its depth, its shallows and its sand follow the bank
    const wet = new Float32Array((n + 6) * (n + 6)), ww = n + 6;
    let waters = 0;
    for (let j = 0; j < ww; j++) {
      for (let i = 0; i < ww; i++) {
        const s = this.sample(c.x + (i - 3) * mod, c.y + (j - 3) * mod, c);
        if (s && this.isWater(s[0], s[1])) wet[j * ww + i] = 1, waters++;
      }
    }
    const flood = (i: number, j: number): number => {
      if (!waters || waters === ww * ww) return waters ? 1 : 0;
      if (mod > 2) return wet[(j + 3) * ww + i + 3];
      let sum = 0;
      for (let b = 0; b < 7; b++) for (let a = 0; a < 7; a++) sum += wet[(j + b) * ww + i + a] * BANK_BLUR[a] * BANK_BLUR[b];
      return sum;
    };
    // the roads' tiles, averaged over 5 × 5: their stairs become curves, and the path is narrower than its tiles
    const rw = n + 4, onRoad = new Float32Array(rw * rw);
    let roads = 0;
    for (let j = 0; j < rw; j++) {
      for (let i = 0; i < rw; i++) {
        const s = this.sample(c.x + (i - 2) * mod, c.y + (j - 2) * mod, c);
        if (s && isRoadColor(s[0].rgb[s[1] * 3], s[0].rgb[s[1] * 3 + 1], s[0].rgb[s[1] * 3 + 2])) onRoad[j * rw + i] = 1, roads++;
      }
    }
    const path = (i: number, j: number): number => {
      if (!roads) return 0;
      const own = onRoad[(j + 2) * rw + i + 2];
      if (mod > 1) return own;
      let sum = 0;
      for (let b = 0; b < 5; b++) for (let a = 0; a < 5; a++) sum += onRoad[(j + b) * rw + i + a] * PATH_BLUR[a] * PATH_BLUR[b];
      // a path one or two tiles wide keeps its tiles
      if (own && sum < 0.5) return 0.62;
      return Math.min(1, Math.max(0, 0.5 + (sum - 0.69) * 1.6));
    };
    // the trees of the tiles, to know where a group of them stands (the forest floor)
    const trunks = new Float32Array((n + 4) * (n + 4)), tw = n + 4;
    for (let j = 0; j < tw; j++) {
      for (let i = 0; i < tw; i++) {
        const s = this.sample(c.x + (i - 2) * mod, c.y + (j - 2) * mod, c), it = s ? s[0].item[s[1]] : -1;
        const label = it >= 0 ? this.flora.labels[this.flora.itemLabel[it] ?? 0] : undefined;
        if (label?.tree) trunks[j * tw + i] = 1;
      }
    }
    /** How thick the trees stand round a vertex, 0 to 1 (a lone tree: next to nothing). */
    const thick = (i: number, j: number): number => {
      let sum = 0;
      for (let b = 0; b < 5; b++) for (let a = 0; a < 5; a++) sum += trunks[(j + b) * tw + i + a] * PATH_BLUR[a] * PATH_BLUR[b];
      return sum;
    };
    const put = (tx: number, ty: number, i: number, j: number) => {
      const h = (a: number, b: number) => hs[(b + 1) * w + a + 1];
      pos.push(tx, h(i, j), ty);
      // normal of the surface y = f(x, z): (-df/dx, 1, -df/dz)
      const nx = -(h(i + 1, j) - h(i - 1, j)) / (2 * mod), nz = -(h(i, j + 1) - h(i, j - 1)) / (2 * mod);
      const len = Math.hypot(nx, 1, nz);
      nor.push(nx / len, 1 / len, nz / len);
      const s = this.sample(tx, ty, c) ?? this.sample(Math.min(tx, c.x + CHUNK - 1), Math.min(ty, c.y + CHUNK - 1), c)!;
      const [d, q] = s;
      const road = isRoadColor(d.rgb[q * 3], d.rgb[q * 3 + 1], d.rgb[q * 3 + 2]);
      const water = this.isWater(d, q);
      const light = this.light(tx, ty, c, mod);
      if (road || water) {
        const l = this.landAround(tx, ty, c, mod);
        color.setRGB(l[0] / 255, l[1] / 255, l[2] / 255);
      } else color.setRGB(d.rgb[q * 3] / 255, d.rgb[q * 3 + 1] / 255, d.rgb[q * 3 + 2] / 255);
      // the ground of an ore field is a little stained, no more
      const it = mod === 1 ? d.item[q] : -1;
      const below = it >= 0 && !road && !water ? this.flora.labels[this.flora.itemLabel[it] ?? 0] : undefined;
      if (below?.flat) color.lerp(this.soil.setRGB(...oreGround(below.name)), 0.22);
      color.multiplyScalar(light);
      col.push(color.r, color.g, color.b);
      // depth: rivers are shallow, the sea gets deeper below the water level
      // a river is clear at its edge and darker towards the middle (the more water around the vertex, the deeper)
      const wetHere = flood(i, j);
      const depth = d.peakType[q] === 1 ? 0.1 + 0.3 * Math.min(1, Math.max(0, (wetHere - 0.5) * 2)) : Math.min(1, Math.max(0, (waterLvl - d.fLvl[q]) / 14)) * 0.85 + 0.1;
      // far from any water the depth is not read: that room carries the trees (negative)
      mask.push(water ? 0 : path(i, j), wetHere, light, wetHere || road ? depth : -thick(i, j));
    };
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) put(c.x + i * mod, c.y + j * mod, i, j);
    }
    for (let j = 0; j < k; j++) {
      for (let i = 0; i < k; i++) {
        const a = j * n + i;
        idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    }
    // skirts: each edge again, lowered to the ground's foot
    const edges = [
      Array.from({ length: n }, (_, i) => i),
      Array.from({ length: n }, (_, i) => k * n + i),
      Array.from({ length: n }, (_, j) => j * n),
      Array.from({ length: n }, (_, j) => j * n + k),
    ];
    // vertices of their own (top copy, then foot), so the surface's normals stay its own
    for (const e of edges) {
      const top = pos.length / 3, foot = top + n;
      for (const y of [-1, 0]) {
        for (const v of e) {
          pos.push(pos[v * 3], y < 0 ? pos[v * 3 + 1] : 0, pos[v * 3 + 2]);
          col.push(col[v * 3], col[v * 3 + 1], col[v * 3 + 2]);
          mask.push(mask[v * 4], mask[v * 4 + 1], mask[v * 4 + 2], mask[v * 4 + 3]);
        }
      }
      for (let t = 0; t < k; t++) idx.push(top + t, foot + t, top + t + 1, top + t + 1, foot + t, foot + t + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute("aMask", new THREE.Float32BufferAttribute(mask, 4));
    g.setIndex(idx);
    g.computeVertexNormals();
    // the surface's own normals (from the heights around), over the ones of its triangles; the skirts keep theirs
    const normals = g.getAttribute("normal") as THREE.BufferAttribute;
    for (let v = 0; v < n * n; v++) normals.setXYZ(v, nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]);
    c.ground = new THREE.Mesh(g, this.mode === "flat" ? this.flatMat : this.smoothMat);
  }

  /** A few mist puffs over a chunk whose ground is mostly over the mountain level. */
  protected drawMist(c: Chunk): void {
    if (!this.mistOn || !this.conf || !c.data) return;
    const d = c.data, mount = this.conf.world.mountLvl;
    const high: number[] = [];
    for (let i = 0; i < d.lvl.length; i++) if (d.lvl[i] > mount) high.push(i);
    if (high.length < d.lvl.length * MIST_SHARE) return;
    const points: THREE.Vector3[] = [];
    for (let k = 0; k < MIST_PUFFS; k++) {
      const i = high[(tileHash(c.x + k * 17, c.y - k * 31) % high.length)];
      const x = d.x + (i % d.size) * d.step, y = d.y + Math.floor(i / d.size) * d.step;
      points.push(new THREE.Vector3(x, this.top(d.lvl[i]) + MIST_SIZE * 0.12, y));
    }
    c.mist = mistGroup(points, MIST_SIZE, tileHash(c.x, c.y));
    c.mist.visible = c.ground?.visible ?? true;
    this.group.add(c.mist);
  }

  protected freeMist(c: Chunk): void {
    if (!c.mist) return;
    this.group.remove(c.mist);
    disposeMist(c.mist);
    c.mist = null;
  }
}

/// <reference lib="dom" />
/**
 * A square world of `chunks` × `chunks` chunks of CHUNK × CHUNK tiles, all
 * shown. Each chunk is drawn with one sample every `mod` tiles, the ladder of
 * `mapGridMod` of the iso game's fly menu (apps/game-iso/web/js/menu/sections/flyMenu.ts):
 * 1 near the camera (exact, smoothed like the game), then 2, 4, 8, 16, 32 the
 * farther it is.
 *
 * Loading: a coarse overview of the whole world comes first (it gives every
 * chunk a first look and the height range), then the chunks that need more
 * detail are generated nearest first by a pool of workers. A chunk that went
 * far keeps its data, resampled, and is drawn coarser without a new request.
 * Chunks out of the camera's view are hidden (three r128 does not cull instanced
 * meshes by their instances).
 *
 * In layers: chunkState → chunkGround → chunkPlants → chunkLoading →
 * chunkQueries → this file (the frame, the settings, the meshes).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import { resample } from "./cells.ts";
import { Flora } from "./flora.ts";
import { addGrain } from "./groundFx.ts";
import { animateMist } from "./mist.ts";
import { isRoadColor } from "./look/palette.ts";
import type { WorkerIn } from "./worker.ts";
import { CHUNK, SHADOW_FAR, BUILD_BUDGET, RIVER, LENS, ROAD, Tier, unit, type GroundMode, still, type Chunk, type Slot } from "./chunkTypes.ts";
import { Fusion } from "./fusion.ts";
import { ChunkQueries } from "./chunkQueries.ts";
export { CENTRE, CHUNK, GRAINS, MODS, still, tileId } from "./chunkTypes.ts";
export type { CityStats, GroundMode, PlantInstance, PlantRef } from "./chunkTypes.ts";

export class ChunkWorld extends ChunkQueries {
  constructor(camera: THREE.PerspectiveCamera) {
    super(camera);
    for (const mat of [this.groundMat, this.flatMat]) this.paintGround(mat);
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    for (let i = 0; i < n; i++) {
      const slot: Slot = { worker: new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }), job: null };
      slot.worker.onmessage = (ev) => this.answer(slot, ev.data);
      slot.worker.onerror = (e) => {
        slot.job = null;
        this.onError(`Generator error: ${e.message}`);
      };
      this.slots.push(slot);
    }
  }

  /** Puts the painted ground (groundFx.ts) on a ground material. */
  paintGround(mat: THREE.Material): void {
    addGrain(mat, this.groundFx);
  }

  /** The smooth land, the one a game shows: the page paints it itself, its program being slow to link. */
  get smoothGround(): THREE.MeshPhongMaterial {
    return this.smoothMat;
  }

  /** True once the heights are known (the overview came). */
  get ready(): boolean {
    return this.overviewDone;
  }

  /** Far chunks merged into few meshes (fusion.ts). */
  readonly fusion = new Fusion(this.group, CHUNK);

  /** A new world: every chunk is dropped and loaded again. */
  start(conf: MapConf, chunks: number, city: boolean): void {
    this.fusion.clear();
    this.dropGhost();
    this.gen++;
    this.conf = conf;
    this.flora.bind(conf);
    this.withCity = city;
    this.overviewDone = this.centreDone = false;
    this.overviewWin = -1;
    this.min = Infinity;
    this.max = -Infinity;
    this.centre = null;
    this.city = null;
    for (const c of this.chunks) this.free(c);
    this.chunks = [];
    this.chunkCount = chunks;
    this.side = chunks * CHUNK;
    this.place(this.ox, this.oy);
    for (const s of this.slots) s.worker.postMessage({ type: "conf", gen: this.gen, conf, voxel: this.voxel } satisfies WorkerIn);
    this.onCentre();
  }

  /**
   * A new grain, the world's middle on unit (x, y) of it: the chunks are loaded
   * again (with one sample every `grain` tiles at most); the old meshes, shrunk
   * by old / new grain around unit 0, stay until the new ones are all drawn.
   */
  setGrain(grain: number, x: number, y: number): void {
    if (grain === this.grain || !this.conf) return;
    const f = this.grain / grain;
    this.fusion.clear();
    this.dropGhost();
    const ghost = new THREE.Group();
    ghost.scale.setScalar(f);
    for (const c of this.chunks) {
      for (const m of [c.ground, c.plants]) if (m) ghost.add(m);
      this.freeMist(c);
      c.ground = c.plants = null;
      c.tier = Tier.None;
      c.plantTris = 0;
      c.data = null;
      c.gone = true;
    }
    this.group.add(ghost);
    this.ghost = ghost;
    this.grain = grain;
    this.groundFx.uTiles.value = grain;
    this.gen++;
    for (const s of this.slots) s.worker.postMessage({ type: "conf", gen: this.gen, conf: this.conf!, voxel: this.voxel } satisfies WorkerIn);
    this.overviewWin = -1;
    this.chunks = [];
    this.setUnit();
    this.ox = Number.NaN;
    this.moveTo(x, y);
    this.onCentre();
  }

  /**
   * Moves the world so its middle is the chunk corner nearest tile (x, y): the
   * chunks still inside are kept, the others are dropped, the new ones loaded
   * (first a coarse overview of the new window, then by distance).
   */
  moveTo(x: number, y: number): void {
    const ox = Math.round(x / CHUNK) * CHUNK, oy = Math.round(y / CHUNK) * CHUNK;
    if (ox === this.ox && oy === this.oy) return;
    this.place(ox, oy);
  }

  /** Changes how the ground is drawn: every chunk is redrawn from its data. */
  setMode(mode: GroundMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    for (const c of this.chunks) c.dirty = true;
  }

  /** Whether the ground's meshes cast and receive the sun's shadows. */
  set shadows(on: boolean) {
    this.shadowsOn = on;
    for (const c of this.chunks) {
      c.ground?.traverse((o) => (o.castShadow = o.receiveShadow = on));
      c.plants?.traverse((o) => (o.receiveShadow = on));
      this.castPlants(c, on && c.dist < SHADOW_FAR);
    }
  }

  /** Ambient occlusion baked in the colours: strength 0 (off) to 1, reach in tiles. */
  setOcclusion(strength: number, reach: number): void {
    if (strength === this.aoStrength && reach === this.aoReach) return;
    this.aoStrength = strength;
    this.aoReach = reach;
    for (const c of this.chunks) c.dirty = true;
  }

  /** Redraws every chunk with a new height or with/without the plants (no new generation). */
  redraw(height: number, items: boolean, mountains = this.mountains): void {
    const changed = height !== this.height || mountains !== this.mountains;
    this.height = height;
    this.mountains = mountains;
    this.items = items;
    this.setUnit();
    for (const c of this.chunks) c.dirty = true;
    if (changed) this.onCentre();
  }

  /** The models of the items (Voxel Environment): every chunk's items are drawn again. */
  /** One of the forest's own trees as a single mesh (a street lines itself with them); null when it has no model. */
  treeMesh(name: string, seed: number): THREE.InstancedMesh | null {
    const tree = this.flora.treeOf(name, seed);
    if (!tree) return null;
    const mesh = new THREE.InstancedMesh(tree.geo, this.flora.material, 1);
    // dulled as the forest is (hue, saturation, brightness): the raw leaves look like plastic
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array([0, 0.6, 0.55]), 3);
    mesh.setMatrixAt(0, new THREE.Matrix4().makeRotationY(seed * 2.4).scale(new THREE.Vector3().setScalar(tree.scale * 0.55)));
    mesh.customDepthMaterial = this.flora.depth;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.userData.shared = true; // the shape is the flora's: never freed with the street
    return mesh;
  }

  setFlora(flora: Flora): void {
    flora.wind.uWind.value = this.flora.wind.uWind.value;
    this.flora = flora;
    if (this.conf) flora.bind(this.conf);
    for (const c of this.chunks) c.plantsDirty = true;
  }

  /** The ground's grain: strength 0 (off) to about 0.4. Only a uniform: nothing is redrawn. */
  setGroundGrain(strength: number): void {
    this.groundFx.uGrain.value = strength;
  }

  /** The vegetation moving in the wind: strength 0 (still) to 2. Only a uniform. */
  setWind(strength: number): void {
    this.flora.wind.uWind.value = strength;
  }

  /** Opens the leaves in front of a point (see `SEE_POINTS` in flora.ts); radius 0 closes them. */
  setSee(i: number, x: number, y: number, z: number, radius: number): void {
    this.flora.wind.uSee.value[i].set(x, y, z, radius);
  }

  /** Light mist over the mountains: every chunk's is made again or dropped. */
  setMist(on: boolean): void {
    if (on === this.mistOn) return;
    this.mistOn = on;
    for (const c of this.chunks) {
      this.freeMist(c);
      if (on && c.shown) this.drawMist(c);
    }
  }

  /** Items drawn and their triangles, in full models and in proxies. */
  plantStats(): { full: number; proxy: number; tris: number } {
    let full = 0, proxy = 0, tris = 0;
    for (const c of this.chunks) {
      if (c.tier === Tier.Full) full++;
      else if (c.tier === Tier.Proxy) proxy++;
      tris += c.plantTris;
    }
    return { full, proxy, tris };
  }

  /** Chunks drawn at the detail they want, chunks in all, squares being generated. */
  progress(): { ready: number; total: number; busy: number } {
    let ready = 0;
    for (const c of this.chunks) if (c.have && c.have <= c.want && c.shown === Math.max(c.want, c.have)) ready++;
    return { ready, total: this.chunks.length, busy: this.slots.filter((s) => s.job).length };
  }

  /** Once per frame: detail by distance, requests, meshes, culling. */
  update(): void {
    if (!this.conf) return;
    const p = this.camera.position;
    // a long lens brings things nearer: distances count as seen through the usual one
    const lens = Math.tan(this.camera.fov * Math.PI / 360) / LENS;
    for (const c of this.chunks) {
      const dx = Math.max(Math.abs(p.x - c.mx) - CHUNK / 2, 0);
      const dz = Math.max(Math.abs(p.z - c.my) - CHUNK / 2, 0);
      c.dist = Math.hypot(dx, dz, p.y) * lens;
    }
    this.fitDetail();
    for (const c of this.chunks) {
      c.want = this.modAt(c.dist, this.detail);
      // far again: keep only what is drawn
      if (c.data && c.want >= c.have * 4 && c.loading === 0) {
        c.data = resample(c.data, c.x, c.y, CHUNK / c.want, c.want);
        c.have = c.want;
      }
    }
    this.fitPlants();
    this.dispatch();
    if (this.overviewDone) this.build();
    if (this.ghost && this.chunks.every((c) => c.shown)) this.dropGhost();
    this.cull();
    this.fusion.update(this.chunks, performance.now() / 1000, this.frustum);
    // what moves: the wind in the vegetation, the mist
    const t = performance.now() / 1000;
    this.flora.tick(t);
    this.groundFx.uTime.value = t % 3600;
    for (const c of this.chunks) if (c.mist?.visible) animateMist(c.mist, t);
  }

  /**
   * The finest `detail` whose columns stay under `budget`: near the ground the
   * exact area is small, seen from far (satellite) the whole world gets fine.
   * Changed only when it moves by more than 15 %, so chunks don't flicker.
   */
  protected fitDetail(): void {
    const count = (detail: number) => {
      let n = 0;
      for (const c of this.chunks) n += (CHUNK / this.modAt(c.dist, detail)) ** 2;
      return n;
    };
    let lo = 16, hi = 8000;
    if (count(hi) <= this.budget) lo = hi;
    else {
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        if (count(mid) <= this.budget) lo = mid;
        else hi = mid;
      }
    }
    if (Math.abs(lo - this.detail) > this.detail * 0.15 || count(this.detail) > this.budget * 1.15) this.detail = lo;
  }

  // ---------- requests ----------

  // ---------- meshes ----------

  protected build(): void {
    const todo = this.chunks.filter((c) => c.data && (c.dirty || c.plantsDirty || c.shown !== Math.max(c.want, c.have)));
    todo.sort((a, b) => a.dist - b.dist);
    const t0 = performance.now();
    for (const c of todo) {
      if (c.dirty || c.shown !== Math.max(c.want, c.have)) this.draw(c);
      else this.drawPlants(c);
      if (performance.now() - t0 > BUILD_BUDGET) break;
    }
  }

  /** One column per sample, every `mod` tiles (mod ≥ the data's), or one surface (see `mode`). */
  protected draw(c: Chunk): void {
    this.free(c);
    const d = c.data!;
    const mod = Math.max(c.want, c.have), f = mod / d.step, k = CHUNK / mod;
    const { m, color } = this;
    const at = (r: number, col: number) => r * f * d.size + col * f;
    if (this.mode !== "cubes") this.drawSurface(c, mod, k);
    else {
      const cubes = new THREE.InstancedMesh(this.box, this.groundMat, k * k);
      for (let r = 0; r < k; r++) {
        for (let col = 0; col < k; col++) {
          const i = at(r, col), h = this.top(d.lvl[i]);
          m.makeScale(mod, h, mod).setPosition(c.x + col * mod + (mod - 1) / 2, h / 2, c.y + r * mod + (mod - 1) / 2);
          cubes.setMatrixAt(r * k + col, m);
          // the engine paints rivers black; in 3D they are water
          if (d.peakType[i] === 1) color.setHex(RIVER);
          else if (isRoadColor(d.rgb[i * 3], d.rgb[i * 3 + 1], d.rgb[i * 3 + 2])) color.setHex(ROAD);
          else color.setRGB(d.rgb[i * 3] / 255, d.rgb[i * 3 + 1] / 255, d.rgb[i * 3 + 2] / 255);
          color.multiplyScalar(this.light(c.x + col * mod, c.y + r * mod, c, mod));
          cubes.setColorAt(r * k + col, color);
        }
      }
      c.ground = cubes;
    }
    const ground = c.ground!;
    ground.frustumCulled = false;
    ground.castShadow = ground.receiveShadow = this.shadowsOn;
    still(ground);
    this.group.add(ground);

    c.shown = mod;
    c.dirty = false;
    // only near ground moves what is laid on it: a far chunk drawn again changes nothing under a path
    if (mod === 1) this.groundEpoch++;
    this.drawPlants(c);
    this.freeMist(c);
    this.drawMist(c);
  }

  protected override free(c: Chunk): void {
    if (c.ground) {
      this.group.remove(c.ground);
      c.ground.userData.gone = true;
      // the columns share their geometry; a surface owns its own
      this.dispose(c.ground);
    }
    this.freePlants(c);
    this.freeMist(c);
    c.ground = null;
    c.shown = 0;
    c.tier = Tier.None;
  }

  protected cull(): void {
    this.camera.updateMatrixWorld();
    this.viewProj.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.viewProj);
    for (const c of this.chunks) {
      if (!c.ground) continue;
      const seen = this.frustum.intersectsBox(c.box);
      c.ground.visible = seen;
      if (c.plants) c.plants.visible = seen;
      this.castPlants(c, this.shadowsOn && c.dist < SHADOW_FAR);
      if (c.mist) c.mist.visible = seen;
    }
  }

  // ---------- plants, for the game ----------

  /** Added to a tile (tx, ty) to get the middle of its plants' cell: they stand between vertex tx and tx + 1 on a surface. */
  get tileShift(): number {
    return this.mode === "cubes" ? 0 : 0.5;
  }
}

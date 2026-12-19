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
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { MapConf, MapRegionRequest } from "@iso-engine/generator/map/types.ts";
import { type Cells, overlay, resample } from "./cells.ts";
import type { WorkerIn } from "./worker.ts";

/** Tiles per chunk side (two chunks of the engine's smoothing). */
export const CHUNK = 64;
/** Tiles per sample, from near to far (flyMenu's mapGridMod). */
export const MODS = [1, 2, 4, 8, 16, 32];
/** The centre area (tiles), exact, with the city and the characters. */
export const CENTRE = 192;
/**
 * Grains, from near to far: one 3D unit = `grain` tiles (flyMenu's mapGridMod,
 * past the window). Not past 16: farther, the world's shapes (a few hundred
 * tiles) are smaller than a sample and the picture becomes noise.
 */
export const GRAINS = [1, 2, 4, 8, 16];
/** Samples per side of the first overview. */
const OVERVIEW = 128;
/** Height of one tile level, in tiles, and of the whole relief at most (at height 1). */
const LEVEL = 0.35;
const MAX_RELIEF = 30;
/** Time given each frame to building meshes (ms). */
const BUILD_BUDGET = 6;
/** Colour of the river tiles (peak type 1). */
const RIVER = 0x3d7fc1;

/** How the ground is drawn: columns, a faceted surface (low poly), or a smooth one with softened heights. */
export type GroundMode = "cubes" | "flat" | "natural";

export interface CityStats {
  roads: number;
  buildings: number;
  ms: number;
}

interface Chunk {
  x: number;
  y: number;
  /** Tile at the middle, for the distance. */
  mx: number;
  my: number;
  box: THREE.Box3;
  dist: number;
  /** Mod wanted for its distance, mod of its data (0 = none), mod drawn (0 = none), mod asked (0 = none). */
  want: number;
  have: number;
  shown: number;
  loading: number;
  data: Cells | null;
  dirty: boolean;
  ground: THREE.Mesh | null;
  plants: THREE.InstancedMesh | null;
  /** Dropped when the world moved away; its answers are thrown away. */
  gone?: boolean;
}

type Job =
  | { kind: "overview"; win: number }
  | { kind: "centre" }
  | { kind: "chunk"; chunk: Chunk; mod: number };

interface Slot {
  worker: Worker;
  job: Job | null;
}

/** A box without its bottom face, never seen from above (BoxGeometry faces: +x -x +y -y +z -z). */
function columnGeometry(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const index = Array.from(g.getIndex()!.array);
  g.setIndex([...index.slice(0, 18), ...index.slice(24)]);
  g.clearGroups();
  return g;
}

export class ChunkWorld {
  readonly group = new THREE.Group();
  /** Most columns drawn at once ("Détail"): the detail by distance is fitted to it each frame. */
  budget = 300_000;
  /** Distance (tiles) under which chunks are exact; each doubling halves the detail. Fitted to `budget`. */
  detail = 160;
  /** Called when the centre area or the heights change (city, characters). */
  onCentre: () => void = () => {};
  onError: (msg: string) => void = () => {};

  /** Centre area, step 1, with the city's changes; null until it comes. */
  centre: Cells | null = null;
  city: CityStats | null = null;
  /** World side, in tiles. */
  side = 0;
  /**
   * Tiles per 3D unit. Every position here (chunks, `ox`, `oy`, `side`, the
   * cells' x, y and step) is in units; only the requests to the workers are in
   * tiles. Heights are divided by it too, so the scene is the world shrunk.
   */
  grain = 1;
  /** The last grain's meshes, shrunk to the new one, shown until the new grain is drawn. */
  private ghost: THREE.Group | null = null;
  /** Unit at the middle of the world (a chunk corner): the world follows the view. */
  ox = 0;
  oy = 0;

  private chunks: Chunk[] = [];
  private slots: Slot[] = [];
  private gen = 0;
  private seq = 0;
  private conf: MapConf | null = null;
  private withCity = false;
  private overviewDone = false;
  /** Window number (moves of the world) and the one the last overview was for. */
  private win = 0;
  private overviewWin = -1;
  private chunkCount = 0;
  /** Display factor of the levels above the mountain level ("Taille des montagnes"). */
  private mountains = 1;
  private mode: GroundMode = "cubes";
  /** Chunks by "x,y" (their corner), to read a neighbour's heights at a chunk's edge. */
  private byKey = new Map<string, Chunk>();
  private centreDone = false;
  private min = 0;
  private max = 0;
  private height = 1;
  private items = true;
  private unit = LEVEL;
  private box = columnGeometry();
  private cone = new THREE.ConeGeometry(0.4, 1.4, 5);
  private groundMat = new THREE.MeshLambertMaterial();
  private flatMat = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 0, specular: 0x000000 });
  private smoothMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  private plantMat = new THREE.MeshLambertMaterial({ color: 0x2f6b34 });
  private frustum = new THREE.Frustum();
  private viewProj = new THREE.Matrix4();
  private m = new THREE.Matrix4();
  private color = new THREE.Color();

  constructor(private camera: THREE.PerspectiveCamera) {
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    for (let i = 0; i < n; i++) {
      const slot: Slot = { worker: new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }), job: null };
      slot.worker.onmessage = (ev) => this.answer(slot, ev.data);
      slot.worker.onerror = (e) => {
        slot.job = null;
        this.onError(`Erreur du générateur : ${e.message}`);
      };
      this.slots.push(slot);
    }
  }

  /** Top of the column of a tile level (3D height). */
  top(lvl: number): number {
    const l = Math.round(lvl), base = (l - Math.round(this.min)) * this.unit + 1 / this.grain;
    const mount = this.conf?.world.mountLvl ?? Infinity;
    return Math.max(0.2 / this.grain, base + Math.max(0, l - mount) * this.unit * (this.mountains - 1));
  }

  /** True once the heights are known (the overview came). */
  get ready(): boolean {
    return this.overviewDone;
  }

  /** A new world: every chunk is dropped and loaded again. */
  start(conf: MapConf, chunks: number, city: boolean): void {
    this.dropGhost();
    this.gen++;
    this.conf = conf;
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
    for (const s of this.slots) s.worker.postMessage({ type: "conf", gen: this.gen, conf } satisfies WorkerIn);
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
    this.dropGhost();
    const ghost = new THREE.Group();
    ghost.scale.setScalar(f);
    for (const c of this.chunks) {
      for (const m of [c.ground, c.plants]) if (m) ghost.add(m);
      c.ground = c.plants = null;
      c.data = null;
      c.gone = true;
    }
    this.group.add(ghost);
    this.ghost = ghost;
    this.grain = grain;
    this.gen++;
    for (const s of this.slots) s.worker.postMessage({ type: "conf", gen: this.gen, conf: this.conf! } satisfies WorkerIn);
    this.overviewWin = -1;
    this.chunks = [];
    this.setUnit();
    this.ox = Number.NaN;
    this.moveTo(x, y);
    this.onCentre();
  }

  private dropGhost(): void {
    if (!this.ghost) return;
    this.group.remove(this.ghost);
    for (const m of this.ghost.children as THREE.Mesh[]) {
      if (m instanceof THREE.InstancedMesh) m.dispose();
      else m.geometry.dispose();
    }
    this.ghost = null;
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

  /** The grid of chunks around (ox, oy), keeping those already there. */
  private place(ox: number, oy: number): void {
    this.ox = ox;
    this.oy = oy;
    this.win++;
    const old = new Map(this.chunks.map((c) => [`${c.x},${c.y}`, c]));
    const h = this.side / 2, n = this.chunkCount;
    const next: Chunk[] = [];
    for (let cy = 0; cy < n; cy++) {
      for (let cx = 0; cx < n; cx++) {
        const x = ox + cx * CHUNK - h, y = oy + cy * CHUNK - h;
        const kept = old.get(`${x},${y}`);
        if (kept) {
          old.delete(`${x},${y}`);
          next.push(kept);
          continue;
        }
        next.push({
          x,
          y,
          mx: x + CHUNK / 2,
          my: y + CHUNK / 2,
          box: new THREE.Box3(new THREE.Vector3(x - 0.5, 0, y - 0.5), new THREE.Vector3(x + CHUNK - 0.5, 4000, y + CHUNK - 0.5)),
          dist: 0,
          want: MODS[MODS.length - 1],
          have: 0,
          shown: 0,
          loading: 0,
          data: null,
          dirty: false,
          ground: null,
          plants: null,
        });
      }
    }
    for (const c of old.values()) {
      this.free(c);
      c.data = null;
      c.gone = true;
    }
    this.chunks = next;
    this.byKey = new Map(next.map((c) => [`${c.x},${c.y}`, c]));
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
      for (const m of [c.ground, c.plants]) if (m) m.castShadow = m.receiveShadow = on;
    }
  }
  private shadowsOn = false;

  /** Ambient occlusion baked in the colours: strength 0 (off) to 1, reach in tiles. */
  setOcclusion(strength: number, reach: number): void {
    if (strength === this.aoStrength && reach === this.aoReach) return;
    this.aoStrength = strength;
    this.aoReach = reach;
    for (const c of this.chunks) c.dirty = true;
  }
  private aoStrength = 0;
  private aoReach = 4;
  private static DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];

  /**
   * Light left at tile (tx, ty), 1 = all: the higher the ground around it (within
   * the reach, in 8 directions), the darker. Hollows, valley floors and the feet
   * of slopes get darker, ridges stay lit.
   */
  private light(tx: number, ty: number, own: Chunk, mod: number): number {
    if (!this.aoStrength) return 1;
    const h = this.heightAt(tx, ty, own), r = Math.max(this.aoReach, mod);
    let occ = 0;
    for (const [dx, dy] of ChunkWorld.DIRS) {
      for (const f of [0.5, 1]) {
        const rise = this.heightAt(tx + Math.round(dx * r * f), ty + Math.round(dy * r * f), own) - h;
        if (rise > 0) occ += Math.min(1, rise / (r * f * 0.6));
      }
    }
    return 1 - this.aoStrength * 0.75 * (occ / 16);
  }

  /** Column top at tile (tx, ty), from whichever chunk holds it (own edge if none). */
  private heightAt(tx: number, ty: number, own: Chunk): number {
    const s = this.sample(tx, ty, own) ??
      this.sample(Math.min(Math.max(tx, own.x), own.x + CHUNK - 1), Math.min(Math.max(ty, own.y), own.y + CHUNK - 1), own)!;
    return this.top(s[0].lvl[s[1]]);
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
    for (const c of this.chunks) {
      const dx = Math.max(Math.abs(p.x - c.mx) - CHUNK / 2, 0);
      const dz = Math.max(Math.abs(p.z - c.my) - CHUNK / 2, 0);
      c.dist = Math.hypot(dx, dz, p.y);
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
    this.dispatch();
    if (this.overviewDone) this.build();
    if (this.ghost && this.chunks.every((c) => c.shown)) this.dropGhost();
    this.cull();
  }

  /** Tiles per sample at `dist` tiles from the camera: 1 under `detail`, doubled each time the distance doubles. */
  private modAt(dist: number, detail: number): number {
    const want = dist <= detail ? 1 : 2 ** Math.ceil(Math.log2(dist / detail));
    return Math.min(MODS[MODS.length - 1], want);
  }

  /**
   * The finest `detail` whose columns stay under `budget`: near the ground the
   * exact area is small, seen from far (satellite) the whole world gets fine.
   * Changed only when it moves by more than 15 %, so chunks don't flicker.
   */
  private fitDetail(): void {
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

  private dispatch(): void {
    for (const slot of this.slots) {
      if (slot.job) continue;
      const job = this.nextJob();
      if (!job) return;
      slot.job = job;
      let req: MapRegionRequest;
      let city = false;
      if (job.kind === "overview") {
        const g = this.grain, step = this.side / OVERVIEW;
        req = { x: (this.ox - this.side / 2) * g, y: (this.oy - this.side / 2) * g, size: OVERVIEW, step: step * g };
      } else if (job.kind === "centre") {
        req = { x: -CENTRE / 2, y: -CENTRE / 2, size: CENTRE, step: 1 };
        city = this.withCity;
      } else {
        job.chunk.loading = job.mod;
        const g = this.grain;
        req = { x: job.chunk.x * g, y: job.chunk.y * g, size: CHUNK / job.mod, step: job.mod * g };
      }
      slot.worker.postMessage({ type: "cells", id: ++this.seq, gen: this.gen, req, city } satisfies WorkerIn);
    }
  }

  private nextJob(): Job | null {
    const asked = (k: Job["kind"]) => this.slots.some((s) => s.job?.kind === k);
    if (this.overviewWin !== this.win && !asked("overview")) return { kind: "overview", win: this.win };
    if (!this.centreDone && this.grain === 1 && !asked("centre")) return { kind: "centre" };
    let best: Chunk | null = null;
    for (const c of this.chunks) {
      if (c.loading || (c.have && c.have <= c.want)) continue;
      if (!best || c.dist < best.dist) best = c;
    }
    return best ? { kind: "chunk", chunk: best, mod: best.want } : null;
  }

  private answer(
    slot: Slot,
    msg: { gen: number; cells?: Cells; city?: CityStats | null; error?: string; stale?: boolean },
  ): void {
    const job = slot.job;
    slot.job = null;
    if (job?.kind === "chunk") job.chunk.loading = 0;
    if (msg.gen !== this.gen || !job || msg.stale) return;
    if (job.kind === "chunk" && job.chunk.gone) return;
    if (job.kind === "overview" && job.win !== this.win) return;
    if (msg.error || !msg.cells) {
      this.onError(msg.error ?? "Erreur de génération");
      return;
    }
    const cells = msg.cells;
    if (job.kind !== "centre" && this.grain !== 1) {
      // tiles to units
      cells.x /= this.grain;
      cells.y /= this.grain;
      cells.step /= this.grain;
    }
    // the centre area (tiles) lies on the chunks only at grain 1
    const centre = this.grain === 1 ? this.centre : null;
    if (job.kind === "overview") {
      this.overviewDone = true;
      this.overviewWin = job.win;
      // the height range only grows, so the chunks already drawn stay right
      let min = this.min, max = this.max;
      for (const v of cells.lvl) {
        if (v < min) min = v;
        if (v > max) max = v;
      }
      if (min !== this.min || max !== this.max) {
        this.min = min;
        this.max = max;
        this.setUnit();
        for (const c of this.chunks) c.dirty = true;
      }
      // every chunk gets a first look from the overview
      for (const c of this.chunks) {
        if (c.data) continue;
        c.data = resample(cells, c.x, c.y, CHUNK / cells.step, cells.step);
        c.have = cells.step;
        if (centre) overlay(c.data, centre);
        c.dirty = true;
      }
      this.onCentre();
    } else if (job.kind === "centre") {
      this.centreDone = true;
      this.centre = cells;
      this.city = msg.city ?? null;
      if (this.grain === 1) for (const c of this.chunks) if (c.data && overlay(c.data, cells)) c.dirty = true;
      this.onCentre();
    } else {
      const c = job.chunk;
      if (c.have && c.have <= job.mod) return;
      c.data = cells;
      c.have = job.mod;
      if (centre) overlay(cells, centre);
      c.dirty = true;
      // a surface and the occlusion read the neighbours' heights near the edges
      if (this.mode !== "cubes" || this.aoStrength) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const n = this.byKey.get(`${c.x + dx * CHUNK},${c.y + dy * CHUNK}`);
            if (n?.ground) n.dirty = true;
          }
        }
      }
    }
  }

  private setUnit(): void {
    // tall worlds are squeezed, so they stay a landscape and not a wall
    this.unit = this.height * Math.min(LEVEL, MAX_RELIEF / Math.max(1, this.max - this.min)) / this.grain;
  }

  // ---------- meshes ----------

  private build(): void {
    const todo = this.chunks.filter((c) => c.data && (c.dirty || c.shown !== Math.max(c.want, c.have)));
    todo.sort((a, b) => a.dist - b.dist);
    const t0 = performance.now();
    for (const c of todo) {
      this.draw(c);
      if (performance.now() - t0 > BUILD_BUDGET) break;
    }
  }

  /** Data and index of the sample nearest tile (tx, ty), in whichever chunk holds it; null if none loaded. */
  private sample(tx: number, ty: number, own: Chunk): [Cells, number] | null {
    let c: Chunk | undefined = own;
    if (tx < own.x || ty < own.y || tx >= own.x + CHUNK || ty >= own.y + CHUNK) {
      const cx = own.x + Math.floor((tx - own.x) / CHUNK) * CHUNK, cy = own.y + Math.floor((ty - own.y) / CHUNK) * CHUNK;
      c = this.byKey.get(`${cx},${cy}`);
    }
    const d = c?.data;
    if (!d) return null;
    const col = Math.min(d.size - 1, Math.max(0, Math.floor((tx - d.x) / d.step)));
    const r = Math.min(d.size - 1, Math.max(0, Math.floor((ty - d.y) / d.step)));
    return [d, r * d.size + col];
  }

  /** Height of the surface at tile (tx, ty): the column top, softened over its neighbours in "natural". */
  private surfaceY(tx: number, ty: number, own: Chunk, mod: number): number {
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

  /**
   * One surface per chunk, its vertices on the tiles every `mod` tiles, its last
   * row and column on the neighbours' first ones, so chunks of the same detail
   * join. A skirt hangs from its four edges, under the joins between details.
   */
  private drawSurface(c: Chunk, mod: number, k: number): void {
    const n = k + 1, color = this.color;
    const pos: number[] = [], col: number[] = [], idx: number[] = [];
    const put = (tx: number, ty: number, y: number) => {
      pos.push(tx, y, ty);
      const s = this.sample(tx, ty, c) ?? this.sample(Math.min(tx, c.x + CHUNK - 1), Math.min(ty, c.y + CHUNK - 1), c)!;
      const [d, i] = s;
      if (d.peakType[i] === 1) color.setHex(RIVER);
      else color.setRGB(d.rgb[i * 3] / 255, d.rgb[i * 3 + 1] / 255, d.rgb[i * 3 + 2] / 255);
      color.multiplyScalar(this.light(tx, ty, c, mod));
      col.push(color.r, color.g, color.b);
    };
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const tx = c.x + i * mod, ty = c.y + j * mod;
        put(tx, ty, this.surfaceY(tx, ty, c, mod));
      }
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
        }
      }
      for (let t = 0; t < k; t++) idx.push(top + t, foot + t, top + t + 1, top + t + 1, foot + t, foot + t + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    c.ground = new THREE.Mesh(g, this.mode === "flat" ? this.flatMat : this.smoothMat);
  }

  /** One column per sample, every `mod` tiles (mod ≥ the data's), or one surface (see `mode`). */
  private draw(c: Chunk): void {
    this.free(c);
    const d = c.data!;
    const mod = Math.max(c.want, c.have), f = mod / d.step, k = CHUNK / mod;
    const { m, color } = this;
    const at = (r: number, col: number) => r * f * d.size + col * f;
    const surface = this.mode !== "cubes";
    let items = 0;
    for (let r = 0; r < k; r++) for (let col = 0; col < k; col++) if (d.item[at(r, col)] >= 0) items++;
    if (surface) this.drawSurface(c, mod, k);
    else {
      const cubes = new THREE.InstancedMesh(this.box, this.groundMat, k * k);
      for (let r = 0; r < k; r++) {
        for (let col = 0; col < k; col++) {
          const i = at(r, col), h = this.top(d.lvl[i]);
          m.makeScale(mod, h, mod).setPosition(c.x + col * mod + (mod - 1) / 2, h / 2, c.y + r * mod + (mod - 1) / 2);
          cubes.setMatrixAt(r * k + col, m);
          // the engine paints rivers black; in 3D they are water
          if (d.peakType[i] === 1) color.setHex(RIVER);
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
    this.group.add(ground);

    if (this.items && items && mod <= 2) {
      const plants = new THREE.InstancedMesh(this.cone, this.plantMat, items);
      let n = 0;
      for (let r = 0; r < k; r++) {
        for (let col = 0; col < k; col++) {
          const i = at(r, col);
          if (d.item[i] < 0) continue;
          const tx = c.x + col * mod, ty = c.y + r * mod;
          // on a surface the tree stands on it, a little sunk on slopes
          const y = surface ? this.surfaceY(tx, ty, c, mod) + 0.5 : this.top(d.lvl[i]) + 0.7;
          m.makeTranslation(tx + (surface ? 0 : (mod - 1) / 2), y, ty + (surface ? 0 : (mod - 1) / 2));
          plants.setMatrixAt(n++, m);
        }
      }
      plants.count = n;
      plants.frustumCulled = false;
      plants.castShadow = plants.receiveShadow = this.shadowsOn;
      c.plants = plants;
      this.group.add(c.plants);
    }
    c.shown = mod;
    c.dirty = false;
  }

  private free(c: Chunk): void {
    for (const mesh of [c.ground, c.plants]) {
      if (!mesh) continue;
      this.group.remove(mesh);
      // the columns and cones share their geometry; a surface owns its own
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
      else mesh.geometry.dispose();
    }
    c.ground = c.plants = null;
    c.shown = 0;
  }

  private cull(): void {
    this.camera.updateMatrixWorld();
    this.viewProj.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.viewProj);
    for (const c of this.chunks) {
      if (!c.ground) continue;
      const seen = this.frustum.intersectsBox(c.box);
      c.ground.visible = seen;
      if (c.plants) c.plants.visible = seen;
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

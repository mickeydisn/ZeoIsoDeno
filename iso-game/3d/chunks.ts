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
import { type CompiledMap, compileMap, oreAmountAt } from "@iso-engine/generator/map/generate.ts";
import { Flora, type FloraLabel, oreGround, SEEDS } from "./flora.ts";
import { addGrain, type GroundUniforms } from "./groundFx.ts";
import { animateMist, disposeMist, mistGroup } from "./mist.ts";
import { isRoadColor, PALETTE } from "./look/palette.ts";
import type { WorkerIn } from "./worker.ts";
import type { BuildingMesh, VoxelData } from "./buildings.ts";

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
/** Farther than this from the camera, trees cast no shadow (units). */
const SHADOW_FAR = 110;
/** Time given each frame to building meshes (ms). */
const BUILD_BUDGET = 6;
/** Colour of the river tiles (peak type 1) in the column mode: the palette's water. */
const RIVER = PALETTE.water.shallow;
/** Half the picture's height at one unit, for the usual lens (45 degrees). */
const LENS = Math.tan(Math.PI / 8);
/** Weights of the average that rounds the paths. */
const BANK_BLUR = [1, 2, 3, 4, 3, 2, 1].map((x) => x / 16);
const PATH_BLUR = [1, 2, 3, 2, 1].map((x) => x / 9);
/** Colour of the road tiles in the column mode (the surface modes paint the cobbles in the shader). */
const ROAD = PALETTE.road.stone;
/** Colour a road or water vertex takes when no land is around it (the shader paints over it anyway). */
const LAND_FALLBACK = [100, 150, 62];
/** Triangles of full models allowed per sample of the "Detail" budget (300 000 -> 1.5 M triangles). */
const FULL_TRIS = 7;
/** The same for the lighter trees of the middling distance, and how far they go (units). */
const MID_TRIS = 5, MID_FAR = 110;

/** How a chunk's items are drawn: none, proxies (8 triangles), the full models, lighter trees between them. */
const enum Tier {
  None = 0,
  Proxy = 1,
  Full = 2,
  Mid = 3,
}

/** Mist puffs over a chunk whose ground is mostly above the mountain level, their width (units). */
const MIST_PUFFS = 3;
const MIST_SIZE = 40;
/** Share of a chunk's samples over the mountain level for it to get mist. */
const MIST_SHARE = 0.25;

/** A number from a tile, the same each time: picks the shape of a label. */
const tileHash = (x: number, y: number) => (Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663)) >>> 0;
/** A tile with an item shows 3 to 6 of them, at random places in the tile (the same each time). */
const COPIES_MIN = 3, COPIES_MAX = 6;
/** Average copies, for the triangle budget. */
const COPIES_AVG = (COPIES_MIN + COPIES_MAX) / 2;
/** A second hash from a first one, to draw several numbers per tile. */
const rehash = (h: number) => {
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
};
const unit = (h: number) => h / 0x100000000;
/** One number per tile (the game's plants taken are kept by it). */
export const tileId = (x: number, y: number) => (x + 0x100000) * 0x200000 + (y + 0x100000);

/** A plant of the map as the game sees it: its tile, its sheet and label. */
export interface PlantRef {
  x: number;
  y: number;
  sheet: string;
  label: string;
  /** Height of the model in the world (tiles), to find it under the mouse. */
  height: number;
  /** Stands on the vertex of its tile (one per tile); the others are spread inside the cell. */
  tree: boolean;
}

/** One copy of a plant on screen: the instance of a chunk's mesh, and where it stands. */
export interface PlantInstance {
  mesh: THREE.InstancedMesh;
  i: number;
  x: number;
  z: number;
}

/** How the ground is drawn: columns, a faceted surface (low poly), or a smooth one with softened heights. */
export type GroundMode = "cubes" | "flat" | "natural";

export interface CityStats {
  roads: number;
  buildings: number;
  /** How many are real buildings (a Voxel Building look each); the others are blocks. */
  real: number;
  /** The real buildings' meshes. */
  meshes: BuildingMesh[];
  ms: number;
}

/** For what never moves: its matrix is made once, not at every frame. */
export function still(o: THREE.Object3D): void {
  o.updateMatrix();
  o.matrixAutoUpdate = false;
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
  /** The items: one instanced mesh per shape. */
  plants: THREE.Group | null;
  /** Tier drawn, tier wanted for the triangle budget, triangles drawn. */
  tier: Tier;
  full: boolean;
  plantTris: number;
  /** The items' tier changed: only they are drawn again. */
  plantsDirty: boolean;
  /** Drawn with the lighter trees, their triangles, the data these were counted on. */
  mid: boolean;
  midEst: number;
  midOf: Chunk["data"];
  /** Triangles of the full models of `estOf` (its data at step 1). */
  est: number;
  estOf: Cells | null;
  /** Mist over a mountain chunk (see mist.ts). */
  mist: THREE.Group | null;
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
  // the ground shader reads a mask (road, water, light, depth): none here
  g.setAttribute("aMask", new THREE.Float32BufferAttribute(new Float32Array(24 * 4), 4));
  return g;
}

export class ChunkWorld {
  readonly group = new THREE.Group();
  /** Most columns drawn at once ("Detail"): the detail by distance is fitted to it each frame. */
  budget = 300_000;
  /** Distance (tiles) under which chunks are exact; each doubling halves the detail. Fitted to `budget`. */
  detail = 160;
  /** Called when the centre area or the heights change (city, characters). */
  onCentre: () => void = () => {};
  onError: (msg: string) => void = () => {};

  /** The Voxel Building files the city builds with (set before `start`; null: blocks only). */
  voxel: VoxelData | null = null;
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
  /** Tiles whose plants the game took: not drawn (see `hideTiles`). */
  readonly taken = new Set<number>();
  /** The ore of the tiles asked for so far, and the map it was read from. */
  private ores = new Map<number, number>();
  private oreOf: MapConf | null = null;
  private oreMap: CompiledMap | null = null;
  /** Counts the plants drawn again (the game's effects look again at what is on screen). */
  plantsEpoch = 0;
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
  /** Display factor of the levels above the mountain level ("Mountain size"). */
  private mountains = 1;
  private mode: GroundMode = "natural";
  /** Chunks by "x,y" (their corner), to read a neighbour's heights at a chunk's edge. */
  private byKey = new Map<string, Chunk>();
  private centreDone = false;
  private min = 0;
  private max = 0;
  private height = 1;
  private items = true;
  private unit = LEVEL;
  private box = columnGeometry();
  /** The items' models (Voxel Environment); until `setFlora`, cones only. */
  private flora = new Flora(null);
  private groundMat = new THREE.MeshPhongMaterial({ shininess: 30, specular: 0x000000 });
  private flatMat = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 60, specular: 0xffffff });
  private smoothMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0xffffff });
  /** The ground's grain (groundFx.ts): strength 0 = off. */
  private groundFx: GroundUniforms = { uGrain: { value: 0.22 }, uGrainScale: { value: 0.9 }, uTiles: { value: 1 }, uTime: { value: 0 } };
  private mistOn = true;
  private frustum = new THREE.Frustum();
  private viewProj = new THREE.Matrix4();
  private m = new THREE.Matrix4();
  private v = new THREE.Vector3();
  private color = new THREE.Color();
  private soil = new THREE.Color();

  constructor(private camera: THREE.PerspectiveCamera) {
    for (const mat of [this.groundMat, this.flatMat, this.smoothMat]) addGrain(mat, this.groundFx);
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

  private dropGhost(): void {
    if (!this.ghost) return;
    this.group.remove(this.ghost);
    for (const m of this.ghost.children) this.dispose(m);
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
          mist: null,
          tier: Tier.None,
          full: false,
          plantTris: 0,
          plantsDirty: false,
          mid: false,
          midEst: 0,
          midOf: null,
          est: 0,
          estOf: null,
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
      c.ground?.traverse((o) => (o.castShadow = o.receiveShadow = on));
      c.plants?.traverse((o) => (o.receiveShadow = on));
      this.castPlants(c, on && c.dist < SHADOW_FAR);
    }
  }
  private shadowsOn = false;

  /** The chunk's trees cast shadows, or not (the small plants never do: nobody sees them, and they are many). */
  private castPlants(c: Chunk, on: boolean): void {
    if (!c.plants || c.plants.userData.casts === on) return;
    c.plants.userData.casts = on;
    for (const m of c.plants.children) m.castShadow = on && m.userData.tree === true;
  }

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

  /** The models of the items (Voxel Environment): every chunk's items are drawn again. */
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
    // what moves: the wind in the vegetation, the mist
    const t = performance.now() / 1000;
    this.flora.tick(t);
    this.groundFx.uTime.value = t % 3600;
    for (const c of this.chunks) if (c.mist?.visible) animateMist(c.mist, t);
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

  /**
   * Full models on the exact chunks nearest the camera, while their triangles
   * stay under the budget ("Detail" × FULL_TRIS); proxies on the other chunks
   * of mod ≤ 2; nothing farther.
   */
  private fitPlants(): void {
    let left = this.items ? this.budget * FULL_TRIS : -1;
    const near = this.chunks.filter((c) => c.data?.step === 1 && Math.max(c.want, c.have) === 1).sort((a, b) => a.dist - b.dist);
    for (const c of this.chunks) c.full = false;
    for (const c of near) {
      const t = this.fullTris(c);
      if (t > left) break;
      c.full = true;
      left -= t;
    }
    // then trees with fewer leaves, as far as their own share goes
    left = this.items ? this.budget * MID_TRIS : -1;
    for (const c of this.chunks) c.mid = false;
    for (const c of near) {
      if (c.full) continue;
      const t = this.midTris(c);
      if (t > left || c.dist > MID_FAR) break;
      c.mid = true;
      left -= t;
    }
    for (const c of this.chunks) if (c.shown && !c.dirty && this.tierOf(c) !== c.tier) c.plantsDirty = true;
  }

  /** Triangles of a chunk's items in full models (its data at step 1). */
  private fullTris(c: Chunk): number {
    if (c.estOf === c.data) return c.est;
    const { itemLabel, labels } = this.flora;
    let t = 0;
    for (const it of c.data!.item) {
      if (it < 0) continue;
      const label = labels[itemLabel[it] ?? 0];
      if (label) t += label.tris * (label.tree || label.flat ? 1 : COPIES_AVG);
    }
    c.est = t;
    c.estOf = c.data;
    return t;
  }

  /** Triangles of a chunk's items at the middling distance. */
  private midTris(c: Chunk): number {
    if (c.midOf === c.data) return c.midEst;
    const { itemLabel, labels } = this.flora;
    let t = 0;
    for (const it of c.data!.item) {
      const label = it < 0 ? undefined : labels[itemLabel[it] ?? 0];
      if (label) t += ((label.mid ?? label.proxy)?.tris ?? 0) * (label.tree || label.flat ? 1 : COPIES_AVG);
    }
    c.midEst = t;
    c.midOf = c.data;
    return t;
  }

  private tierOf(c: Chunk): Tier {
    if (!this.items || !c.shown || c.shown > 2) return Tier.None;
    return c.shown > 1 ? Tier.Proxy : c.full ? Tier.Full : c.mid ? Tier.Mid : Tier.Proxy;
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
      this.onError(msg.error ?? "Generation error");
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
    const todo = this.chunks.filter((c) => c.data && (c.dirty || c.plantsDirty || c.shown !== Math.max(c.want, c.have)));
    todo.sort((a, b) => a.dist - b.dist);
    const t0 = performance.now();
    for (const c of todo) {
      if (c.dirty || c.shown !== Math.max(c.want, c.have)) this.draw(c);
      else this.drawPlants(c);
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

  /** Is sample `i` of `d` water (sea or river)? The same test as `groundAt`. */
  private isWater(d: Cells, i: number): boolean {
    return d.peakType[i] === 1 || Math.floor(d.fLvl[i]) < (this.conf?.world.waterLvl ?? 0);
  }

  /** Colour (0-255) of the land around tile (tx, ty): mean of the samples that are neither road nor water, 1 to 3 steps away. */
  private landAround(tx: number, ty: number, own: Chunk, mod: number): number[] {
    for (let ring = 1; ring <= 3; ring++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (const [dx, dy] of ChunkWorld.DIRS8) {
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
  private static DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

  /**
   * One surface per chunk, its vertices on the tiles every `mod` tiles, its last
   * row and column on the neighbours' first ones, so chunks of the same detail
   * join. A skirt hangs from its four edges, under the joins between details.
   *
   * Besides the colour, each vertex carries a mask `aMask` = (road, water, light,
   * depth) for the ground shader (groundFx.ts): it paints crisp roads and water
   * where the mask passes 0.5. A road or water vertex takes the colour of the land
   * around it, so no grey or blue fringe bleeds into the grass. The normals are
   * computed from the heights around, neighbour chunks included, so the light does
   * not change at a chunk's edge (the bands seen on the ground).
   */
  private drawSurface(c: Chunk, mod: number, k: number): void {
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
      mask.push(water ? 0 : path(i, j), wetHere, light, depth);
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

  /** One column per sample, every `mod` tiles (mod ≥ the data's), or one surface (see `mode`). */
  private draw(c: Chunk): void {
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
    this.drawPlants(c);
    this.freeMist(c);
    this.drawMist(c);
  }

  /** A few mist puffs over a chunk whose ground is mostly over the mountain level. */
  private drawMist(c: Chunk): void {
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

  private freeMist(c: Chunk): void {
    if (!c.mist) return;
    this.group.remove(c.mist);
    disposeMist(c.mist);
    c.mist = null;
  }

  /**
   * The chunk's items at its tier: one instanced mesh per shape (a label's
   * seed, or its proxy), turned by the item's direction, its colour filter in
   * the instance colour. On a surface an item stands on it, a little sunk on slopes.
   */
  private drawPlants(c: Chunk): void {
    this.freePlants(c);
    c.plantsDirty = false;
    const tier = c.tier = this.tierOf(c);
    if (tier === Tier.None) return;
    const d = c.data!, mod = c.shown, f = mod / d.step, k = CHUNK / mod;
    const { itemLabel, itemTurns, itemFilter, labels, material } = this.flora;
    const far = (l: FloraLabel) => (tier === Tier.Mid ? l.mid ?? l.proxy : l.proxy);
    const full = tier === Tier.Full, surface = this.mode !== "cubes";
    const hasTaken = this.taken.size > 0;
    this.plantsEpoch++;
    // every copy: its shape (label * SEEDS + seed), the sample it stands on, its hash (place, turn, size)
    const shapes: number[] = [], samples: number[] = [], hashes: number[] = [], trees: boolean[] = [];
    const counts = new Map<number, number>();
    for (let r = 0; r < k; r++) {
      for (let col = 0; col < k; col++) {
        const it = d.item[r * f * d.size + col * f];
        if (it < 0) continue;
        if (hasTaken && mod === 1 && this.taken.has(tileId(c.x + col, c.y + r))) continue;
        const li = itemLabel[it] ?? 0, label = labels[li];
        if (!label) continue; // switched off in the Voxel Environment
        if (!full && !far(label)) continue;
        let h = tileHash(c.x + col * mod, c.y + r * mod);
        const n = label.tree || label.flat ? 1 : COPIES_MIN + (h % (COPIES_MAX - COPIES_MIN + 1));
        for (let j = 0; j < n; j++) {
          h = rehash(h + j);
          const key = li * SEEDS + (full ? h % label.shapes.length : 0);
          shapes.push(key);
          trees.push(label.tree);
          samples.push(r * k + col);
          hashes.push(h);
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
      }
    }
    if (!counts.size) return;
    const group = new THREE.Group();
    const meshes = new Map<number, THREE.InstancedMesh>();
    let tris = 0;
    for (const [key, n] of counts) {
      const label = labels[Math.floor(key / SEEDS)];
      const geo = full ? label.shapes[key % SEEDS] : far(label)!;
      const mesh = new THREE.InstancedMesh(geo.geo, label.flat ? this.flora.oreMaterial : material, n);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.receiveShadow = this.shadowsOn;
      mesh.userData.tree = label.tree;
      mesh.customDepthMaterial = this.flora.depth;
      still(mesh);
      meshes.set(key, mesh);
      group.add(mesh);
      tris += geo.tris * n;
    }
    const m = this.m, colors = new Float32Array(3);
    // corner heights of each sample's cell on a surface (bilinear inside it), computed once per sample
    const corners = new Map<number, number[]>();
    for (let q = 0; q < shapes.length; q++) {
      const key = shapes[q], s = samples[q], h = hashes[q];
      const r = Math.floor(s / k), col = s % k;
      const i = r * f * d.size + col * f, it = d.item[i], mesh = meshes.get(key)!;
      const tx = c.x + col * mod, ty = c.y + r * mod;
      // a tree stands where it always did: on the sample's vertex, or in the column's middle
      const tree = trees[q];
      const flat = labels[Math.floor(key / SEEDS)].flat;
      const u = flat ? 0.5 : tree ? (surface ? 0 : 0.5) : unit(rehash(h ^ 0x9e37)), v = flat ? 0.5 : tree ? (surface ? 0 : 0.5) : unit(rehash(h ^ 0x7f4a));
      let x: number, z: number, y: number;
      if (surface) {
        // the cell from this sample's vertex to the next ones
        let hs = corners.get(s);
        if (!hs) {
          corners.set(s, hs = [
            this.surfaceY(tx, ty, c, mod), this.surfaceY(tx + mod, ty, c, mod),
            this.surfaceY(tx, ty + mod, c, mod), this.surfaceY(tx + mod, ty + mod, c, mod),
          ]);
        }
        x = tx + u * mod;
        z = ty + v * mod;
        y = (hs[0] * (1 - u) + hs[1] * u) * (1 - v) + (hs[2] * (1 - u) + hs[3] * u) * v - 0.03;
      } else {
        // on the column's top, a little in from its edges
        x = tx - 0.5 + (tree ? 0.5 : 0.08 + u * 0.84) * mod;
        z = ty - 0.5 + (tree ? 0.5 : 0.08 + v * 0.84) * mod;
        y = this.top(d.lvl[i]);
      }
      const sc = labels[Math.floor(key / SEEDS)].scale * (flat ? mod : tree ? 1 : 0.75 + 0.5 * unit(rehash(h ^ 0x51ed)));
      const angle = (itemTurns[it] ?? 0) * Math.PI / 2 + (tree || flat ? 0 : unit(rehash(h ^ 0x2c1b)) * Math.PI * 2);
      m.makeRotationY(angle + (flat ? (h % 4) * Math.PI / 2 : 0)).scale(this.v.set(sc, sc, sc)).setPosition(x, y, z);
      if (flat && surface) {
        // lying on the slope: the height changes with x and z as the ground does
        const hs = corners.get(s)!, e = m.elements;
        const gx = (hs[1] + hs[3] - hs[0] - hs[2]) / (2 * mod), gz = (hs[2] + hs[3] - hs[0] - hs[1]) / (2 * mod);
        for (let a = 0; a < 3; a++) e[a * 4 + 1] += gx * e[a * 4] + gz * e[a * 4 + 2];
      }
      mesh.setMatrixAt(mesh.count, m);
      colors.set(itemFilter.subarray(it * 3, it * 3 + 3));
      (mesh.instanceColor!.array as Float32Array).set(colors, mesh.count * 3);
      mesh.count++;
    }
    group.matrixAutoUpdate = false;
    group.visible = c.ground?.visible ?? true;
    c.plants = group;
    this.castPlants(c, this.shadowsOn && c.dist < SHADOW_FAR);
    c.plantTris = tris;
    still(group);
    this.group.add(group);
  }

  private freePlants(c: Chunk): void {
    if (!c.plants) return;
    this.group.remove(c.plants);
    this.dispose(c.plants);
    c.plants = null;
    c.plantTris = 0;
  }

  /** Frees a mesh or a group of meshes: the instances' buffers, a surface's own geometry (shared shapes stay). */
  private dispose(o: THREE.Object3D): void {
    o.traverse((m) => {
      if (m instanceof THREE.InstancedMesh) m.dispose();
      else if (m instanceof THREE.Mesh) m.geometry.dispose();
    });
  }

  private free(c: Chunk): void {
    if (c.ground) {
      this.group.remove(c.ground);
      // the columns share their geometry; a surface owns its own
      this.dispose(c.ground);
    }
    this.freePlants(c);
    this.freeMist(c);
    c.ground = null;
    c.shown = 0;
    c.tier = Tier.None;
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
      this.castPlants(c, this.shadowsOn && c.dist < SHADOW_FAR);
      if (c.mist) c.mist.visible = seen;
    }
  }

  /**
   * The ground under point (x, z), in units: its height as drawn (the column's
   * top in "cubes", else the surface between the 4 nearest tiles) and whether
   * it can be walked on (no sea, no river, no building). Null while its chunk
   * is not loaded.
   */
  groundAt(x: number, z: number): { y: number; dry: boolean } | null {
    const tx = Math.round(x), ty = Math.round(z);
    const own = this.byKey.get(`${Math.floor(tx / CHUNK) * CHUNK},${Math.floor(ty / CHUNK) * CHUNK}`);
    const s = own && this.sample(tx, ty, own);
    if (!own || !s || !this.conf) return null;
    const [d, i] = s;
    let dry = Math.floor(d.fLvl[i]) >= this.conf.world.waterLvl && d.peakType[i] !== 1;
    const r = this.centre;
    if (dry && r?.building && this.grain === 1) {
      const cx = tx - r.x, cy = ty - r.y;
      if (cx >= 0 && cy >= 0 && cx < r.size && cy < r.size && r.building[cy * r.size + cx]) dry = false;
    }
    if (this.mode === "cubes") return { y: this.top(d.lvl[i]), dry };
    const x0 = Math.floor(x), z0 = Math.floor(z), fx = x - x0, fz = z - z0;
    const h = (a: number, b: number) => this.surfaceY(a, b, own, 1);
    const top = h(x0, z0) * (1 - fx) + h(x0 + 1, z0) * fx;
    const bottom = h(x0, z0 + 1) * (1 - fx) + h(x0 + 1, z0 + 1) * fx;
    return { y: top * (1 - fz) + bottom * fz, dry };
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

  // ---------- plants, for the game ----------

  /** Added to a tile (tx, ty) to get the middle of its plants' cell: they stand between vertex tx and tx + 1 on a surface. */
  get tileShift(): number {
    return this.mode === "cubes" ? 0 : 0.5;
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
        if (!p?.tree || /bush|fern|reed/.test(p.label)) continue;
        out.push({ x: tx, z: ty, r: /small/i.test(p.label) ? 0.1 : 0.16 });
      }
    }
    return out;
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

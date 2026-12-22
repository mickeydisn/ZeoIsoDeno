/// <reference lib="dom" />
/**
 * What every layer of the chunk world shares: its state, and the reading of the
 * loaded samples (heights, occlusion).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import { type Cells } from "./cells.ts";
import { type CompiledMap } from "@iso-engine/generator/map/generate.ts";
import { Flora } from "./flora.ts";
import { type GroundUniforms } from "./groundFx.ts";
import type { VoxelData } from "./buildings.ts";
import { CHUNK, LEVEL, unit, type GroundMode, type CityStats, type Chunk, type Slot, columnGeometry } from "./chunkTypes.ts";

export abstract class ChunkState {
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
  protected ores = new Map<number, number>();
  protected oreOf: MapConf | null = null;
  protected oreMap: CompiledMap | null = null;
  /** Counts the plants drawn again (the game's effects look again at what is on screen). */
  plantsEpoch = 0;
  /** The last grain's meshes, shrunk to the new one, shown until the new grain is drawn. */
  protected ghost: THREE.Group | null = null;
  /** Unit at the middle of the world (a chunk corner): the world follows the view. */
  ox = 0;
  oy = 0;

  protected chunks: Chunk[] = [];
  protected slots: Slot[] = [];
  protected gen = 0;
  protected seq = 0;
  protected conf: MapConf | null = null;
  protected withCity = false;
  protected overviewDone = false;
  /** Window number (moves of the world) and the one the last overview was for. */
  protected win = 0;
  protected overviewWin = -1;
  protected chunkCount = 0;
  /** Display factor of the levels above the mountain level ("Mountain size"). */
  protected mountains = 1;
  protected mode: GroundMode = "natural";
  /** Chunks by "x,y" (their corner), to read a neighbour's heights at a chunk's edge. */
  protected byKey = new Map<string, Chunk>();
  protected centreDone = false;
  protected min = 0;
  protected max = 0;
  protected height = 1;
  protected items = true;
  protected unit = LEVEL;
  protected box = columnGeometry();
  /** The items' models (Voxel Environment); until `setFlora`, cones only. */
  protected flora = new Flora(null);
  protected groundMat = new THREE.MeshPhongMaterial({ shininess: 30, specular: 0x000000 });
  protected flatMat = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 60, specular: 0xffffff });
  protected smoothMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0xffffff });
  /** The ground's grain (groundFx.ts): strength 0 = off. */
  protected groundFx: GroundUniforms = { uGrain: { value: 0.22 }, uGrainScale: { value: 0.9 }, uTiles: { value: 1 }, uTime: { value: 0 } };
  protected mistOn = true;
  protected frustum = new THREE.Frustum();
  protected viewProj = new THREE.Matrix4();
  protected m = new THREE.Matrix4();
  protected v = new THREE.Vector3();
  protected color = new THREE.Color();
  protected soil = new THREE.Color();

  protected static DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  protected shadowsOn = false;
  protected aoStrength = 0;
  protected aoReach = 4;
  protected static DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];

  /** Counts the grounds drawn again (what lies on the ground follows it). */
  groundEpoch = 0;

  constructor(protected camera: THREE.PerspectiveCamera) {}

  /** Top of the column of a tile level (3D height). */
  top(lvl: number): number {
    const l = Math.round(lvl), base = (l - Math.round(this.min)) * this.unit + 1 / this.grain;
    const mount = this.conf?.world.mountLvl ?? Infinity;
    return Math.max(0.2 / this.grain, base + Math.max(0, l - mount) * this.unit * (this.mountains - 1));
  }

  /** Data and index of the sample nearest tile (tx, ty), in whichever chunk holds it; null if none loaded. */
  protected sample(tx: number, ty: number, own: Chunk): [Cells, number] | null {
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

  /**
   * Light left at tile (tx, ty), 1 = all: the higher the ground around it (within
   * the reach, in 8 directions), the darker. Hollows, valley floors and the feet
   * of slopes get darker, ridges stay lit.
   */
  protected light(tx: number, ty: number, own: Chunk, mod: number): number {
    if (!this.aoStrength) return 1;
    const h = this.heightAt(tx, ty, own), r = Math.max(this.aoReach, mod);
    let occ = 0;
    for (const [dx, dy] of ChunkState.DIRS) {
      for (const f of [0.5, 1]) {
        const rise = this.heightAt(tx + Math.round(dx * r * f), ty + Math.round(dy * r * f), own) - h;
        if (rise > 0) occ += Math.min(1, rise / (r * f * 0.6));
      }
    }
    return 1 - this.aoStrength * 0.75 * (occ / 16);
  }

  /** Column top at tile (tx, ty), from whichever chunk holds it (own edge if none). */
  protected heightAt(tx: number, ty: number, own: Chunk): number {
    const s = this.sample(tx, ty, own) ??
      this.sample(Math.min(Math.max(tx, own.x), own.x + CHUNK - 1), Math.min(Math.max(ty, own.y), own.y + CHUNK - 1), own)!;
    return this.top(s[0].lvl[s[1]]);
  }
}

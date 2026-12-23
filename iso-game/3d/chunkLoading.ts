/// <reference lib="dom" />
/**
 * Which chunks exist, at what detail, and the requests to the pool of workers.
 */
import { unitOf } from "@iso-engine/generator/map/ground.ts";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { MapRegionRequest } from "@iso-engine/generator/map/types.ts";
import { type Cells, overlay, resample } from "./cells.ts";
import type { WorkerIn } from "./worker.ts";
import { CHUNK, MODS, CENTRE, OVERVIEW, Tier, type CityStats, type Chunk, type Job, type Slot } from "./chunkTypes.ts";
import { ChunkPlants } from "./chunkPlants.ts";

export abstract class ChunkLoading extends ChunkPlants {
  /** The grid of chunks around (ox, oy), keeping those already there. */
  protected place(ox: number, oy: number): void {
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

  protected dispatch(): void {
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

  protected nextJob(): Job | null {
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

  protected answer(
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

  protected setUnit(): void {
    // tall worlds are squeezed, so they stay a landscape and not a wall
    this.unit = unitOf(this.min, this.max, this.height, this.grain);
  }

  protected dropGhost(): void {
    if (!this.ghost) return;
    this.group.remove(this.ghost);
    for (const m of this.ghost.children) this.dispose(m);
    this.ghost = null;
  }

  /** Tiles per sample at `dist` tiles from the camera: 1 under `detail`, doubled each time the distance doubles. */
  protected modAt(dist: number, detail: number): number {
    const want = dist <= detail ? 1 : 2 ** Math.ceil(Math.log2(dist / detail));
    return Math.min(MODS[MODS.length - 1], want);
  }

  /** Drops a chunk's meshes (written in `ChunkWorld`, which knows them all). */
  protected abstract free(c: Chunk): void;
}

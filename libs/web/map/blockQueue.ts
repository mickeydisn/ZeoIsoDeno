/// <reference lib="dom" />
/**
 * BlockMap, first layer: its blocks, which ones are wanted (nearest first), their
 * generation by the workers and what a world tile holds.
 */
import type { MapConf, MapRegion } from "@iso-engine/generator/map/types.ts";
import { BLOCK, type MapFilters, pixelStep } from "@iso-engine/generator/map/viewer/view.ts";
import { type GenJob, GenPool } from "./mapGenPool.ts";
import { WorldView } from "../worldView.ts";
import type { Tile, MapBlock, MapSample, MapLoadInfo, BlockMapHooks } from "./blockTypes.ts";

export const blockKey = (step: number, bx: number, by: number) =>
  `${step}:${bx}:${by}`;

export abstract class BlockQueue<X = null> {
  view!: WorldView;
  /** The pinned tile (snapped to the samples of the pixel size it was picked at). */
  pinned: Tile | null = null;
  /** World tile under the pointer. */
  hover: Tile | null = null;
  /** Last generation error of the current config, "" when none. */
  error = "";

  protected pixelSize = 1;
  protected blocks = new Map<string, MapBlock<X>>();
  /** Blocks being generated, and those that failed, with the config version asked. */
  protected inflight = new Map<string, number>();
  protected failed = new Map<string, number>();
  protected conf: MapConf | null = null;
  protected confId = 0;
  /** Blocks of a config older than this are not kept (setConf with fresh). */
  protected minConfId = 0;
  protected pool!: GenPool;

  constructor(
    public filters: MapFilters,
    protected readonly hooks: BlockMapHooks<X>,
  ) {}

  /** Tiles per sample of the pixel size. */
  get step(): number {
    return pixelStep(this.pixelSize);
  }

  // ---------- tiles ----------

  /** The loaded sample of a world tile (current pixel size), or null. */
  sampleAt(w: Tile | null): MapSample<X> | null {
    if (!w) return null;
    const step = this.step, span = BLOCK * step;
    const bx = Math.floor(w.x / span), by = Math.floor(w.y / span);
    const block = this.blocks.get(blockKey(step, bx, by));
    if (!block) return null;
    const col = Math.floor((w.x - bx * span) / step),
      row = Math.floor((w.y - by * span) / step);
    return {
      block,
      col,
      row,
      i: row * BLOCK + col,
      x: bx * span + col * step,
      y: by * span + row * step,
    };
  }

  /** The block is still loaded (not dropped, not replaced). */
  isLive(b: MapBlock<X>): boolean {
    return this.blocks.get(b.key) === b;
  }

  /** The blocks of the current pixel size, of the newest config they have. */
  currentBlocks(): MapBlock<X>[] {
    const step = this.step;
    const cur = [...this.blocks.values()].filter((b) => b.step === step);
    const newest = Math.max(-1, ...cur.map((b) => b.confId));
    return cur.filter((b) => b.confId === newest);
  }

  loadInfo(): MapLoadInfo {
    const blocks = this.currentBlocks();
    const loading =
      this.wanted().filter((w) =>
        this.blocks.get(w.key)?.confId !== this.confId &&
        this.failed.get(w.key) !== this.confId
      ).length;
    return {
      blocks: blocks.length,
      loading,
      ms: blocks.reduce((t, b) => t + b.region.ms, 0) / (blocks.length || 1),
    };
  }

  /** World tiles of the loaded area around the centre (the screen when there is no area). */
  protected bounds(): { x0: number; x1: number; y0: number; y1: number } {
    const t = this.view.transform;
    const { x: cx, y: cy } = this.view.centre;
    const size = this.hooks.area?.() ?? 0;
    const half = size > 0 ? (size * this.step) / 2 : Infinity;
    return {
      x0: Math.max(cx - half, t.wx(0)),
      x1: Math.min(cx + half, t.wx(t.w)),
      y0: Math.max(cy - half, t.wy(0)),
      y1: Math.min(cy + half, t.wy(t.h)),
    };
  }

  /** Blocks of the current pixel size in the loaded area, nearest the centre first. */
  protected wanted(): { key: string; bx: number; by: number }[] {
    const t = this.view.transform;
    if (!t.w || !t.h) return [];
    const step = this.step, span = BLOCK * step;
    const { x: cx, y: cy } = this.view.centre;
    const { x0, x1, y0, y1 } = this.bounds();
    if (x0 >= x1 || y0 >= y1) return [];
    const out: { key: string; bx: number; by: number; d: number }[] = [];
    for (let by = Math.floor(y0 / span); by * span < y1; by++) {
      for (let bx = Math.floor(x0 / span); bx * span < x1; bx++) {
        out.push({
          key: blockKey(step, bx, by),
          bx,
          by,
          d: Math.hypot((bx + 0.5) * span - cx, (by + 0.5) * span - cy),
        });
      }
    }
    return out.sort((p, q) => p.d - q.d);
  }

  /** Called by the pool when a worker is free. */
  protected nextJob(): GenJob | null {
    const conf = this.conf;
    if (!conf) return null;
    const step = this.step, span = BLOCK * step;
    for (const w of this.wanted()) {
      if (this.blocks.get(w.key)?.confId === this.confId) continue;
      if (
        this.inflight.get(w.key) === this.confId ||
        this.failed.get(w.key) === this.confId
      ) continue;
      this.inflight.set(w.key, this.confId);
      return {
        key: w.key,
        confId: this.confId,
        conf,
        req: { x: w.bx * span, y: w.by * span, size: BLOCK, step },
      };
    }
    return null;
  }

  protected blockDone(
    job: GenJob,
    region: MapRegion | null,
    error?: string,
  ): void {
    if (this.inflight.get(job.key) === job.confId) {
      this.inflight.delete(job.key);
    }
    if (job.confId < this.minConfId) return; // a block of a world or config no longer open
    if (!region) {
      this.failed.set(job.key, job.confId);
      if (job.confId === this.confId) {
        this.error = `Generation failed: ${(error ?? "").split("\n")[0]}`;
      }
      if (error) console.error(error);
      this.hooks.onLoad?.();
      return;
    }
    const old = this.blocks.get(job.key);
    if (old && old.confId > job.confId) return;
    const [step, bx, by] = job.key.split(":").map(Number);
    const canvas = old?.canvas ?? document.createElement("canvas");
    canvas.width = canvas.height = BLOCK;
    const base = {
      key: job.key,
      bx,
      by,
      step,
      region,
      conf: job.conf,
      confId: job.confId,
      canvas,
      painted: "",
      levels: null,
      contours: null,
      edges: null,
      steep: null,
    };
    const block: MapBlock<X> = { ...base, data: this.hooks.newData(base) };
    this.blocks.set(job.key, block);
    if (job.confId === this.confId) this.error = "";
    this.prune();
    this.hooks.onBlock?.(block);
    this.hooks.onLoad?.();
    this.view.requestDraw();
  }

  /** Drops the blocks out of the loaded area (plus one block around it), and those of another pixel size once the current ones are all there. */
  protected prune(): void {
    const step = this.step, margin = BLOCK * step;
    const b0 = this.bounds();
    const x0 = b0.x0 - margin,
      x1 = b0.x1 + margin,
      y0 = b0.y0 - margin,
      y1 = b0.y1 + margin;
    const complete = this.wanted().every((w) => this.blocks.has(w.key));
    for (const b of this.blocks.values()) {
      const span = BLOCK * b.step;
      const inside = b.bx * span < x1 && (b.bx + 1) * span > x0 &&
        b.by * span < y1 && (b.by + 1) * span > y0;
      if (inside && (b.step === step || !complete)) continue;
      this.blocks.delete(b.key);
    }
  }
}

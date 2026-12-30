/**
 * A pool of web workers that generate map blocks (Map Generator, World).
 * Each app has a `web/worker.ts` that imports mapGenWorker.ts: the URL
 * "./worker.ts" is relative to the app's bundled main.ts. Pull model: each time
 * a worker is free the pool asks `next()` for the most wanted block (nearest
 * the centre of the screen), so blocks that left the view are never started.
 * Falls back to the main thread when workers are not available.
 */
import { type CompiledMap, compileMap } from "@iso-engine/generator/map/terrain/compile.ts";
import { generateRegion, newNoiseCache } from "@iso-engine/generator/map/generate.ts";
import type {
  MapConf,
  MapRegion,
  MapRegionRequest,
} from "@iso-engine/generator/map/types.ts";

export interface GenJob {
  key: string;
  /** Config version: the same id means the same conf. */
  confId: number;
  conf: MapConf;
  req: MapRegionRequest;
}

export interface GenPoolHooks {
  /** The next block to generate, or null when nothing is wanted. Must not return a job already running. */
  next(): GenJob | null;
  done(job: GenJob, region: MapRegion | null, error?: string): void;
}

interface Slot {
  worker: Worker;
  job: GenJob | null;
  confId: number;
}

export class GenPool {
  private slots: Slot[] = [];
  private nextId = 1;
  private local: { id: number; cm: CompiledMap } | null = null;
  private readonly cache = newNoiseCache(16);
  private localBusy = false;

  constructor(private readonly hooks: GenPoolHooks) {
    const n = Math.max(
      1,
      Math.min(4, (navigator.hardwareConcurrency || 2) - 1),
    );
    try {
      for (let i = 0; i < n; i++) {
        const slot: Slot = {
          worker: new Worker(new URL("./worker.ts", import.meta.url), {
            type: "module",
          }),
          job: null,
          confId: 0,
        };
        slot.worker.onmessage = (ev) => this.finish(slot, ev.data);
        slot.worker.onerror = (ev) => {
          console.warn(
            "map worker failed, generating on the main thread",
            ev.message,
          );
          ev.preventDefault();
          this.drop(slot);
        };
        this.slots.push(slot);
      }
    } catch {
      this.slots.forEach((s) => s.worker.terminate());
      this.slots = [];
    }
  }

  /** Fills every free worker. Call after anything that changes what is wanted. */
  kick(): void {
    if (!this.slots.length) return this.kickLocal();
    for (const slot of this.slots) {
      if (slot.job) continue;
      const job = this.hooks.next();
      if (!job) return;
      slot.job = job;
      const sendConf = slot.confId !== job.confId;
      slot.confId = job.confId;
      slot.worker.postMessage({
        id: this.nextId++,
        confId: job.confId,
        conf: sendConf ? job.conf : undefined,
        req: job.req,
      });
    }
  }

  private finish(
    slot: Slot,
    msg: { region?: MapRegion; error?: string },
  ): void {
    const job = slot.job;
    slot.job = null;
    if (job) this.hooks.done(job, msg.region ?? null, msg.error);
    this.kick();
  }

  private drop(slot: Slot): void {
    slot.worker.terminate();
    this.slots = this.slots.filter((s) => s !== slot);
    const job = slot.job;
    if (job) this.hooks.done(job, null, "worker failed");
    this.kick();
  }

  /** Main thread: one block at a time, yielding between blocks. */
  private kickLocal(): void {
    if (this.localBusy) return;
    const job = this.hooks.next();
    if (!job) return;
    this.localBusy = true;
    setTimeout(() => {
      try {
        if (this.local?.id !== job.confId) {
          this.local = { id: job.confId, cm: compileMap(job.conf) };
        }
        this.hooks.done(
          job,
          generateRegion(job.conf, job.req, this.cache, this.local.cm),
        );
      } catch (e) {
        this.hooks.done(job, null, (e as Error).message);
      }
      this.localBusy = false;
      this.kickLocal();
    }, 0);
  }
}

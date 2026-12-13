/**
 * Sends generations to worker.ts, latest request wins: while one runs, a
 * newer request replaces the waiting one (which resolves to null). Falls
 * back to the main thread when workers are not available.
 */
import { generateRegion, newNoiseCache } from "../../lib/engine/generator/map/generate.ts";
import type { MapConf, MapRegion, MapRegionRequest } from "./types.ts";

type Job = { conf: MapConf; req: MapRegionRequest; resolve: (r: MapRegion | null) => void; reject: (e: Error) => void };

export class GenClient {
  private worker: Worker | null = null;
  private busy: Job | null = null;
  private waiting: Job | null = null;
  private nextId = 1;
  private readonly cache = newNoiseCache();

  constructor() {
    try {
      this.worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
      this.worker.onmessage = (ev) => this.done(ev.data);
      this.worker.onerror = (ev) => {
        console.warn("map worker failed, generating on the main thread", ev.message);
        this.worker = null;
        const job = this.busy;
        this.busy = null;
        if (job) this.runHere(job);
        this.pump();
      };
    } catch {
      this.worker = null;
    }
  }

  generate(conf: MapConf, req: MapRegionRequest): Promise<MapRegion | null> {
    return new Promise((resolve, reject) => {
      this.waiting?.resolve(null);
      this.waiting = { conf, req, resolve, reject };
      this.pump();
    });
  }

  private pump(): void {
    if (this.busy || !this.waiting) return;
    const job = this.waiting;
    this.waiting = null;
    if (!this.worker) {
      this.runHere(job);
      setTimeout(() => this.pump(), 0);
      return;
    }
    this.busy = job;
    this.worker.postMessage({ id: this.nextId++, conf: job.conf, req: job.req });
  }

  private runHere(job: Job): void {
    try {
      job.resolve(generateRegion(job.conf, job.req, this.cache));
    } catch (e) {
      job.reject(e as Error);
    }
  }

  private done(msg: { id: number; region?: MapRegion; error?: string }): void {
    const job = this.busy;
    this.busy = null;
    if (job) {
      if (msg.error) job.reject(new Error(msg.error));
      else job.resolve(msg.region ?? null);
    }
    this.pump();
  }
}

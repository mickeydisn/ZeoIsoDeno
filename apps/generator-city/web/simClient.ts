/**
 * Sends simulations to simWorker.ts, latest request wins: while one runs, a
 * newer request replaces any waiting one, and older answers are dropped.
 * Falls back to the main thread when workers are not available.
 */
import {
  runSimulation,
  type SimInput,
  type SimResult,
} from "@iso-engine/generator/city/sim/run.ts";

type Job = {
  inputs: SimInput[];
  resolve: (r: SimResult[] | null) => void;
  reject: (e: Error) => void;
};

export class SimClient {
  private worker: Worker | null = null;
  private busy = false;
  private waiting = new Map<string, Job>();
  private current = new Map<number, Job>();
  private nextId = 1;

  constructor() {
    try {
      this.worker = new Worker(new URL("./simWorker.ts", import.meta.url), {
        type: "module",
      });
      this.worker.onmessage = (ev) => this.done(ev.data);
      this.worker.onerror = (ev) => {
        console.warn(
          "city worker failed, running on the main thread",
          ev.message,
        );
        this.worker = null;
        // Run what the worker had on this thread.
        const jobs = [...this.current.values()];
        this.current.clear();
        this.busy = false;
        for (const job of jobs) this.runHere(job);
        this.pump();
      };
    } catch {
      this.worker = null;
    }
  }

  /**
   * Runs the inputs. `lane` groups requests: a newer request of the same
   * lane replaces a waiting one, which resolves to null.
   */
  run(inputs: SimInput[], lane = "main"): Promise<SimResult[] | null> {
    return new Promise((resolve, reject) => {
      this.waiting.get(lane)?.resolve(null);
      this.waiting.set(lane, { inputs, resolve, reject });
      this.pump();
    });
  }

  private pump(): void {
    if (this.busy || this.waiting.size === 0) return;
    const [lane, job] = this.waiting.entries().next().value as [string, Job];
    this.waiting.delete(lane);
    if (!this.worker) {
      this.runHere(job);
      setTimeout(() => this.pump(), 0);
      return;
    }
    const id = this.nextId++;
    this.busy = true;
    this.current.set(id, job);
    this.worker.postMessage({ id, inputs: job.inputs });
  }

  private runHere(job: Job): void {
    try {
      job.resolve(job.inputs.map(runSimulation));
    } catch (e) {
      job.reject(e as Error);
    }
  }

  private done(
    msg: { id: number; results?: SimResult[]; error?: string },
  ): void {
    const job = this.current.get(msg.id);
    this.current.delete(msg.id);
    this.busy = false;
    if (job) {
      if (msg.error) job.reject(new Error(msg.error));
      else job.resolve(msg.results ?? []);
    }
    this.pump();
  }
}

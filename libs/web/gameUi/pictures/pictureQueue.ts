/**
 * The pictures to make, a few at a time: those asked for last come first (what is on the screen now), and those of one
 * building are made together, so that their sheets are opened once.
 */
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";

export interface PictureJob {
  key: string;
  /** Jobs of the same group share their sheets. */
  group: string;
  tiles(): Promise<LayoutTile[]> | LayoutTile[];
  done(url: string | null): void;
}

type Draw = (all: LayoutTile[][]) => Promise<(string | null)[]>;

const TOGETHER = 6;

export class PictureQueue {
  private jobs = new Map<string, PictureJob & { asked: number }>();
  private asked = 0;
  /** What is asked for in one go has the same rank. */
  private same = false;
  private busy = false;

  constructor(private draw: Draw) {}

  /** Asked for and not made yet. */
  has(key: string): boolean {
    return this.jobs.has(key);
  }

  add(job: PictureJob): void {
    this.jobs.set(job.key, { ...job, asked: this.rank() });
    if (!this.busy) this.run();
  }

  /** Asked for again: it comes before the older ones. */
  again(key: string): void {
    const job = this.jobs.get(key);
    if (job) job.asked = this.rank();
  }

  private rank(): number {
    if (!this.same) {
      this.same = true;
      this.asked++;
      queueMicrotask(() => (this.same = false));
    }
    return this.asked;
  }

  private next(): PictureJob[] {
    let first: (PictureJob & { asked: number }) | undefined;
    for (const j of this.jobs.values()) if (!first || j.asked > first.asked) first = j;
    return [...this.jobs.values()].filter((j) => j.asked === first!.asked && j.group === first!.group).slice(0, TOGETHER);
  }

  private async run(): Promise<void> {
    this.busy = true;
    // all that is asked for in this go is known before the first is chosen
    await Promise.resolve();
    while (this.jobs.size) {
      const jobs = this.next();
      const urls = await this.make(jobs).catch(() => null);
      for (const [i, job] of jobs.entries()) {
        const url = urls ? urls[i] : await this.make([job]).then(([u]) => u, (e) => (console.warn("Picture not made:", job.key, e), null));
        this.jobs.delete(job.key);
        job.done(url);
      }
    }
    this.busy = false;
  }

  private async make(jobs: PictureJob[]): Promise<(string | null)[]> {
    return this.draw(await Promise.all(jobs.map((j) => j.tiles())));
  }
}

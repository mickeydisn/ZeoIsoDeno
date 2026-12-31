/** An order that leaves a little after the click, so it can be taken back. */
export class Delayed {
  now = () => performance.now();
  later = (f: () => void, ms: number): number => setTimeout(f, ms) as unknown as number;
  private job: { run: () => void; text: string; at: number; timer: number } | null = null;

  constructor(readonly ms = 3000) {}

  start(text: string, run: () => void): void {
    this.cancel();
    this.job = { run, text, at: this.now() + this.ms, timer: this.later(() => this.flush(), this.ms) };
  }
  cancel(): void {
    if (this.job) clearTimeout(this.job.timer);
    this.job = null;
  }
  /** Sends it at once. */
  flush(): void {
    const job = this.job;
    if (!job) return;
    this.cancel();
    job.run();
  }
  /** What waits and the seconds left; null: nothing. */
  waiting(): { text: string; left: number } | null {
    return this.job && { text: this.job.text, left: Math.max(0, Math.ceil((this.job.at - this.now()) / 1000)) };
  }
}

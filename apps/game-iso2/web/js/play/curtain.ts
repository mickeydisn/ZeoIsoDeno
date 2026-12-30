/// <reference lib="dom" />
/**
 * The curtain over the world when a game begins: its village is empty until its first pictures are there, so the
 * player sees a bar instead. It goes up as soon as none is on its way, and after LONGEST in any case.
 */
/** Before SHORTEST ms the worker has not been asked for the pictures yet; QUIET: nothing more was asked meanwhile. */
const SHORTEST = 500, QUIET = 150, LONGEST = 8000;

export class Curtain {
  private root = document.createElement("div");
  private bar = document.createElement("i");
  private since = 0;
  private quiet = 0;
  private waiting = 0;
  private most = 0;

  constructor(host: HTMLElement, private now: () => number = () => performance.now(), private later: (run: () => void, ms: number) => void = (run, ms) => setTimeout(run, ms)) {
    this.root.className = "curtain ui";
    this.root.hidden = true;
    const text = document.createElement("p"), box = document.createElement("span");
    box.className = "ui-bar";
    text.textContent = "Le village arrive…";
    box.append(this.bar);
    this.root.append(text, box);
    host.append(this.root);
  }

  /** A game begins. */
  down(): void {
    this.since = this.quiet = this.now();
    this.most = 0;
    this.bar.style.width = "8%";
    this.root.hidden = false;
    this.look();
  }

  /** The worker says how many pictures are on their way. */
  left(n: number): void {
    this.waiting = n;
    this.quiet = this.now();
    this.most = Math.max(this.most, n);
    if (this.most) this.bar.style.width = `${Math.round(8 + 92 * (1 - n / this.most))}%`;
  }

  private look(): void {
    const now = this.now(), up = now - this.since > LONGEST || !this.waiting && now - this.since > SHORTEST && now - this.quiet > QUIET;
    if (up) this.root.hidden = true;
    else this.later(() => this.look(), 60);
  }
}

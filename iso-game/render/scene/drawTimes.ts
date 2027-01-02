/** The milliseconds of the pictures since the last `stats` (protocol/sceneMessages.ts). */
import type { SceneStats } from "@iso-game/protocol/sceneMessages.ts";

export type Layer = "ground" | "sprites" | "items" | "marks" | "night";

const LAYERS: Layer[] = ["ground", "sprites", "items", "marks", "night"];
const NO_TIME = { all: 0, ground: 0, sprites: 0, items: 0, marks: 0, night: 0, end: 0 };

export class DrawTimes {
  private spent: Record<Layer, number> = { ground: 0, sprites: 0, items: 0, marks: 0, night: 0 };
  private pictures = 0;
  /** All of the time spent drawing. */
  private whole = 0;
  private slow: NonNullable<SceneStats["slow"]> = { ...NO_TIME };
  private waits = { n: 0, sum: 0, max: 0 };
  /** The picture being drawn: its start, the end of its last layer, what was spent before it. */
  private start = 0;
  private at = 0;
  private before = this.spent;

  begin(): void {
    this.before = { ...this.spent };
    this.start = this.at = performance.now();
  }
  /** The time since the last mark goes to this layer. */
  lap(layer: Layer): void {
    const end = performance.now();
    this.spent[layer] += end - this.at;
    this.at = end;
  }
  /** What comes next belongs to no layer. */
  mark(): void {
    this.at = performance.now();
  }
  /** Closes the picture; its milliseconds without the ground. */
  end(): number {
    const end = performance.now(), took = end - this.start;
    if (took > this.slow.all) {
      const of = (l: Layer) => Math.round(this.spent[l] - this.before[l]);
      this.slow = { all: Math.round(took), ground: of("ground"), sprites: of("sprites"), items: of("items"), marks: of("marks"), night: of("night"), end: Math.round(end - this.at) };
    }
    return took - (this.spent.ground - this.before.ground);
  }

  add(layer: Layer, ms: number): void {
    this.spent[layer] += ms;
  }
  /** A picture is on the screen. */
  count(): void {
    this.pictures++;
  }
  drew(ms: number): void {
    this.whole += ms;
  }
  /** How much later than asked a picture that followed another came. */
  waited(ms: number): void {
    this.waits.n++, this.waits.sum += ms, this.waits.max = Math.max(this.waits.max, ms);
  }

  /** Since the last call: milliseconds per picture of each layer, the waits, the slowest picture. */
  take() {
    const n = Math.max(1, this.pictures), per = (l: Layer) => Math.round(this.spent[l] / n * 100) / 100;
    const told = {
      ground: per("ground"),
      sprites: per("sprites"),
      items: per("items"),
      marks: per("marks"),
      night: per("night"),
      spent: Math.round(this.whole * 100) / 100,
      followed: this.waits.n,
      wait: this.waits.n ? Math.round(this.waits.sum / this.waits.n) : 0,
      late: Math.round(this.waits.max),
      slow: this.slow,
    };
    this.slow = { ...NO_TIME };
    this.pictures = this.whole = 0;
    this.waits = { n: 0, sum: 0, max: 0 };
    for (const l of LAYERS) this.spent[l] = 0;
    return told;
  }
}

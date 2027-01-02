/// <reference lib="dom" />
/** What one hears and feels of the games and of the menus: short notes made on the spot, and the phone that shakes a little. */
import type { Event as Delivery } from "./haul/round.ts";
import type { Event as Feast } from "./feast/parade.ts";
import type { Sound } from "./meta/tally.ts";

/** Of the deliveries, of the other games, of the menus. */
export type Event = Delivery | Exclude<Feast, "feast"> | Sound | "tap" | "star" | "xp" | "level" | "prize" | "relic" | "start" | "build" | "wish" | "photo" | "spot";

type Note = [from: number, to: number, long: number, wave: OscillatorType, loud: number, after?: number];
const NOTES: Record<Event, Note[]> = {
  spawn: [[520, 780, 0.12, "sine", 0.16], [780, 1040, 0.14, "sine", 0.14, 0.09]],
  take: [[420, 640, 0.08, "triangle", 0.26]],
  put: [[300, 180, 0.1, "triangle", 0.3], [900, 900, 0.05, "sine", 0.08, 0.02]],
  empty: [[170, 130, 0.09, "square", 0.05]],
  make: [[110, 160, 0.4, "sawtooth", 0.07]],
  made: [[660, 660, 0.09, "triangle", 0.2], [990, 990, 0.2, "triangle", 0.2, 0.09]],
  cut: [[400, 60, 0.45, "sawtooth", 0.1]],
  fix: [[200, 800, 0.2, "sawtooth", 0.08], [1000, 1000, 0.15, "sine", 0.15, 0.18]],
  done: [[523, 523, 0.1, "triangle", 0.22], [659, 659, 0.18, "triangle", 0.22, 0.09]],
  quick: [[523, 523, 0.09, "triangle", 0.24], [659, 659, 0.09, "triangle", 0.24, 0.08], [784, 784, 0.2, "triangle", 0.24, 0.16]],
  perfect: [[523, 523, 0.09, "triangle", 0.26], [659, 659, 0.09, "triangle", 0.26, 0.07], [784, 784, 0.09, "triangle", 0.26, 0.14], [1047, 1047, 0.3, "triangle", 0.26, 0.21]],
  low: [[880, 880, 0.1, "square", 0.07], [880, 880, 0.1, "square", 0.07, 0.2]],
  won: [[523, 523, 0.14, "triangle", 0.28], [659, 659, 0.14, "triangle", 0.28, 0.13], [784, 784, 0.14, "triangle", 0.28, 0.26], [1047, 1047, 0.5, "triangle", 0.3, 0.39]],
  lost: [[392, 380, 0.22, "triangle", 0.24], [311, 300, 0.22, "triangle", 0.24, 0.2], [233, 200, 0.5, "triangle", 0.24, 0.4]],
  hit: [[220, 120, 0.07, "square", 0.07]],
  kill: [[300, 90, 0.16, "sawtooth", 0.09], [600, 900, 0.08, "triangle", 0.14, 0.05]],
  boss: [[200, 40, 0.7, "sawtooth", 0.14], [523, 523, 0.15, "triangle", 0.24, 0.3], [784, 784, 0.4, "triangle", 0.26, 0.44]],
  hurt: [[180, 70, 0.2, "sawtooth", 0.13]],
  dodge: [[500, 1300, 0.14, "sine", 0.2]],
  seal: [[440, 440, 0.12, "triangle", 0.24], [660, 660, 0.12, "triangle", 0.24, 0.1], [880, 880, 0.3, "triangle", 0.24, 0.2]],
  loot: [[660, 660, 0.08, "triangle", 0.22], [990, 990, 0.18, "triangle", 0.22, 0.08]],
  seen: [[700, 700, 0.12, "square", 0.09], [500, 500, 0.2, "square", 0.09, 0.14]],
  splash: [[900, 380, 0.09, "sine", 0.1]],
  saved: [[523, 523, 0.1, "triangle", 0.22], [784, 784, 0.22, "triangle", 0.22, 0.1]],
  blast: [[120, 35, 0.5, "sawtooth", 0.2]],
  tap: [[520, 660, 0.05, "sine", 0.12]],
  star: [[880, 1320, 0.12, "triangle", 0.26], [1760, 1760, 0.2, "sine", 0.1, 0.08]],
  xp: [[300, 900, 0.6, "sine", 0.09]],
  level: [[523, 523, 0.1, "triangle", 0.26], [659, 659, 0.1, "triangle", 0.26, 0.1], [784, 784, 0.1, "triangle", 0.26, 0.2], [1047, 1047, 0.45, "triangle", 0.28, 0.3]],
  prize: [[784, 784, 0.1, "triangle", 0.22], [1175, 1175, 0.28, "triangle", 0.22, 0.1]],
  relic: [[660, 1320, 0.25, "sine", 0.22], [1320, 1980, 0.4, "sine", 0.16, 0.18]],
  build: [[180, 90, 0.09, "square", 0.08], [260, 130, 0.09, "square", 0.08, 0.13], [520, 780, 0.12, "triangle", 0.2, 0.3]],
  wish: [[784, 784, 0.09, "triangle", 0.22], [988, 988, 0.09, "triangle", 0.22, 0.09], [1319, 1319, 0.3, "triangle", 0.22, 0.18]],
  photo: [[2200, 900, 0.04, "square", 0.1], [1500, 500, 0.06, "square", 0.1, 0.09]],
  wake: [[392, 392, 0.08, "triangle", 0.22], [523, 523, 0.08, "triangle", 0.22, 0.07], [659, 659, 0.16, "triangle", 0.22, 0.14]],
  found: [[1047, 1319, 0.07, "sine", 0.2], [1319, 1568, 0.07, "sine", 0.2, 0.09], [1568, 2093, 0.2, "sine", 0.2, 0.18]],
  gift: [[784, 784, 0.08, "triangle", 0.24], [1175, 1175, 0.24, "triangle", 0.24, 0.08]],
  snap: [[600, 120, 0.3, "sawtooth", 0.1]],
  grump: [[170, 110, 0.18, "square", 0.1], [140, 80, 0.3, "square", 0.1, 0.2]],
  back: [[500, 760, 0.1, "triangle", 0.2]],
  arrive: [[523, 523, 0.09, "triangle", 0.26], [659, 659, 0.09, "triangle", 0.26, 0.08], [784, 784, 0.09, "triangle", 0.26, 0.16], [1047, 1047, 0.35, "triangle", 0.28, 0.24]],
  beat: [[130, 62, 0.11, "sine", 0.16]],
  spot: [[1500, 2100, 0.07, "square", 0.07]],
  start: [[330, 330, 0.1, "triangle", 0.22], [494, 494, 0.2, "triangle", 0.22, 0.1]],
};
/** Ms the phone shakes, and rests between. */
const SHAKES: Partial<Record<Event, number[]>> = { wake: [20], found: [20, 30, 40], gift: [20, 30, 20], snap: [90], grump: [60, 40, 60], back: [15], arrive: [30, 40, 30, 40, 70], take: [12], put: [22], cut: [60, 40, 60], fix: [40], quick: [20, 40, 30], perfect: [25, 35, 25, 35, 50], done: [25], won: [40, 50, 40, 50, 120], lost: [200], hurt: [45], kill: [18], boss: [60, 40, 160], dodge: [15], seal: [30, 40, 30], loot: [15], seen: [60, 40, 60], saved: [25], blast: [120], star: [15], build: [18], wish: [20, 30, 40], photo: [30], level: [30, 40, 30, 40, 80], relic: [20, 30, 60] };

export class Noise {
  on = true;
  private ctx: AudioContext | null = null;
  /** Each parcel of a pile sounds a bit higher than the one before. */
  private climb = 0;
  private last = 0;

  /** To be called from a touch or a key: a page may not sound before. */
  wake(): void {
    if (!this.on || document.hidden) return;
    try {
      this.ctx ??= new AudioContext();
      // (an iPhone also has "interrupted": a call, another application)
      if (this.ctx.state !== "running") void this.ctx.resume().catch(() => {});
    } catch { /* no sound there */ }
  }
  /** The sound is given back to the phone: one that is left open keeps the page alive once it is put away. The next touch opens another. */
  rest(): void {
    void this.ctx?.close().catch(() => {}), this.ctx = null;
  }
  tell(e: Event): void {
    if (!this.on) return;
    const shake = SHAKES[e];
    if (shake && "vibrate" in navigator && navigator.userActivation?.hasBeenActive) navigator.vibrate(shake);
    const { ctx } = this;
    if (!ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    this.climb = (e === "take" || e === "put") && now - this.last < 0.3 ? this.climb + 1 : 0, this.last = now;
    for (const [from, to, long, wave, loud, after = 0] of NOTES[e]) {
      const o: OscillatorNode = ctx.createOscillator(), g: GainNode = ctx.createGain(), at = now + after, k = 1.12 ** this.climb;
      o.type = wave, o.frequency.setValueAtTime(from * k, at), o.frequency.exponentialRampToValueAtTime(to * k, at + long);
      g.gain.setValueAtTime(0.0001, at), g.gain.exponentialRampToValueAtTime(loud, at + 0.008), g.gain.exponentialRampToValueAtTime(0.0001, at + long);
      o.connect(g).connect(ctx.destination), o.start(at), o.stop(at + long + 0.02);
    }
  }
}

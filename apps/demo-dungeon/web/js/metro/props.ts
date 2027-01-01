/** What is on the line, laid out for the picture from the rules: the trains one runs on, what one avoids and takes, the arrows, the lamps. */
import type { Coin, Obstacle } from "./line.ts";
import { type Look, LOOKS } from "./looks.ts";
import type { Run } from "./run.ts";
import { ageAt, TILES_OF } from "./score.ts";
import { type Arrows, type Glows, SPINS, type Swarm } from "./swarm.ts";
import { ROOF } from "./town.ts";
import { SIGNS } from "../shared/signs.ts";

type RGB = [number, number, number];
const WHITE: RGB = [1, 1, 1], RED: RGB = [1, 0.2, 0.16], GOLD: RGB = [1, 0.8, 0.22], AMBER: RGB = [1, 0.56, 0.12], IRON: RGB = [0.3, 0.29, 0.36], WOOD: RGB = [0.62, 0.36, 0.2], LAMP: RGB = [1, 0.93, 0.72];
/** The colour of what is asked: a jump, a slide, a side; and of what is found. */
export const ASKS = { jump: GOLD, slide: [1, 0.38, 0.72] as RGB, side: [0.42, 1, 0.62] as RGB };
const tint = (name: string): RGB => [1, 3, 5].map((i) => parseInt(SIGNS[name].color.slice(i, i + 2), 16) / 255) as [number, number, number];
export const FOUND: Record<"magnet" | "shield" | "lights", RGB> = { magnet: tint("Aimant"), shield: tint("Cœur"), lights: tint("Points doubles") };
/** How fast a train comes, beside the hero; how much its cars are enlarged, and how long one is then. */
const COMES = 0.8, CAR = 1.36, CAR_LONG = 1.52;
/** Beats of the line drawn behind and ahead. */
export interface Reach { back: number; far: number }
export interface Crowds { goods: Swarm; engines: Swarm; boxes: Swarm; coins: Swarm; arrows: Arrows; glows: Glows }

/** The top of the goods car and its width as drawn by the game. */
export interface GoodsSize { w: number; d: number; h: number }

export function layLine(run: Run, beat: number, { back, far }: Reach, kick: number, goods: GoodsSize, c: Crowds): void {
  const D = TILES_OF[run.level], at = beat * D, from = Math.max(-3, Math.floor((beat - back) * 2) / 2), to = beat + far;
  // the cars one runs on, one each half beat; a gap is one that is not there
  const wide = 0.44 / goods.w, long = D * 0.5 * 0.975 / (goods.d * 2), tall = 1.05 / goods.h;
  for (let lane = -1; lane <= 1; lane++) for (let b = from; b < to; b += 0.5) {
    if (gapAt(run, lane, b)) continue;
    c.goods.put(lane, b * D, ROOF - 1.05, wide, long, tall, LOOKS[ageAt(b)].car);
  }
  // their rails, on portals each two beats; a lamp each side each beat, that flares as one passes
  for (let lane = -1; lane <= 1; lane++) c.boxes.put(lane, (from + to) / 2 * D, ROOF - 1.24, 0.3, (to - from) * D, 0.17, IRON);
  for (let b = Math.ceil(from); b < to; b++) {
    const y = b * D, { pane, glow } = LOOKS[ageAt(b)] as Look, near = Math.exp(-Math.abs(beat - b) * 3.5);
    if (b % 2 === 0) for (const x of [-1.05, 1.05]) c.boxes.put(x, y, 0, 0.2, 0.26, ROOF - 1.24, IRON);
    if (b % 2 === 0) c.boxes.put(0, y, ROOF - 1.4, 2.9, 0.3, 0.17, IRON);
    for (const x of [-1.78, 1.78]) {
      c.boxes.put(x, y, ROOF - 1.3, 0.07, 0.07, 1.95, IRON), c.boxes.put(x, y, ROOF + 0.64, 0.15, 0.15, 0.2, pane, 0.9);
      c.glows.put(x, y - at, ROOF + 0.74, glow, 0.9 + near * 1.5, 0.45 + near * 0.8 + kick * 0.12);
    }
    // the beat on the roofs
    for (let lane = -1; lane <= 1; lane++) if (!gapAt(run, lane, b)) c.boxes.put(lane, y, ROOF - 0.005, 0.8, 0.07, 0.02, glow, 0.35 + near * 0.6);
  }
  for (const p of run.pieces) {
    for (const o of p.obstacles) if (o.at < to && o.at + o.long * 2 > from) obstacle(run, o, beat, D, to, kick, c);
    for (const q of p.cues) {
      const d = q.at - beat;
      if (q.answered || d < -0.6 || d > Math.min(far, 11)) continue;
      const strong = d < 0 ? 1 + d / 0.6 : Math.min(1, 0.3 + 0.9 * (1 - d / 8)) * (0.8 + 0.2 * kick);
      c.arrows.put(q.lane, q.at * D, ROOF + 0.05, q.act === "side" ? q.to : q.act === "slide" ? 2 : 0, ASKS[q.act], strong);
    }
    for (const k of p.coins) if (!k.taken && k.at > from && k.at < to) coinAt(k, beat, run, D, c);
    for (const b of p.bonuses) if (!b.taken && b.at > from && b.at < to) {
      c.boxes.put(b.lane, b.at * D, ROOF + 0.32 + Math.sin(beat * 1.6) * 0.06, 0.42, 0.42, 0.42, FOUND[b.kind], 0.8, SPINS), c.glows.put(b.lane, b.at * D - at, ROOF + 0.55, FOUND[b.kind], 2.4, 0.6 + 0.3 * kick);
    }
  }
}
function gapAt(run: Run, lane: number, b: number): boolean {
  for (const p of run.pieces) for (const o of p.obstacles) if (o.kind === "gap" && o.lane === lane && Math.abs(o.at - b) < 0.1) return true;
  return false;
}
/** A coin; those that the magnet draws come to the hero. */
function coinAt(k: Coin, beat: number, run: Run, D: number, c: Crowds): void {
  let x: number = k.lane, z = ROOF + 0.22 + k.up;
  const d = k.at - beat;
  if (d < -0.4) return;
  if (beat < run.magnet && d < 2) { const u = Math.min(1, 1 - d / 2); x += (run.x - x) * u * u, z += (ROOF + 0.4 + run.z - z) * u * u; }
  c.coins.put(x, k.at * D, z, 0.42, 0.42, 0.42, GOLD, 0.8, SPINS, k.at * 0.8);
}
function obstacle(run: Run, o: Obstacle, beat: number, D: number, to: number, kick: number, c: Crowds): void {
  const y = o.at * D, x = o.lane, at = beat * D;
  if (o.kind === "crate") {
    c.boxes.put(x, y, ROOF, 0.7, 0.5, 0.34, WOOD), c.boxes.put(x, y, ROOF + 0.32, 0.76, 0.56, 0.07, AMBER, 0.75 + 0.25 * kick);
    for (const s of [-0.26, 0.26]) c.boxes.put(x + s, y - 0.01, ROOF, 0.07, 0.52, 0.33, AMBER, 0.3);
  } else if (o.kind === "gap") {
    for (const s of [-1, 1]) c.boxes.put(x, y + s * (0.25 * D + 0.07), ROOF - 0.01, 0.86, 0.16, 0.05, AMBER, 0.8 + 0.2 * kick), c.glows.put(x, y + s * 0.25 * D - at, ROOF, AMBER, 0.9, 0.35);
  } else if (o.kind === "gantry") {
    for (const s of [-0.47, 0.47]) c.boxes.put(x + s, y, ROOF, 0.08, 0.1, 1.42, IRON), c.boxes.put(x + s, y, ROOF + 1.42, 0.13, 0.13, 0.1, RED, 1), c.glows.put(x + s, y - at, ROOF + 1.47, RED, 0.9 + 0.5 * kick, 0.7);
    for (let i = 0; i < 5; i++) c.boxes.put(x - 0.36 + i * 0.18, y, ROOF + 0.66, 0.182, 0.13, 0.6, i % 2 ? WHITE : RED, 0.55);
  } else {
    // a train hung under its own rail, that comes the other way
    const front = (o.at + COMES * (o.at - beat)) * D, cars = Math.max(1, Math.floor(o.long * (1 + COMES) * D / CAR_LONG)), { car, glow } = LOOKS[ageAt(o.at)];
    if (front > to * D + 4) return;
    for (let i = 0; i < cars; i++) {
      const cy = front + (i + 0.5) * CAR_LONG;
      if (cy > at - 9) c.engines.put(x, cy, ROOF + 0.14, CAR, CAR * 0.99, CAR, i ? car : WHITE, 0), c.boxes.put(x, cy, ROOF + 1.5, 0.1, 0.3, 0.32, IRON);
    }
    c.boxes.put(x, front + cars * CAR_LONG / 2, ROOF + 1.8, 0.16, cars * CAR_LONG + 3, 0.12, glow, 0.5);
    if (front > at - 4) {
      const blink = 0.8 + 0.2 * Math.sin(beat * 12.6);
      for (const s of [-0.2, 0.2]) c.glows.put(x + s, front - 0.1 - at, ROOF + 0.5, LAMP, 1.5, blink);
      c.glows.put(x, front - 0.2 - at, ROOF + 0.8, LAMP, 3.2, 0.35);
    }
  }
}

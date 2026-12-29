/**
 * Where the grass was just walked on, for the programs of the effects: a square of WIDE tiles that repeats, STEPS px a
 * tile, each px the time of the last step and how hard and which way it pressed. Written once, step after step, left
 * and right; the card finds from its age which blades are up again (GRASS, shaders.ts), so nothing is redone meanwhile. Pure but for `send`.
 */
import { ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";

const WIDE = 128, STEPS = 8;
/** Px on a side of the picture, and of the pieces of it that are sent. */
export const TRAIL_SIDE = WIDE * STEPS, PIECE = 32;
/** Seconds until all the grass stands again; the times are written in TICKS of a second, on two bytes. */
export const LIFE = 11, TICKS = 25;
/** Tiles: from one step to the next, how far a foot is from the line one walks on, how wide it presses, and the longest way that is still walked. */
const STRIDE = 0.19, ASIDE = 0.09, FOOT = 0.2, JUMP = 1.5;
const ROW = TRAIL_SIDE / PIECE, WRAP = 65536;

const mod = (n: number, by: number): number => ((n % by) + by) % by;
export class Trail {
  readonly bytes = new Uint8Array(TRAIL_SIDE * TRAIL_SIDE * 4);
  private last = new Map<string, { x: number; y: number; at: number; foot: number }>();
  private fresh = new Set<number>();
  private round = 0;

  /** Someone is at (x, y) on level z, tiles: the middle of the feet. */
  walk(id: string, x: number, y: number, z: number, now: number): void {
    // one step higher on the land is drawn higher: kept as the picture shows it, the card has no level to look for
    const up = z * LEVEL_PX / SY / 2, to = { x: x + up, y: y + up, at: now, foot: 1 }, from = this.last.get(id);
    if (!from) return void this.last.set(id, to);
    const far = Math.hypot(to.x - from.x, to.y - from.y);
    if (far < STRIDE) return;
    // carried, or not seen for a while: no steps between the two
    if (far > JUMP) return void this.last.set(id, to);
    const dx = (to.x - from.x) / far, dy = (to.y - from.y) / far;
    for (let gone = STRIDE; gone <= far; gone += STRIDE) {
      from.x += dx * STRIDE, from.y += dy * STRIDE, from.foot = -from.foot, from.at = now;
      // never twice the same step, or they would draw a line
      const by = ASIDE * from.foot * (0.6 + 0.8 * Math.random()), on = (Math.random() - 0.5) * 0.08;
      this.press(from.x - dy * by + dx * on, from.y + dx * by + dy * on, FOOT * (0.75 + 0.5 * Math.random()), Math.atan2(dy, dx), now);
    }
    if (this.last.size > 600) for (const [k, l] of this.last) if (now - l.at > 5000) this.last.delete(k);
  }

  /** The time as it is written; the picture is wiped when it starts again from 0. */
  tick(now: number): number {
    const ticks = Math.floor(now / 1000 * TICKS), round = Math.floor(ticks / WRAP);
    if (round !== this.round) this.clear(), this.round = round;
    return mod(ticks, WRAP);
  }

  /** The land is seen from another side, or is another one. */
  clear(): void {
    this.last.clear();
    this.bytes.fill(0);
    for (let i = 0; i < ROW * ROW; i++) this.fresh.add(i);
  }

  /** Sends the pieces written since the last time: PIECE x PIECE px of `bytes` at (x, y). */
  flush(send: (x: number, y: number) => void): void {
    for (const i of this.fresh) send(i % ROW * PIECE, Math.floor(i / ROW) * PIECE);
    this.fresh.clear();
  }

  private press(x: number, y: number, r: number, way: number, now: number): void {
    const tick = this.tick(now), { bytes } = this, from = (c: number) => Math.floor((c - r) * STEPS), to = (c: number) => Math.ceil((c + r) * STEPS);
    for (let j = from(y); j <= to(y); j++) {
      for (let i = from(x); i <= to(x); i++) {
        const dx = (i + 0.5) / STEPS - x, dy = (j + 0.5) / STEPS - y, off = Math.hypot(dx, dy) / r;
        if (off >= 1) continue;
        const force = Math.round(255 * Math.min(1, (1 - off) * 2)), u = mod(i, TRAIL_SIDE), v = mod(j, TRAIL_SIDE), at = (v * TRAIL_SIDE + u) * 4;
        // the edge of a new step does not lift what another has just crushed
        if (bytes[at + 2] > force && tick - bytes[at] * 256 - bytes[at + 1] < LIFE * TICKS / 3) continue;
        // forward under the foot, outwards at its edge
        const angle = Math.atan2(dy * off * 8 + Math.sin(way), dx * off * 8 + Math.cos(way)) / (2 * Math.PI);
        bytes[at] = tick >> 8, bytes[at + 1] = tick & 255, bytes[at + 2] = force, bytes[at + 3] = Math.floor((angle - Math.floor(angle)) * 255);
        this.fresh.add(Math.floor(v / PIECE) * ROW + Math.floor(u / PIECE));
      }
    }
  }
}

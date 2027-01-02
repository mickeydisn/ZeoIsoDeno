/**
 * What flies up from the grass under the player's steps, now and then: petals and a butterfly on a warm day, fireflies
 * at night, dead leaves in autumn. A handful at a time, gone in a few seconds.
 */
import type { SceneMood } from "@iso-game/protocol/scene.ts";
import type { SceneScreen } from "../camera/screen.ts";
import { inSight } from "../light/cover.ts";
import type { Tops } from "../light/tops.ts";
import { CROSS } from "./fireflies.ts";

type Ctx = OffscreenCanvasRenderingContext2D;
type What = "petal" | "wing" | "firefly" | "leaf";
/** Where it starts (tiles, level), where it goes, from when to when (ms). */
interface Bit {
  what: What;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  up: number;
  from: number;
  long: number;
  color: string;
  /** Its own number, 0 to 1. */
  h: number;
}

/** Tiles walked between two tries, the chance of each, and the rest after one (ms): a surprise, not a trail. */
const STRIDE = 0.7, CHANCE = 0.2, REST = 2200;
/** Further in one picture, it was carried. */
const JUMP = 3;
const COLORS: Record<What, string[]> = {
  petal: ["#fff6ea", "#ffd3e0", "#f29ac0", "#ffe27a", "#c9b3f7"],
  wing: ["#fff7e0", "#ffc93c", "#8fc7ff", "#ff9a6b"],
  firefly: ["#eaff8c"],
  leaf: ["#d9822b", "#b5541f", "#e0b23c"],
};

/** What flies up now; none in the cold nor under the rain. */
export function stirred({ night, season, rain, snow }: SceneMood): What[] {
  const s = season ?? 1;
  if (rain || snow || s === 3) return [];
  if (night > 0.5) return s === 2 ? [] : ["firefly"];
  return s === 2 ? ["leaf"] : ["petal", "wing"];
}

export class Flutter {
  readonly bits: Bit[] = [];
  private last: { x: number; y: number } | null = null;
  private far = 0;
  private quiet = 0;

  constructor(private chance: () => number = Math.random) {}

  /** The player is there in this picture. `grass`: is the tile a free lawn? */
  step(at: { x: number; y: number; z: number } | null, mood: SceneMood, now: number, grass: (x: number, y: number) => boolean): void {
    const { last } = this;
    this.last = at && { x: at.x, y: at.y };
    if (!at || !last) return;
    const gone = Math.hypot(at.x - last.x, at.y - last.y);
    if (gone > JUMP) return;
    this.far += gone;
    if (this.far < STRIDE) return;
    this.far = 0;
    const { chance } = this;
    if (now < this.quiet || chance() >= CHANCE) return;
    const kinds = stirred(mood);
    if (!kinds.length || !grass(Math.floor(at.x), Math.floor(at.y))) return;
    this.quiet = now + REST;
    const night = kinds[0] === "firefly", many = (night ? 4 : 5) + Math.floor(chance() * 4);
    for (let i = 0; i < many; i++) {
      // one butterfly at most among the petals
      const what = i === 0 && chance() < 0.7 ? kinds.at(-1)! : kinds[0], turn = chance() * 2 * Math.PI, wide = 0.5 + chance() * (what === "wing" ? 2.2 : 1.1), colors = COLORS[what];
      this.bits.push({
        what,
        x: at.x + (chance() - 0.5) * 0.7,
        y: at.y + (chance() - 0.5) * 0.7,
        z: at.z + 0.2,
        dx: Math.cos(turn) * wide,
        dy: Math.sin(turn) * wide,
        up: what === "wing" ? 5 + chance() * 3 : what === "firefly" ? 2.5 + chance() * 3 : 1.6 + chance() * 1.8,
        from: now + i * 45,
        long: what === "wing" ? 3600 : what === "firefly" ? 2600 + chance() * 1600 : 1300 + chance() * 900,
        color: colors[Math.floor(chance() * colors.length)],
        h: chance(),
      });
    }
  }

  draw(ctx: Ctx, screen: SceneScreen, now: number, pixel: boolean, tops: Tops | null = null): void {
    const { bits } = this;
    for (let i = bits.length - 1; i >= 0; i--) if (now >= bits[i].from + bits[i].long) bits.splice(i, 1);
    if (!bits.length) return;
    const { zoom } = screen;
    ctx.save();
    for (const b of bits) {
      const k = (now - b.from) / b.long;
      if (k < 0) continue;
      // out at once, then slower; petals and leaves come down again, the others go on up
      const out = 1 - (1 - k) ** 2, falls = b.what === "petal" || b.what === "leaf", sway = Math.sin(now / 260 + b.h * 20);
      const high = falls ? b.up * Math.sin(Math.min(1, k * 1.08) * Math.PI) ** 0.8 : b.up * out;
      const X = b.x + b.dx * out + (falls ? 0.08 * sway : 0.16 * sway), Y = b.y + b.dy * out, [x, y] = screen.at(X, Y, b.z + high), alpha = Math.min(1, k * 8, (1 - k) * 3);
      ctx.globalAlpha = pixel ? 1 : alpha;
      if ((pixel && alpha < 0.3) || !inSight(tops, X, Y, b.z + high)) continue;
      this.one(ctx, b, x, y, zoom, now, pixel);
    }
    ctx.restore();
  }

  private one(ctx: Ctx, { what, color, h }: Bit, x: number, y: number, zoom: number, now: number, pixel: boolean): void {
    const open = Math.abs(Math.sin(now / (what === "wing" ? 95 : 210) + h * 9));
    ctx.fillStyle = color;
    if (pixel) {
      const px = Math.round(x), py = Math.round(y);
      if (what === "firefly" && open > 0.3 && zoom >= CROSS) {
        ctx.fillStyle = "#a8c84a";
        ctx.fillRect(px - 1, py, 3, 1), ctx.fillRect(px, py - 1, 1, 3);
        ctx.fillStyle = color;
      }
      if (what === "wing" && open > 0.45 && zoom >= CROSS) ctx.fillRect(px - 1, py - 1, 3, 1), ctx.fillRect(px, py, 1, 1);
      else ctx.fillRect(px, py, open > 0.5 && what !== "firefly" && zoom >= CROSS ? 2 : 1, 1);
      return;
    }
    ctx.beginPath();
    if (what === "wing") {
      const wide = (0.6 + 2.8 * open) * zoom;
      for (const side of [-1, 1]) ctx.ellipse(x + side * wide * 0.6, y, wide * 0.65, 2.1 * zoom, -side * 0.5, 0, 7), ctx.closePath();
    } else if (what === "firefly") {
      const alpha = ctx.globalAlpha, r = 13 * zoom, g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(200,255,90,.7)");
      g.addColorStop(0.3, "rgba(150,220,60,.25)");
      g.addColorStop(1, "rgba(110,190,40,0)");
      ctx.globalAlpha = alpha * (0.5 + 0.5 * open);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      ctx.fillStyle = color;
      ctx.arc(x, y, 1.6 * zoom, 0, 7);
    } else ctx.ellipse(x, y, 2 * zoom, (0.5 + 1 * open) * zoom, h * 3 + now / 700, 0, 7);
    ctx.fill();
  }
}

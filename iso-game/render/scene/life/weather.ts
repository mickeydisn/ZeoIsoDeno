/**
 * The weather and the season over the picture: rain, snow, mist, the colour of the season and what falls with it. All of
 * it has its place on the land (falling.ts). Light on purpose: the ground stays easy to read.
 */
import type { SceneMood } from "@iso-game/protocol/scene.ts";
import type { SceneScreen } from "../camera/screen.ts";
import { LAND_SIDE, type SceneLand } from "../ground/land.ts";
import type { Tops } from "../light/tops.ts";
import { type Fall, fall } from "./falling.ts";
import { chance } from "./fireflies.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

/** Spring, summer, autumn, winter: a soft light over the land, as the 3D tints its ground. */
const SEASON: [color: string, alpha: number][] = [["#b6e86a", 0.14], ["#ffd27a", 0.1], ["#e8892c", 0.3], ["#a8c8f0", 0.3]];
/** What drifts down in a season: petals in spring, leaves in autumn. `size`: px at zoom 1. */
const DRIFTS: Record<number, Fall & { colors: string[]; size: number }> = {
  0: { colors: ["#ffd3e0", "#ffffff"], size: 2, many: 13, most: 260, high: 150, speed: [0.016, 0.03], rest: 900 },
  2: { colors: ["#d9822b", "#b5541f", "#e0b23c"], size: 3, many: 24, most: 420, high: 150, speed: [0.016, 0.03], rest: 1500 },
};
const SNOW: Fall = { many: 300, most: 4500, high: 230, speed: [0.03, 0.06], rest: 700 };
const RAIN: Fall = { many: 260, most: 3500, high: 260, speed: [0.5, 0.75], rest: 170 };
/** Of its height, how far aside the rain goes. */
const SLANT = 0.18;
/** A drop of pixel art, a colour of its water: half seen, it would fall on a mauve of the palette. */
const WATER = "#74b7c2";
/** The banks of mist: ms one stays, px at zoom 1 it is wide and drifts, and those of a square of land. */
const BANK = { long: 26000, wide: 300, drift: 90, many: 2 };

/** Does something fall? Then what stands on the land must be known, to hide it. */
export const falls = ({ rain, snow, season }: SceneMood): boolean => !!rain || !!snow || (season !== undefined && season in DRIFTS);

export class Weather {
  /** The picture is made of large px: whole ones only. */
  pixel = false;
  private puff?: OffscreenCanvas;

  constructor(private land: SceneLand) {}

  /** Draws it; true when something moves. `tops`: what stands, null: nothing hides it. */
  draw(ctx: Ctx, screen: SceneScreen, mood: SceneMood, now: number, tops: Tops | null): boolean {
    let moves = falls(mood);
    if (mood.season !== undefined) {
      const [color, alpha] = SEASON[mood.season];
      ctx.globalCompositeOperation = "soft-light";
      cover(ctx, screen, color, alpha);
      ctx.globalCompositeOperation = "source-over";
      if (mood.season in DRIFTS && !mood.rain && !mood.snow) this.drift(ctx, screen, mood.season, now, tops);
    }
    if (mood.rain) this.rain(ctx, screen, mood.rain, now, tops);
    if (mood.snow) this.snow(ctx, screen, mood.snow, now, tops);
    if (mood.fog) this.mist(ctx, screen, mood.fog, now), moves = true;
    ctx.globalAlpha = 1;
    return moves;
  }

  /** A speck `size` px of the canvas wide; one smaller than a px is a px, less seen. */
  private speck(ctx: Ctx, x: number, y: number, w: number, h: number, alpha: number): void {
    if (this.pixel) {
      // no half tones there: from far, fewer of them
      if (alpha < 0.4) return;
      ctx.globalAlpha = 1;
      return ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    }
    ctx.globalAlpha = alpha * Math.max(0.35, Math.min(1, w)) * Math.max(0.5, Math.min(1, h));
    ctx.fillRect(x, y, Math.max(1, w), Math.max(1, h));
  }

  private drift(ctx: Ctx, screen: SceneScreen, season: number, now: number, tops: Tops | null): void {
    const f = DRIFTS[season], size = f.size * screen.zoom;
    fall(f, screen, this.land, tops, now, 1, (high, h) => Math.sin(high / 22 + h * 40) * 11, (x, y, h, alpha, down, i) => {
      ctx.fillStyle = f.colors[i % f.colors.length];
      // it turns as it falls, and lies flat
      this.speck(ctx, x, y, size, down ? size * 0.5 : Math.abs(Math.sin(now / 260 + h * 60)) * size * 0.7, alpha * (1 - down));
    });
  }

  private snow(ctx: Ctx, screen: SceneScreen, force: number, now: number, tops: Tops | null): void {
    ctx.fillStyle = "#ffffff";
    fall(SNOW, screen, this.land, tops, now, force, (high, h) => Math.sin(high / 30 + h * 40) * 7, (x, y, h, alpha, down) => {
      const size = (1.7 + h * h * 2.6) * screen.zoom;
      this.speck(ctx, x, y, size, down ? size * 0.6 : size, 0.9 * alpha * (1 - down));
    });
  }

  private rain(ctx: Ctx, screen: SceneScreen, force: number, now: number, tops: Tops | null): void {
    cover(ctx, screen, "#24364a", force * 0.1);
    const { zoom } = screen, { pixel } = this;
    ctx.fillStyle = ctx.strokeStyle = pixel ? WATER : "rgb(205,225,245)";
    ctx.beginPath();
    fall(RAIN, screen, this.land, tops, now, force, (high) => high * SLANT, (x, y, h, alpha, down) => {
      if (down) {
        // it breaks where it lands: two drops fly aside
        const wide = (1 + 3.5 * down) * zoom, up = 5 * down * (1 - down) * 2.4 * zoom;
        for (const side of [-1, 1]) this.speck(ctx, x + side * wide, y - up, zoom, zoom, 0.6 * (1 - down * 0.6));
        return;
      }
      const long = (6 + h * 5) * zoom;
      if (!pixel) return ctx.moveTo(x, y), ctx.lineTo(x + long * SLANT, y - long);
      const X = Math.round(x), Y = Math.round(y), half = Math.max(1, Math.round(long / 2));
      if (alpha < 0.4) return;
      ctx.globalAlpha = 1;
      ctx.fillRect(X, Y - half, 1, half);
      ctx.fillRect(X + Math.round(long * SLANT), Y - 2 * half, 1, half);
    });
    if (pixel) return;
    ctx.globalAlpha = 0.6 * Math.max(0.5, Math.min(1, zoom));
    ctx.lineWidth = Math.max(0.9, 0.75 * zoom);
    ctx.stroke();
  }

  /** Banks of mist that come, drift slowly over the land and go, the land seen between them. */
  private mist(ctx: Ctx, screen: SceneScreen, force: number, now: number): void {
    cover(ctx, screen, "#e8eef2", force * 0.08);
    this.puff ??= puff();
    const wide = BANK.wide * screen.zoom, smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    for (const [cx, cy] of screen.eachSquare(LAND_SIDE, 1)) {
      for (let i = 0; i < BANK.many; i++) {
        const turns = now / BANK.long + chance(cx, cy, i + 201), turn = Math.floor(turns), part = turns - turn;
        const x = (cx + chance(cx + turn, cy, i + 203)) * LAND_SIDE, y = (cy + chance(cx, cy + turn, i + 205)) * LAND_SIDE;
        const px = screen.x(x, y) + (part - 0.5) * BANK.drift * screen.zoom, py = screen.y(x, y, this.land.level(Math.floor(x), Math.floor(y)));
        if (px < -wide || py < -wide || px > screen.w + wide || py > screen.h + wide) continue;
        ctx.globalAlpha = Math.min(1, force) * 0.24 * Math.sin(part * Math.PI);
        ctx.drawImage(this.puff, px - wide / 2, py - wide / 4, wide, wide / 2);
      }
    }
    ctx.imageSmoothingEnabled = smooth;
  }
}

function puff(): OffscreenCanvas {
  const made = new OffscreenCanvas(128, 64), c = made.getContext("2d")!, g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(240,244,247,1)");
  g.addColorStop(1, "rgba(240,244,247,0)");
  c.scale(1, 0.5);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return made;
}

function cover(ctx: Ctx, screen: SceneScreen, color: string, alpha: number): void {
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, screen.w, screen.h);
  ctx.globalAlpha = 1;
}

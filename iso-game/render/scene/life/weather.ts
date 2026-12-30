/**
 * The weather and the season over the picture: rain, snow, mist, the colour of the season and what
 * falls with it. Light on purpose: the ground stays easy to read.
 */
import type { SceneMood } from "@iso-game/protocol/scene.ts";
import type { SceneScreen } from "../camera/screen.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

/** Spring, summer, autumn, winter: a soft light over the land, as the 3D tints its ground. */
const SEASON: [color: string, alpha: number][] = [["#b6e86a", 0.14], ["#ffd27a", 0.1], ["#e8892c", 0.3], ["#a8c8f0", 0.3]];
/** What drifts down in a season: petals in spring, leaves in autumn. */
const FALLING: Record<number, { colors: string[]; every: number; size: number }> = {
  0: { colors: ["#ffd3e0", "#ffffff"], every: 60000, size: 3 },
  2: { colors: ["#d9822b", "#b5541f", "#e0b23c"], every: 30000, size: 5 },
};

export class Weather {
  private puff?: OffscreenCanvas;

  /** Draws it; true when something moves. */
  draw(ctx: Ctx, screen: SceneScreen, mood: SceneMood, now: number): boolean {
    let moves = false;
    if (mood.season !== undefined) {
      const [color, alpha] = SEASON[mood.season];
      ctx.globalCompositeOperation = "soft-light";
      cover(ctx, screen, color, alpha);
      ctx.globalCompositeOperation = "source-over";
      const falls = FALLING[mood.season];
      if (falls && !mood.rain && !mood.snow) this.falling(ctx, screen, falls, now), moves = true;
    }
    if (mood.rain) this.rain(ctx, screen, mood.rain, now), moves = true;
    if (mood.snow) this.snow(ctx, screen, mood.snow, now), moves = true;
    if (mood.fog) this.mist(ctx, screen, mood.fog, now), moves = true;
    return moves;
  }

  private falling(ctx: Ctx, screen: SceneScreen, f: { colors: string[]; every: number; size: number }, now: number): void {
    const n = Math.round(screen.w * screen.h / f.every);
    for (let i = 0; i < n; i++) {
      const [a, b, speed] = drop(i), y = (b * screen.h + now * (0.025 + speed * 0.03)) % screen.h;
      const x = (a * screen.w + Math.sin(now / 700 + i * 2) * 24 + now * 0.012 + screen.w) % screen.w;
      ctx.fillStyle = f.colors[i % f.colors.length];
      // it turns as it falls
      ctx.fillRect(x, y, f.size, Math.max(1, Math.abs(Math.sin(now / 260 + i)) * f.size * 0.7));
    }
  }

  private rain(ctx: Ctx, screen: SceneScreen, force: number, now: number): void {
    cover(ctx, screen, "#24364a", force * 0.1);
    const n = Math.round(screen.w * screen.h / 6500 * force);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const [a, b, speed] = drop(i), y = (b * screen.h + now * (0.9 + speed * 0.5)) % (screen.h + 40) - 20;
      const x = (a * screen.w + screen.w - y * 0.18) % screen.w, long = 12 + speed * 9;
      ctx.moveTo(x, y);
      ctx.lineTo(x - long * 0.18, y + long);
    }
    ctx.strokeStyle = "rgba(205,225,245,.45)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  private snow(ctx: Ctx, screen: SceneScreen, force: number, now: number): void {
    const n = Math.round(screen.w * screen.h / 7500 * force);
    ctx.fillStyle = "rgba(255,255,255,.85)";
    for (let i = 0; i < n; i++) {
      const [a, b, speed] = drop(i), size = 2 + Math.round(speed * 2);
      const y = (b * screen.h + now * (0.05 + speed * 0.06)) % screen.h;
      ctx.fillRect((a * screen.w + Math.sin(now / 900 + i) * 14 + screen.w) % screen.w, y, size, size);
    }
  }

  /** Banks of mist drifting slowly, the land seen between them. */
  private mist(ctx: Ctx, screen: SceneScreen, force: number, now: number): void {
    cover(ctx, screen, "#e8eef2", force * 0.08);
    if (!this.puff) {
      this.puff = new OffscreenCanvas(128, 64);
      const c = this.puff.getContext("2d")!, g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "rgba(240,244,247,1)");
      g.addColorStop(1, "rgba(240,244,247,0)");
      c.scale(1, 0.5);
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }
    const wide = 520, n = Math.ceil(screen.w * screen.h / 110000) + 2;
    ctx.globalAlpha = Math.min(1, force) * 0.22;
    for (let i = 0; i < n; i++) {
      const [a, b, speed] = drop(i + 3), x = (a * (screen.w + wide) + now * (0.006 + speed * 0.01)) % (screen.w + wide) - wide;
      ctx.drawImage(this.puff, x, b * screen.h - wide / 4, wide, wide / 2);
    }
    ctx.globalAlpha = 1;
  }
}

function cover(ctx: Ctx, screen: SceneScreen, color: string, alpha: number): void {
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, screen.w, screen.h);
  ctx.globalAlpha = 1;
}

/** Three fixed numbers 0..1 for drop `i`: the same drop falls at the same place in every picture. */
const drop = (i: number): [number, number, number] => [i * 0.6180339 % 1, i * 0.7548777 % 1, i * 0.5698403 % 1];

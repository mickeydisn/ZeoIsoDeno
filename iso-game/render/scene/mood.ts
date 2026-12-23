/**
 * The hour and the weather over the finished picture. The night is a small picture of the light (one px for LOW px of the
 * canvas): dark blue, the lamps added in it, then multiplied over the scene, so a lit wall keeps its colours.
 */
import { Weather } from "./weather.ts";
import type { Explored, SceneMood } from "@iso-game/protocol/scene.ts";
import type { SceneLand } from "./land.ts";
import type { Glow } from "./spritePass.ts";
import type { SceneScreen } from "./screen.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

const LOW = 6;
/** The same for the clouds over the unknown map, and their colour. */
const HAZE = 12, CLOUD = "rgba(38, 50, 62, .93)";
/** Colour the scene is multiplied by at full night */
const NIGHT = [132, 152, 208];
const LAMP = "#ffc27a";

export class MoodPass {
  private light = new OffscreenCanvas(1, 1);
  private spots = new Map<string, OffscreenCanvas>();
  private clouds = new OffscreenCanvas(1, 1);
  moving = false;
  private weather = new Weather();

  constructor(private land: SceneLand) {}

  /** `glows`: what shines by itself keeps its colours. */
  draw(ctx: Ctx, screen: SceneScreen, mood: SceneMood, now: number, glows: readonly Glow[] = []): void {
    this.moving = false;
    if (mood.explored) this.unknown(ctx, screen, mood.explored);
    if (mood.night > 0.01) this.night(ctx, screen, mood, glows);
    if (mood.dusk && mood.dusk.strength > 0.01) {
      ctx.globalCompositeOperation = "soft-light";
      cover(ctx, screen, mood.dusk.color, mood.dusk.strength);
      ctx.globalCompositeOperation = "source-over";
    }
    this.moving = this.weather.draw(ctx, screen, mood, now);
  }

  /** Clouds with soft edges over the areas not explored: a small picture, the known areas taken out of it. */
  private unknown(ctx: Ctx, screen: SceneScreen, e: Explored): void {
    const w = Math.ceil(screen.w / HAZE), h = Math.ceil(screen.h / HAZE), z = screen.view.z;
    if (this.clouds.width !== w || this.clouds.height !== h) this.clouds = new OffscreenCanvas(w, h);
    const c = this.clouds.getContext("2d")!, known = new Path2D();
    for (let i = 0; i < e.areas.length; i++) {
      if (e.areas[i] !== "1") continue;
      const x = (e.cx + Math.floor(i / e.n)) * e.size, y = (e.cy + i % e.n) * e.size;
      [[x, y], [x + e.size, y], [x + e.size, y + e.size], [x, y + e.size]].forEach(([a, b], k) => {
        const [px, py] = screen.at(a, b, z);
        if (k) known.lineTo(px / HAZE, py / HAZE);
        else known.moveTo(px / HAZE, py / HAZE);
      });
      known.closePath();
    }
    c.globalCompositeOperation = "source-over";
    c.filter = "none";
    c.fillStyle = CLOUD;
    c.clearRect(0, 0, w, h);
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = "destination-out";
    c.filter = `blur(${Math.max(1, 40 * screen.zoom / HAZE)}px)`;
    c.fill(known);
    ctx.drawImage(this.clouds, 0, 0, w * HAZE, h * HAZE);
  }

  private night(ctx: Ctx, screen: SceneScreen, mood: SceneMood, glows: readonly Glow[]): void {
    const w = Math.ceil(screen.w / LOW), h = Math.ceil(screen.h / LOW);
    if (this.light.width !== w || this.light.height !== h) this.light = new OffscreenCanvas(w, h);
    const l = this.light.getContext("2d")!, [r, g, b] = NIGHT.map((c) => Math.round(255 + (c - 255) * Math.min(1, mood.night)));
    l.globalCompositeOperation = "source-over";
    l.globalAlpha = 1;
    l.fillStyle = `rgb(${r},${g},${b})`;
    l.fillRect(0, 0, w, h);
    l.globalCompositeOperation = "lighter";
    l.globalAlpha = Math.min(1, mood.night);
    for (const lamp of mood.lights) {
      const z = this.land.level(Math.floor(lamp.x), Math.floor(lamp.y)), [x, y] = screen.at(lamp.x, lamp.y, z);
      const rx = lamp.r * 45 * screen.zoom / LOW, ry = rx * 0.7, px = x / LOW, py = (y - (lamp.up ?? 0) * screen.zoom) / LOW;
      if (px + rx < 0 || px - rx > w || py + ry < 0 || py - ry > h) continue;
      l.drawImage(this.spot(lamp.color ?? LAMP), px - rx, py - ry, 2 * rx, 2 * ry);
    }
    for (const { cell: { image, sx, sy, box }, x, y, q, alpha } of glows) {
      const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
      l.globalAlpha = Math.min(1, mood.night * alpha);
      l.drawImage(image, sx + box.x0, sy + box.y0, bw, bh, x / LOW, y / LOW, bw * q / LOW, bh * q / LOW);
    }
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(this.light, 0, 0, w * LOW, h * LOW);
    ctx.globalCompositeOperation = "source-over";
  }

  private spot(color: string): OffscreenCanvas {
    let s = this.spots.get(color);
    if (!s) {
      this.spots.set(color, s = new OffscreenCanvas(64, 64));
      const c = s.getContext("2d")!, g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, color);
      g.addColorStop(0.35, `${color}b0`);
      g.addColorStop(1, `${color}00`);
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    }
    return s;
  }
}

function cover(ctx: Ctx, screen: SceneScreen, color: string, alpha: number): void {
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, screen.w, screen.h);
  ctx.globalAlpha = 1;
}

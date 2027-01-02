/**
 * The hour and the weather over the finished picture. The night is a small picture of the light (one px for LOW px of the
 * canvas): dark blue, the lamps added in it, then multiplied over the scene, so a lit wall keeps its colours.
 * With the graphics card the lamps light the walls turned to them and throw shadows (effects/lampLight.ts).
 * In pixel art the night is not drawn here: what it is made from is held for effects/nightPass.ts.
 */
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { Weather } from "../life/weather.ts";
import { chance } from "../life/fireflies.ts";
import type { Explored, SceneLight, SceneMood } from "@iso-game/protocol/scene.ts";
import type { SceneLand } from "../ground/land.ts";
import type { Glow } from "../spritePass.ts";
import type { SceneScreen } from "../camera/screen.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import { DARK } from "@iso-engine/asset/pixelNight.ts";
import { type Faces, leadOf, type Tops } from "./lightFaces.ts";
import type { Lamp, SoftLamps } from "../effects/lampLight.ts";
import type { NightLight } from "../effects/nightPass.ts";

type Ctx = OffscreenCanvasRenderingContext2D;
/** Lamps shine wide and not too bright: the shadows of the trees show in their light. */
const SPREAD = 1.4;

/** Px of the canvas for one of the picture of the light, when the lamps are plain circles. */
const LOW = 6;
/** The same for the clouds over the unknown map (px at zoom 1), the px kept around them, and their colour. */
const HAZE = 24, EDGE = 8, CLOUD = "rgba(38, 50, 62, .93)";
/** Colour the scene is multiplied by at full night */
const NIGHT = DARK.map((c) => Math.round(c * 255));
const LAMP = "#ffc27a";
/** Of a plain circle of light over the dark: its heart stays under daylight. */
const LAMP_MOST = 0.65;
/** On the card the light dies out softly; wider circles left no dark between the lamps. */
const ON_CARD = 2.4;
/** The light of a lamp goes so many times further than told, at most (pixel art). */
export const LAMP_WIDE = 2.5;

type Coloured = Lamp & { color: string };

/** Open fires breathe: steps a second, the part their reach and their strength move by, the zoom it shows from. */
export const FLICKER = { fps: 6, radius: 0.06, light: 0.07, zoom: 0.7 };
/** The colour of the fires in the rules (brazier, basin, small fire); a campfire has none and is known by its flames. */
const FIRE = "#ff8a3c";

/** Is this lamp an open fire? `flames`: where the flames of the picture burn (tiles). */
export const isFire = ({ x, y, color, fire }: SceneLight, flames: readonly { x: number; y: number }[]): boolean =>
  fire !== undefined || color === FIRE || flames.some((f) => Math.abs(f.x - x) < 0.6 && Math.abs(f.y - y) < 0.6);

/** What its reach and its strength are multiplied by at the step of `now` (ms): each fire in its own way. */
export function flickerOf(x: number, y: number, now: number): { radius: number; light: number } {
  const step = Math.floor(now / 1000 * FLICKER.fps), i = Math.round(x * 4), j = Math.round(y * 4);
  return { radius: 1 + FLICKER.radius * (chance(i, j, step) * 2 - 1), light: 1 - FLICKER.light * chance(i, j, step + 7919) };
}

/** The part of the lit windows at these hours of the light (0..24): the evening, then fewer and fewer; none by day. */
const WINDOWS_AT = [[0, .4], [1, .15], [4, .15], [5, .3], [7, .2], [8, 0], [17, 0], [19, .5], [20, .8], [22, .8], [23, .65], [24, .4]] as const;

export function windowShare(hour: number): number {
  const i = Math.max(1, WINDOWS_AT.findIndex(([at]) => at >= hour)), [a, from] = WINDOWS_AT[i - 1], [b, to] = WINDOWS_AT[i];
  return from + (to - from) * Math.min(1, Math.max(0, (hour - a) / (b - a)));
}

export class MoodPass {
  /** The light of the last night drawn: its dark is `darkOf(night)`, a lamp is brighter. */
  light = new OffscreenCanvas(1, 1);
  /** Px of the canvas for one of `light`. */
  low = LOW;
  /** Px of the canvas before the first one of `light`: its px keep their place on the land. */
  lead: [number, number] = [0, 0];
  /** The lamps on the card; null: plain circles. */
  soft: SoftLamps | null = null;
  private spots = new Map<string, OffscreenCanvas>();
  private clouds = new OffscreenCanvas(1, 1);
  private cloudsOf = "";
  moving = false;
  /** The fires may breathe in this picture (near enough, effects whole, moves wanted). */
  flicker = false;
  /** Where flames burn in this picture. */
  flames: readonly { x: number; y: number }[] = [];
  /** When the next step of a fire on the screen is due (ms); Infinity: none breathes. */
  wakeAt = Infinity;
  private now = 0;
  /** Pixel art: the night is left to its own pass. */
  pixel = false;
  /** Pixel art: the night of the last picture drawn; null: day. */
  held: NightLight | null = null;
  readonly weather: Weather;

  constructor(private land: SceneLand) {
    this.weather = new Weather(land);
  }

  /** `glows`: what shines by itself keeps its colours. `faces`: what the lamps light. `tops`: what hides the snow and the rain. */
  draw(ctx: Ctx, screen: SceneScreen, mood: SceneMood, now: number, glows: readonly Glow[] = [], faces: Faces | null = null, tops: Tops | null = null): void {
    this.moving = false;
    this.held = null;
    this.now = now;
    this.wakeAt = Infinity;
    if (mood.explored) this.unknown(ctx, screen, mood.explored);
    if (mood.night > 0.01) {
      if (this.pixel) this.held = this.hold(screen, mood, glows, faces);
      else this.night(ctx, screen, mood, glows, faces);
    }
    if (mood.dusk && mood.dusk.strength > 0.01) {
      ctx.globalCompositeOperation = "soft-light";
      cover(ctx, screen, mood.dusk.color, mood.dusk.strength);
      ctx.globalCompositeOperation = "source-over";
    }
    this.moving = this.weather.draw(ctx, screen, mood, now, tops);
  }

  /**
   * Clouds with soft edges over the areas not explored: one small picture of the whole explored map (a blur at each
   * picture cost more than all the sprites), made again only when an area is found.
   */
  private unknown(ctx: Ctx, screen: SceneScreen, e: Explored): void {
    const key = `${e.cx},${e.cy},${e.n},${e.size},${e.areas}`;
    if (key !== this.cloudsOf) this.cloudsOf = key, this.makeClouds(e);
    if (allKnown(screen, e)) return;
    const x = e.cx * e.size, y = e.cy * e.size, side = e.n * e.size, { clouds } = this, q = screen.zoom * HAZE;
    const left = screen.x(x, y + side) - EDGE * q, top = screen.y(x + side, y + side, screen.view.z) - EDGE * q;
    const right = left + clouds.width * q, bottom = top + clouds.height * q;
    const soft = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(clouds, left, top, right - left, bottom - top);
    ctx.imageSmoothingEnabled = soft;
    // all is unknown around it
    ctx.fillStyle = CLOUD;
    const x0 = Math.max(0, left), x1 = Math.min(screen.w, right);
    if (top > 0) ctx.fillRect(0, 0, screen.w, Math.min(top, screen.h));
    if (bottom < screen.h) ctx.fillRect(0, Math.max(0, bottom), screen.w, screen.h);
    const y0 = Math.max(0, top), tall = Math.min(screen.h, bottom) - y0;
    if (x0 > 0 && tall > 0) ctx.fillRect(0, y0, Math.min(x0, screen.w), tall);
    if (x1 < screen.w && tall > 0) ctx.fillRect(Math.max(0, x1), y0, screen.w, tall);
  }

  private makeClouds(e: Explored): void {
    const w = Math.ceil(2 * e.n * e.size * SX / HAZE) + 2 * EDGE, h = Math.ceil(2 * e.n * e.size * SY / HAZE) + 2 * EDGE;
    this.clouds = new OffscreenCanvas(w, h);
    const c = this.clouds.getContext("2d")!, known = new Path2D();
    const at = (i: number, j: number): [number, number] => [EDGE + (i - j + e.n) * e.size * SX / HAZE, EDGE + (2 * e.n - i - j) * e.size * SY / HAZE];
    for (let k = 0; k < e.areas.length; k++) {
      if (e.areas[k] !== "1") continue;
      const i = Math.floor(k / e.n), j = k % e.n;
      known.moveTo(...at(i, j));
      for (const [a, b] of [[i + 1, j], [i + 1, j + 1], [i, j + 1]]) known.lineTo(...at(a, b));
      known.closePath();
    }
    c.fillStyle = CLOUD;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = "destination-out";
    c.filter = `blur(${40 / HAZE}px)`;
    c.fill(known);
  }

  private night(ctx: Ctx, screen: SceneScreen, mood: SceneMood, glows: readonly Glow[], faces: Faces | null): void {
    const dark = darkOf(mood.night), onCard = !!faces && !!this.soft?.draw(
      { ox: screen.ox, oy: screen.oy, zoom: screen.zoom, lamps: this.lamps(screen, mood, ON_CARD, 0.6) }, faces,
      { dark: dark.map((c) => c / 255) as [number, number, number], strength: Math.min(1, mood.night) },
    );
    const low = this.low = onCard ? faces.px : LOW, w = onCard ? faces.w : Math.ceil((screen.w + low - 1) / low), h = onCard ? faces.h : Math.ceil((screen.h + low - 1) / low);
    const [X, Y] = this.lead = onCard ? faces.lead : [leadOf(screen.ox, low), leadOf(screen.oy, low)];
    if (this.light.width !== w || this.light.height !== h) this.light = new OffscreenCanvas(w, h);
    const l = this.light.getContext("2d")!;
    l.globalCompositeOperation = "source-over";
    l.globalAlpha = 1;
    if (onCard) l.drawImage(this.soft!.canvas, 0, 0);
    else {
      l.fillStyle = `rgb(${dark})`;
      l.fillRect(0, 0, w, h);
    }
    // the strongest lamp, not their sum, and held under daylight
    l.globalCompositeOperation = "lighten";
    l.globalAlpha = Math.min(1, mood.night) * LAMP_MOST;
    for (const { x, y, rx, ry, color } of onCard ? [] : this.lamps(screen, mood, 1, 0.7)) l.drawImage(this.spot(color), (x + X - rx) / low, (y + Y - ry) / low, 2 * rx / low, 2 * ry / low);
    l.globalCompositeOperation = "lighter";
    for (const { cell: { image, sx, sy, box, scale: s = 1 }, x, y, q, alpha } of glows) {
      const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
      l.globalAlpha = Math.min(1, mood.night * alpha);
      l.drawImage(image, (sx + box.x0) * s, (sy + box.y0) * s, bw * s, bh * s, (x + X) / low, (y + Y) / low, bw * q / low, bh * q / low);
    }
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(this.light, -X, -Y, w * low, h * low);
    ctx.globalCompositeOperation = "source-over";
  }

  /** What the night of pixel art is made from: its lamps, and a copy of what shines (its list is filled anew). */
  private hold(screen: SceneScreen, mood: SceneMood, glows: readonly Glow[], faces: Faces | null): NightLight {
    return { night: mood.night, ox: screen.ox, oy: screen.oy, zoom: screen.zoom, lamps: this.lamps(screen, mood, LAMP_WIDE, 0.5), faces, glows: glows.slice() };
  }

  /** The lamps on the screen as circles lying on the ground, `wide` times larger than told, `squash` times less high than wide. */
  private lamps(screen: SceneScreen, mood: SceneMood, wide: number, squash: number) {
    return mood.lights.flatMap((lamp): Coloured[] => {
      if (lamp.beam) return this.beam(screen, lamp, lamp.beam);
      const z = this.land.level(Math.floor(lamp.x), Math.floor(lamp.y)), [x, ground] = screen.at(lamp.x, lamp.y, z), y = ground - (lamp.up ?? 0) * screen.zoom;
      let rx = lamp.r * 45 * SPREAD * wide * screen.zoom, rgb = rgbOf(lamp.color ?? LAMP);
      const color = lamp.color ?? LAMP;
      if (x + rx < 0 || x - rx > screen.w || y + rx * squash < 0 || y - rx * squash > screen.h) return [];
      if (this.flicker && isFire(lamp, this.flames)) {
        // all the lights of one hearth breathe together
        const by = flickerOf(lamp.fire ?? lamp.x, lamp.fire === undefined ? lamp.y : 0, this.now);
        rx *= by.radius, rgb = [rgb[0] * by.light, rgb[1] * by.light, rgb[2] * by.light];
        this.wakeAt = (Math.floor(this.now / 1000 * FLICKER.fps) + 1) * 1000 / FLICKER.fps;
      }
      return [{ x, y, rx, ry: rx * squash, at: [lamp.x, lamp.y, z + (lamp.up ?? 0) / LEVEL_PX] as const, r: rx / (SX * Math.SQRT2 * screen.zoom), color, rgb }];
    });
  }

  /** A light that shines one way: the box it may light on the screen; without the card, a pool on the ground before it. */
  private beam(screen: SceneScreen, { x, y, r, z = 0, color = LAMP }: SceneLight, { dx, dy, spread }: NonNullable<SceneLight["beam"]>): Coloured[] {
    const low = this.land.level(Math.floor(x), Math.floor(y)), wide = 0.5 + r * spread, ex = x + dx * r, ey = y + dy * r;
    const seen = [screen.at(x, y, z), screen.at(x, y, low), screen.at(ex - dy * wide, ey + dx * wide, low), screen.at(ex + dy * wide, ey - dx * wide, low)];
    const xs = seen.map((p) => p[0]), ys = seen.map((p) => p[1]), edge = 20 * screen.zoom;
    const box = [Math.min(...xs) - edge, Math.min(...ys) - edge, Math.max(...xs) + edge, Math.max(...ys) + edge] as const;
    if (box[2] < 0 || box[0] > screen.w || box[3] < 0 || box[1] > screen.h) return [];
    const [px, py] = screen.at(x + dx * r * 0.4, y + dy * r * 0.4, low), rx = r * 0.35 * SX * Math.SQRT2 * screen.zoom;
    return [{ x: px, y: py, rx, ry: rx / 2, at: [x, y, z], r, color, rgb: rgbOf(color), beam: { dx, dy, spread, low, box } }];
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

/** Px at zoom 1 the soft edge of the clouds goes over a known area. */
const SOFT_EDGE = 140;

/** Is no cloud on the screen, its soft edge neither? Then the picture of the clouds, as large as the canvas, is not drawn. */
export function allKnown(screen: SceneScreen, e: Explored): boolean {
  const soft = SOFT_EDGE * screen.zoom, { z } = screen.view, x0 = e.cx * e.size, y0 = e.cy * e.size, side = e.n * e.size;
  // the map of the known areas is a diamond: the four corners of the screen must be in it
  const flat = (sx: number, sy: number): [number, number] => {
    const a = (sx - screen.x(0, 0)) / (SX * screen.zoom), b = (screen.y(0, 0, z) - sy) / (SY * screen.zoom);
    return [(a + b) / 2, (b - a) / 2];
  };
  const corners = [flat(-soft, -soft), flat(screen.w + soft, -soft), flat(-soft, screen.h + soft), flat(screen.w + soft, screen.h + soft)];
  if (corners.some(([x, y]) => x < x0 || y < y0 || x > x0 + side || y > y0 + side)) return false;
  for (let k = 0; k < e.areas.length; k++) {
    if (e.areas[k] === "1") continue;
    const x = x0 + Math.floor(k / e.n) * e.size, y = y0 + k % e.n * e.size;
    if (screen.x(x + e.size, y) > -soft && screen.x(x, y + e.size) < screen.w + soft && screen.y(x, y, z) > -soft && screen.y(x + e.size, y + e.size, z) < screen.h + soft) return false;
  }
  return true;
}

/** Of a "#rrggbb", 0..1 each. */
const rgbOf = (color: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255) as [number, number, number];

/** What the scene is multiplied by, 0..255 each. */
export const darkOf = (night: number): number[] => NIGHT.map((c) => Math.round(255 + (c - 255) * Math.min(1, night)));

function cover(ctx: Ctx, screen: SceneScreen, color: string, alpha: number): void {
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, screen.w, screen.h);
  ctx.globalAlpha = 1;
}

/**
 * The vector drawing of one tile of ground: its top, its two walls, and the piece lying on it (road, belt, rail,
 * field). Flat colours, the same light as the 2D game (@iso-engine/iso/isomer.ts). Drawn in px at zoom 1 from the
 * origin given by the caller's transform; +y goes down.
 */
import { Color } from "@iso-engine/iso/color.ts";
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import { JOIN, type SceneDir, type SceneGround } from "@iso-game/protocol/scene.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

/** What the light of isomer.ts adds to the lightness of a colour: on the top, on the SE wall, on the SW wall. */
const LIGHT = { top: 0.1844, se: 0.0615, sw: -0.1229 };

const shades = new Map<number, [string, string, string]>();
/** The three colours of a tile. */
export function tileShades(rgb: number): [string, string, string] {
  let s = shades.get(rgb);
  if (!s) {
    const base = new Color(rgb >> 16, rgb >> 8 & 255, rgb & 255);
    const css = (light: number) => {
      const c = base.lighten(light);
      return `rgb(${c.r},${c.g},${c.b})`;
    };
    if (shades.size > 20000) shades.clear();
    shades.set(rgb, s = [css(LIGHT.top), css(LIGHT.se), css(LIGHT.sw)]);
  }
  return s;
}

/** Fills a polygon, its edge covered too: two neighbours leave no light line between them. */
function fill(ctx: Ctx, color: string, ...p: number[]): void {
  ctx.beginPath();
  ctx.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
  ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.fill();
  ctx.stroke();
}

/** The tile whose front corner is at (px, py). `se`, `sw`: how many levels its walls go down. `ctx.lineWidth` is the caller's (a thin line). */
export function paintTile(ctx: Ctx, px: number, py: number, rgb: number, se: number, sw: number): void {
  const [top, seColor, swColor] = tileShades(rgb);
  if (se > 0) fill(ctx, seColor, px, py, px + SX, py - SY, px + SX, py - SY + se * LEVEL_PX, px, py + se * LEVEL_PX);
  if (sw > 0) fill(ctx, swColor, px, py, px - SX, py - SY, px - SX, py - SY + sw * LEVEL_PX, px, py + sw * LEVEL_PX);
  fill(ctx, top, px, py, px + SX, py - SY, px, py - 2 * SY, px - SX, py - SY);
}

/**
 * The same tile straight in device px at scale `q`, half a px larger on each side instead of an edge line: for the
 * hundreds of tiles painted again in each picture.
 */
export function paintTileFast(ctx: Ctx, px: number, py: number, q: number, rgb: number, se: number, sw: number): void {
  const [top, seColor, swColor] = tileShades(rgb), w = SX * q + 0.7, h = SY * q, down = LEVEL_PX * q;
  if (se > 0) {
    ctx.fillStyle = seColor;
    ctx.beginPath();
    ctx.moveTo(px - 0.3, py);
    ctx.lineTo(px + w, py - h);
    ctx.lineTo(px + w, py - h + se * down);
    ctx.lineTo(px - 0.3, py + se * down);
    ctx.fill();
  }
  if (sw > 0) {
    ctx.fillStyle = swColor;
    ctx.beginPath();
    ctx.moveTo(px + 0.3, py);
    ctx.lineTo(px - w, py - h);
    ctx.lineTo(px - w, py - h + sw * down);
    ctx.lineTo(px + 0.3, py + sw * down);
    ctx.fill();
  }
  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.moveTo(px, py + 0.4);
  ctx.lineTo(px + w, py - h);
  ctx.lineTo(px, py - 2 * h - 0.4);
  ctx.lineTo(px - w, py - h);
  ctx.fill();
}

const COLORS = { road: "#c8b088", belt: "#4b5563", rail: "#8a7a66", cover: "#a9825a" };
const EDGE = "rgba(40,28,20,.38)", STEEL = "#cfd6dd", TIE = "#6b4a2f";
/** Half width of a band, part of a tile. */
const HALF = { road: 0.3, belt: 0.27, rail: 0.3, cover: 0.5 };

const SIDES = [
  { bit: JOIN.NE, u: 1, v: 0 },
  { bit: JOIN.NW, u: 0, v: 1 },
  { bit: JOIN.SW, u: -1, v: 0 },
  { bit: JOIN.SE, u: 0, v: -1 },
];
const TURN: Partial<Record<SceneDir, number>> = { NE: 0, NW: Math.PI / 2, SW: Math.PI, SE: -Math.PI / 2 };

/** The piece of `g` on the tile whose front corner is at (px, py), in the plane of the ground. */
export function paintPiece(ctx: Ctx, px: number, py: number, g: SceneGround): void {
  ctx.save();
  // from here one unit is one tile, the origin its middle, +x to the NE and +y to the NW
  ctx.transform(SX, -SY, -SX, -SY, px, py - SY);
  const color = g.color ?? COLORS[g.look], half = HALF[g.look], joins = SIDES.filter((s) => (g.joins ?? 0) & s.bit);
  if (g.look === "cover") {
    ctx.fillStyle = color;
    ctx.fillRect(-0.505, -0.505, 1.01, 1.01);
    if (!g.color) furrows(ctx);
  } else if (g.look === "rail") rails(ctx, joins, color);
  else band(ctx, joins, half, color);
  if (g.look === "belt") chevrons(ctx, TURN[g.dir ?? "NE"] ?? 0);
  ctx.restore();
}

/** A square in the middle and an arm to each joined side, with a darker line along the free edges. */
function band(ctx: Ctx, joins: typeof SIDES, half: number, color: string): void {
  const line = 0.05;
  ctx.fillStyle = color;
  ctx.fillRect(-half, -half, 2 * half, 2 * half);
  for (const { u, v } of joins) {
    if (u) ctx.fillRect(u > 0 ? half - 0.01 : -0.505, -half, 0.515 - half, 2 * half);
    else ctx.fillRect(-half, v > 0 ? half - 0.01 : -0.505, 2 * half, 0.515 - half);
  }
  ctx.fillStyle = EDGE;
  for (const s of SIDES) {
    const joined = joins.includes(s);
    if (!joined) {
      if (s.u) ctx.fillRect(s.u > 0 ? half - line : -half, -half, line, 2 * half);
      else ctx.fillRect(-half, s.v > 0 ? half - line : -half, 2 * half, line);
    } else if (s.u) {
      for (const y of [-half, half - line]) ctx.fillRect(s.u > 0 ? half : -0.5, y, 0.5 - half, line);
    } else for (const x of [-half, half - line]) ctx.fillRect(x, s.v > 0 ? half : -0.5, line, 0.5 - half);
  }
}

function chevrons(ctx: Ctx, turn: number): void {
  ctx.rotate(turn);
  ctx.strokeStyle = "#f0b445";
  ctx.lineWidth = 0.06;
  ctx.beginPath();
  for (const x of [-0.22, 0.18]) {
    ctx.moveTo(x - 0.06, -0.12);
    ctx.lineTo(x + 0.06, 0);
    ctx.lineTo(x - 0.06, 0.12);
  }
  ctx.stroke();
}

function furrows(ctx: Ctx): void {
  ctx.fillStyle = "rgba(70,42,20,.35)";
  for (let i = 0; i < 4; i++) ctx.fillRect(-0.46, -0.42 + i * 0.25, 0.92, 0.1);
}

/** Two steel lines on ties: straight, or an arc between two sides of a corner. */
function rails(ctx: Ctx, joins: typeof SIDES, bed: string): void {
  const line = (path: (off: number) => void, width: number, color: string, offs: number[]) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    for (const off of offs) {
      ctx.beginPath();
      path(off);
      ctx.stroke();
    }
  };
  const lay = (path: (off: number) => void, long: number) => {
    line(path, 0.62, bed, [0]);
    ctx.setLineDash([0.09, long / 4 - 0.09]);
    line(path, 0.5, TIE, [0]);
    ctx.setLineDash([]);
    line(path, 0.06, STEEL, [-0.16, 0.16]);
  };
  const x = joins.filter((s) => s.u), y = joins.filter((s) => s.v);
  if (x.length === 1 && y.length === 1) {
    const cx = x[0].u / 2, cy = y[0].v / 2, a = Math.atan2(-cy, 0), b = Math.atan2(0, -cx);
    const from = Math.atan2(Math.sin(a), Math.cos(a)), sweep = Math.atan2(Math.sin(b - from), Math.cos(b - from));
    lay((off) => ctx.arc(cx, cy, 0.5 + off, from, from + sweep, sweep < 0), Math.PI / 4);
    return;
  }
  if (y.length) lay((off) => (ctx.moveTo(off, y.some((s) => s.v < 0) ? -0.5 : 0), ctx.lineTo(off, y.some((s) => s.v > 0) ? 0.5 : 0)), y.length / 2);
  if (x.length || !y.length) {
    const from = !y.length || x.some((s) => s.u < 0) ? -0.5 : 0, to = !y.length || x.some((s) => s.u > 0) ? 0.5 : 0;
    lay((off) => (ctx.moveTo(from, off), ctx.lineTo(to, off)), to - from);
  }
}

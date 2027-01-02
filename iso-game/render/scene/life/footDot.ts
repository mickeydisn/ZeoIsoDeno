/** The small point of light under someone's feet (`SceneSprite.dot`): one soft picture for each colour, kept. */
import { ISO_TILE_STEP_X as SX } from "@iso-engine/iso/placement.ts";
import type { Job } from "../jobs.ts";
import type { Cell } from "../sheets/sheets.ts";

/** Px of the kept picture, and the width of the point on the ground at zoom 1 (half as high). */
const W = 48, H = 24, WIDE = SX * 1.1;
/** By day it stays discreet; by night it shines by this much. */
const DAY = 0.95, NIGHT = 0.8;

const kept = new Map<string, OffscreenCanvas>();

function spot(color: string): OffscreenCanvas {
  let c = kept.get(color);
  if (c) return c;
  kept.set(color, c = new OffscreenCanvas(W, H));
  const g = c.getContext("2d")!;
  g.scale(W / 2, H / 2);
  const fade = g.createRadialGradient(1, 1, 0, 1, 1, 1);
  // a thin dark edge: the pale colours read on a pale paving by day
  fade.addColorStop(0, color), fade.addColorStop(0.6, color), fade.addColorStop(0.74, "#00000055"), fade.addColorStop(1, "#00000000");
  g.fillStyle = fade;
  g.fillRect(0, 0, 2, 2);
  return c;
}

/** Fills the job with the point about (`x`, `y`) of the canvas; gives what the night keeps lit of it. */
export function footDot(job: Job, color: string, x: number, y: number, zoom: number, alpha: number, night: number) {
  const image = spot(color), w = WIDE * zoom, h = w / 2, left = x - w / 2, top = y - h / 2;
  Object.assign(job, { image, sx: 0, sy: 0, sw: W, sh: H, dx: left, dy: top, dw: w, dh: h, alpha: alpha * DAY });
  const cell = { image, sx: 0, sy: 0, box: { x0: 0, y0: 0, x1: W, y1: H } } as unknown as Cell;
  return { cell, x: left, y: top, q: w / W, alpha: alpha * night * NIGHT };
}

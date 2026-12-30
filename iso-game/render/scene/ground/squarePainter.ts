/** Paints the picture of one square of land: its tiles, the pieces on them and, far away, its plants. */
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import { paintCartoonTile } from "./cartoonGround.ts";
import type { GroundPieces } from "./groundPieces.ts";
import { paintPiece, paintTile, paintTileFast } from "./groundPaint.ts";
import { FAR_SCALE, type Picture, PLANT_SIDE, PLANT_UP } from "./groundStore.ts";
import { LAND_SIDE, type SceneLand, tileKey } from "./land.ts";
import type { SceneScreen } from "../camera/screen.ts";

type Ctx = OffscreenCanvasRenderingContext2D;
/** Draws a sheet picture with the front corner of its tile at (px, py); false while its sheet is not loaded. */
export type PaintLabel = (ctx: Ctx, label: string, px: number, py: number) => boolean;

export class SquarePainter {
  /** The pieces the picture being painted lacks. */
  private lacks = new Set<string>();
  /** Said before each picture is painted: device px for one px of a sheet. */
  onScale?: (q: number) => void;
  private paintLabel: PaintLabel;

  constructor(private land: SceneLand, private pieces: GroundPieces, paintLabel: PaintLabel, private cartoon: boolean) {
    this.paintLabel = (ctx, label, px, py) => paintLabel(ctx, label, px, py) || (this.lacks.add(label), false);
  }

  /** `only`: just these tiles, inside their own small rectangles. */
  paint(p: Picture, only: Set<number> | null): void {
    const x0 = p.cx * LAND_SIDE, y0 = p.cy * LAND_SIDE, ctx = p.canvas.getContext("2d")!;
    this.onScale?.(p.scale / 2);
    ctx.setTransform(p.scale, 0, 0, p.scale, p.ox * p.scale, p.oy * p.scale);
    // wide enough to cover the edge shared with the next picture, half transparent in both
    ctx.lineWidth = 1.6 / p.scale;
    // a part of it only: what the rest lacked is still to come
    this.lacks = only ? new Set(p.lacks) : new Set();
    const clips = only && this.clipsOf(p, only);
    if (clips) {
      ctx.save();
      ctx.beginPath();
      for (const [x, y, w, h] of clips) ctx.rect(x, y, w, h);
      ctx.clip();
      for (const [x, y, w, h] of clips) ctx.clearRect(x, y, w, h);
    }
    for (let sum = 2 * LAND_SIDE - 2; sum >= 0; sum--) {
      for (let i = Math.max(0, sum - LAND_SIDE + 1); i <= Math.min(LAND_SIDE - 1, sum); i++) {
        const j = sum - i, z = this.land.level(x0 + i, y0 + j);
        const px = (i - j) * SX, py = -sum * SY - z * LEVEL_PX;
        if (clips && !clips.some(([x, y, w, h]) => px + SX > x && px - SX < x + w && py - 70 < y + h && py + 400 > y)) continue;
        this.tile(ctx, x0 + i, y0 + j, z, px, py, p.scale > 0.25);
      }
    }
    if (p.scale <= FAR_SCALE) this.plants(ctx, p, clips);
    if (clips) ctx.restore();
    p.lacks = this.lacks;
    this.lacks = new Set();
  }

  /** Paints one tile again over what is already drawn: a hill in front of a sprite. `ctx` is in device px. */
  paintOver(ctx: Ctx, screen: SceneScreen, x: number, y: number): void {
    const z = this.land.level(x, y), px = screen.x(x, y), py = screen.y(x, y, z);
    if (!this.cartoon && !this.pieces.at(x, y)) {
      return paintTileFast(ctx, px, py, screen.zoom, this.land.color(x, y), z - this.land.level(x, y - 1), z - this.land.level(x - 1, y));
    }
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(screen.zoom, screen.zoom);
    ctx.lineWidth = 0.6 / screen.zoom;
    this.onScale?.(screen.zoom / 2);
    this.tile(ctx, x, y, z, 0, 0);
    ctx.restore();
  }

  /** The rectangle of the picture each tile of `only` is painted again in. */
  private clipsOf(p: Picture, only: Set<number>): number[][] {
    const x0 = p.cx * LAND_SIDE, y0 = p.cy * LAND_SIDE, clips: number[][] = [];
    for (let i = 0; i < LAND_SIDE; i++) {
      for (let j = 0; j < LAND_SIDE; j++) {
        if (!only.has(tileKey(x0 + i, y0 + j))) continue;
        const x = x0 + i, y = y0 + j, z = this.land.level(x, y), py = -(i + j) * SY - z * LEVEL_PX;
        // down to the foot of its walls: the step of a path is on them
        const wall = Math.max(0, z - Math.min(this.land.level(x - 1, y), this.land.level(x, y - 1))) * LEVEL_PX;
        // with the plants: a tree is wider and higher than its tile
        const plants = p.scale <= FAR_SCALE, side = plants ? PLANT_SIDE : SX + 1, up = p.up || 2 * SY + 34;
        clips.push(wholePx(p, (i - j) * SX - side, py - up, 2 * side, up + 2 + wall));
      }
    }
    return clips;
  }

  private plants(ctx: Ctx, p: Picture, clips: number[][] | null): void {
    const x0 = p.cx * LAND_SIDE, y0 = p.cy * LAND_SIDE;
    const things = [...this.land.square(p.cx, p.cy)!.things].sort((a, b) => b.x + b.y - a.x - a.y);
    for (const t of things) {
      const x = t.x - x0, y = t.y - y0, px = (x - y) * SX, py = -(x + y) * SY - t.z * LEVEL_PX - t.up;
      if (clips && !clips.some(([x, y, w, h]) => px + PLANT_SIDE > x && px - PLANT_SIDE < x + w && py - PLANT_UP < y + h && py + 40 > y)) continue;
      this.paintLabel(ctx, t.key, px, py);
    }
  }

  private tile(ctx: Ctx, x: number, y: number, z: number, px: number, py: number, detail = true): void {
    if (this.cartoon) paintCartoonTile(ctx, this.land, this.paintLabel, x, y, z, px, py, detail);
    else paintTile(ctx, px, py, this.land.color(x, y), z - this.land.level(x, y - 1), z - this.land.level(x - 1, y));
    for (const g of this.pieces.at(x, y) ?? []) {
      if (g.label && this.paintLabel(ctx, `${g.label}_${g.dir ?? "NE"}`, px, py)) continue;
      paintPiece(ctx, px, py, g);
    }
  }
}

/** A rectangle grown to whole px of the picture: its edges would be seen else. */
function wholePx(p: Picture, x: number, y: number, w: number, h: number): number[] {
  const at = (v: number, o: number, up: number) => Math.floor((v + o) * p.scale + up) / p.scale - o;
  const x0 = at(x, p.ox, 0), y0 = at(y, p.oy, 0);
  return [x0, y0, at(x + w, p.ox, 0.999) - x0, at(y + h, p.oy, 0.999) - y0];
}

/**
 * The pieces on the belts, thousands of them: one array read straight, small copies of the pictures already at the
 * right size side by side on ONE canvas, whole px, no smoothing. Nothing is allocated per piece.
 */
import { cellAnchor, SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import { ITEM_STRIDE } from "@iso-game/protocol/scene.ts";
import type { SceneLand } from "../ground/land.ts";
import type { SceneList } from "../sceneList.ts";
import type { SceneScreen } from "../camera/screen.ts";
import type { SceneSheets } from "../sheets/sheets.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

/** Under this zoom a piece is a dot: not drawn. */
const MIN_ZOOM = 0.35;
/** Height of a belt, px at zoom 1. */
const BELT_UP = 3;
/** A piece without a picture yet is this small box, px at zoom 1. */
const BOX = 8;

interface Small {
  x: number;
  y: number;
  w: number;
  h: number;
  /** From the point of the ground to the top left. */
  ox: number;
  oy: number;
}

export class ItemPass {
  private atlas = new OffscreenCanvas(1, 1);
  private smalls: Small[] = [];
  private madeFor = "";
  drawn = 0;
  moving = false;
  /** Some piece moves off the screen: it may come on it, looked at again a few times a second. */
  away = false;

  constructor(private land: SceneLand, private sheets: SceneSheets) {}

  /** A sheet arrived: the small copies are made again. */
  sheetsLoaded(): void {
    this.madeFor = "";
  }

  draw(ctx: Ctx, screen: SceneScreen, list: SceneList, now: number): void {
    this.drawn = 0;
    this.moving = this.away = false;
    const { at, labels } = list.items;
    if (!at.length || screen.sight < MIN_ZOOM) return;
    this.make(labels, screen.zoom);
    const t = (now - list.itemsSince) / 1000, { w, h } = screen, { land, smalls, atlas } = this;
    const soft = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < at.length; i += ITEM_STRIDE) {
      const vx = at[i + 3], vy = at[i + 4], x = at[i] + vx * t, y = at[i + 1] + vy * t;
      if (vx || vy) this.away = true;
      const sx = screen.x(x, y);
      if (sx < -40 || sx > w + 40) continue;
      const sy = screen.y(x, y, land.level(Math.floor(x), Math.floor(y)));
      if (sy < -40 || sy > h + 60) continue;
      if (vx || vy) this.moving = true;
      const s = smalls[at[i + 2]];
      if (!s) continue;
      ctx.drawImage(atlas, s.x, s.y, s.w, s.h, Math.round(sx + s.ox), Math.round(sy + s.oy), s.w, s.h);
      this.drawn++;
    }
    ctx.imageSmoothingEnabled = soft;
  }

  private make(labels: string[], zoom: number): void {
    const key = `${zoom.toFixed(3)} ${labels.join()}`;
    if (key === this.madeFor) return;
    this.madeFor = key;
    const cells = labels.map((l) => this.sheets.cell(l, "NE"));
    const q = zoom / SHEET_SCALE;
    let x = 0, tall = 1;
    this.smalls = cells.map((cell) => {
      const b = cell?.box, w = Math.max(2, Math.ceil(b ? (b.x1 - b.x0) * q : BOX * zoom)), h = Math.max(2, Math.ceil(b ? (b.y1 - b.y0) * q : BOX * zoom));
      const s = { x, y: 0, w, h, ox: -w / 2, oy: -h - BELT_UP * zoom };
      if (cell && b) {
        const [ax, ay] = cellAnchor(cell.shape, 1, 1);
        // the middle of the tile, half a tile above the front corner
        s.ox = (b.x0 - ax) * q;
        s.oy = (b.y0 - ay + 32) * q - BELT_UP * zoom;
      }
      x += w + 1;
      tall = Math.max(tall, h);
      return s;
    });
    this.atlas = new OffscreenCanvas(Math.max(1, x), tall);
    const ctx = this.atlas.getContext("2d")!;
    ctx.imageSmoothingQuality = "medium";
    if (cells.some((c) => c?.scale)) ctx.imageSmoothingEnabled = false;
    this.smalls.forEach((s, i) => {
      const c = cells[i], b = c?.box;
      const k = c?.scale ?? 1;
      if (c && b) ctx.drawImage(c.image, (c.sx + b.x0) * k, (c.sy + b.y0) * k, (b.x1 - b.x0) * k, (b.y1 - b.y0) * k, s.x, 0, s.w, s.h);
      else {
        ctx.fillStyle = "#d9a441";
        ctx.fillRect(s.x, 0, s.w, s.h);
      }
    });
  }
}

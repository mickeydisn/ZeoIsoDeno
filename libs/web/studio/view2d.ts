/// <reference lib="dom" />
/**
 * A building drawn as the 2D game draws it: `placeBuilding` on a flat map (the game's code: same seed, same building).
 * Drag to move, wheel to zoom, click a cell to pick its tile.
 */
import { MapActions } from "@iso-engine/map/actions/mapActions.ts";
import { FlatSource } from "@iso-engine/map/source.ts";
import { MapStore } from "@iso-engine/map/store.ts";
import { noSync } from "@iso-engine/map/sync.ts";
import { type PlacedCell, placeBuilding } from "@iso-engine/generator/building/place.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { type AssetImages, drawSprites, type DrawView, itemSprites, paintOrder, type Sprite, spriteAt, spritesBox, tileDiamond } from "../asset/assetStack.ts";
import { h } from "../dom.ts";

export class BuildingView2d {
  readonly el: HTMLElement;
  private readonly canvas = h("canvas");
  private cells: Pick<PlacedCell, "x" | "y" | "tile">[] = [];
  private colors: string[] = [];
  private sprites: Sprite[] = [];
  private view = { x: 0, y: 0, scale: 1 };
  /** The tile outlined. */
  private marked = "";
  private frame = 0;
  private fitted = "";
  /** Drawn in place of the building while it is set (an animation), at the same zoom and place. */
  scene: ((c: CanvasRenderingContext2D, view: Readonly<DrawView>) => void) | null = null;

  constructor(private readonly images: () => AssetImages, onPick: (tile: string, at: { x: number; y: number }) => void = () => {}) {
    this.el = h("div", { class: "st-view" }, this.canvas);
    new ResizeObserver(() => (this.fit(), this.redraw())).observe(this.el);
    this.bind(onPick);
  }

  /** Grows `cfg`; returns what went wrong ("" if nothing). `key`: the view moves only when it changes. */
  show(cfg: BuildingConfig | null, o: { seed: number; grow?: number; key: string; mark?: string }): string {
    this.cells = [], this.colors = [], this.sprites = [], this.marked = o.mark ?? "";
    let error = cfg ? "" : "nothing to draw";
    if (cfg) {
      const map = new MapStore(new FlatSource(), { sync: noSync });
      const placed = placeBuilding(structuredClone(cfg), map, 0, 0, o.grow ? { grow: o.grow } : null, { seed: o.seed });
      if (!placed.ok) error = placed.error;
      else {
        new MapActions(map).doActions(placed.actions);
        this.cells = [...placed.cells].sort((a, b) => (b.x + b.y) - (a.x + a.y));
        this.cells.forEach((c, i) => {
          const tile = map.getTile(c.x, c.y);
          this.colors.push(`rgb(${tile.color.slice(0, 3).join()})`);
          this.sprites.push(...itemSprites(tile.items.map((it) => ({ key: String(it.key ?? ""), lvl: it.lvl, off: it.off })), c, i));
        });
        this.sprites = paintOrder(this.sprites);
      }
    }
    if (this.fitted !== o.key) this.fitted = o.key, this.fit();
    this.redraw();
    return error;
  }

  /** Draws a building already made, as tiles of items (generator/building/villageLayout.ts). */
  showTiles(tiles: readonly LayoutTile[], key: string, ground: (t: LayoutTile) => string = () => "#6f8456"): void {
    this.cells = [...tiles].sort((a, b) => (b.x + b.y) - (a.x + a.y)).map((t) => ({ x: t.x, y: t.y, tile: "" }));
    const at = new Map(tiles.map((t) => [`${t.x},${t.y}`, t]));
    this.colors = this.cells.map((c) => ground(at.get(`${c.x},${c.y}`)!)), this.marked = "";
    this.sprites = paintOrder(this.cells.flatMap((c, i) => itemSprites(at.get(`${c.x},${c.y}`)!.items.map((it) => ({ key: it.key, lvl: it.up, off: { x: it.ox, y: it.oy } })), c, i)));
    if (this.fitted !== key) this.fitted = key, this.fit();
    this.redraw();
  }

  redraw(): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.draw());
  }

  /** The whole building in the view. */
  private fit(): void {
    const w = this.el.clientWidth, hgt = this.el.clientHeight;
    if (!this.cells.length || !w || !hgt) return;
    const pts = this.cells.flatMap((c) => tileDiamond(c.x, c.y)), box = spritesBox(this.sprites);
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    // a sprite's cell is mostly empty above: half of what it rises is enough
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = Math.max(...ys), y0 = Math.min(...ys, box ? (box.y + Math.min(...ys)) / 2 : Infinity);
    const scale = Math.min(3, 0.86 * Math.min(w / (x1 - x0), hgt / (y1 - y0)));
    this.view = { x: w / 2 - ((x0 + x1) / 2) * scale, y: hgt / 2 - ((y0 + y1) / 2) * scale, scale };
  }

  private outline(c: CanvasRenderingContext2D, cell: { x: number; y: number }): void {
    const v = this.view;
    c.beginPath();
    tileDiamond(cell.x, cell.y).forEach((p, i) => c[i ? "lineTo" : "moveTo"](v.x + p.x * v.scale, v.y + p.y * v.scale));
    c.closePath();
  }

  private draw(): void {
    const dpr = devicePixelRatio || 1, w = this.el.clientWidth, hgt = this.el.clientHeight;
    this.canvas.width = Math.round(w * dpr), this.canvas.height = Math.round(hgt * dpr);
    const c = this.canvas.getContext("2d")!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.scene) return this.scene(c, this.view);
    this.cells.forEach((cell, i) => (this.outline(c, cell), c.fillStyle = this.colors[i], c.fill()));
    drawSprites(c, this.images(), this.sprites, this.view);
    if (!this.marked) return;
    c.strokeStyle = "#e0aa40", c.lineWidth = 2;
    for (const cell of this.cells) if (cell.tile === this.marked) this.outline(c, cell), c.stroke();
  }

  private bind(onPick: (tile: string, at: { x: number; y: number }) => void): void {
    let from: { x: number; y: number; moved: boolean } | null = null;
    const el = this.canvas;
    el.addEventListener("pointerdown", (e) => (el.setPointerCapture(e.pointerId), from = { x: e.clientX, y: e.clientY, moved: false }));
    el.addEventListener("pointermove", (e) => {
      if (!from) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (!from.moved && Math.hypot(dx, dy) < 4) return;
      this.view.x += dx, this.view.y += dy;
      from = { x: e.clientX, y: e.clientY, moved: true };
      this.redraw();
    });
    el.addEventListener("pointerup", (e) => {
      const click = from && !from.moved;
      from = null;
      if (!click) return;
      const x = e.offsetX, y = e.offsetY, hit = spriteAt(this.images(), this.sprites, this.view, x, y);
      const cell = hit ? this.cells[hit.stack] : this.cells.find((q) => {
        this.outline(el.getContext("2d")!, q);
        const dpr = devicePixelRatio || 1;
        return el.getContext("2d")!.isPointInPath(x * dpr, y * dpr);
      });
      if (cell) onPick(cell.tile, cell);
    });
    el.addEventListener("wheel", (e) => {
      e.preventDefault();
      const v = this.view, scale = Math.min(6, Math.max(0.15, v.scale * Math.exp(-e.deltaY * 0.0012))), k = scale / v.scale;
      this.view = { x: e.offsetX - (e.offsetX - v.x) * k, y: e.offsetY - (e.offsetY - v.y) * k, scale };
      this.redraw();
    }, { passive: false });
  }
}

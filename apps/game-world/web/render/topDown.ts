/// <reference lib="dom" />
/**
 * Draws what the engine sends over the map's canvas (lib/web/map/blockMap.ts hooks):
 *  - the tiles of the watched region (colour shaded by height, water,
 *    building and changed tints), over the generated blocks;
 *  - the buildings (outline, label), the cities (centre, nodes, name) and the
 *    entities (dots moving smoothly between two `entities` events).
 * All in CSS pixels, with the transform `t` of the map.
 */
import type { WorldTransform } from "../../../../libs/web/worldView.ts";
import type { ViewBuilding, ViewCity, ViewEntity } from "@iso-game/protocol/toScreen.ts";
import type { PackedRegion } from "@iso-engine/world/view.ts";
import {
  anyMoving,
  type EntityTrack,
  paintRegion,
  trackAt,
  updateTracks,
} from "@iso-engine/world/topdown.ts";

/** Which overlays are drawn. */
export interface TopDownLayers {
  buildings: boolean;
  cities: boolean;
  entities: boolean;
  changed: boolean;
}

/** The engine sends entities about every 200 ms: a move lasts that long. */
const ENTITY_MOVE_MS = 220;

export class TopDownRenderer {
  /** The engine's region is drawn only when close enough (set by the app). */
  active = false;
  region: PackedRegion | null = null;
  loaded = false;
  buildings: ViewBuilding[] = [];
  cities: ViewCity[] = [];
  layers: TopDownLayers = {
    buildings: true,
    cities: true,
    entities: true,
    changed: false,
  };

  private entities = new Map<number, ViewEntity>();
  private tracks = new Map<number, EntityTrack>();
  private image: HTMLCanvasElement | null = null;

  /** Called when the entities must be drawn again (the app's `map.requestDraw`). */
  constructor(private readonly redraw: () => void) {}

  get entityCount(): number {
    return this.entities.size;
  }

  /** A new region from the worker. */
  setRegion(
    region: PackedRegion,
    loaded: boolean,
    buildings: ViewBuilding[],
    cities: ViewCity[],
  ): void {
    this.region = region;
    this.loaded = loaded;
    this.buildings = buildings;
    this.cities = cities;
    this.paint();
  }

  /** The tint toggles changed: the region pixels are made again. */
  setLayers(layers: TopDownLayers): void {
    const retint = layers.buildings !== this.layers.buildings ||
      layers.changed !== this.layers.changed;
    this.layers = layers;
    if (retint) this.paint();
    this.redraw();
  }

  private paint(): void {
    const p = this.region;
    if (!p) return;
    const img = this.image ?? (this.image = document.createElement("canvas"));
    img.width = p.w;
    img.height = p.h;
    const px = paintRegion(p, {
      buildings: this.layers.buildings,
      changed: this.layers.changed,
    });
    img.getContext("2d")!.putImageData(new ImageData(px, p.w, p.h), 0, 0);
  }

  /** A new entity list: each one glides from where it is shown to its new place. */
  setEntities(list: ViewEntity[]): void {
    this.entities = new Map(list.map((e) => [e.id, e]));
    this.tracks = updateTracks(this.tracks, list, performance.now(), ENTITY_MOVE_MS);
    this.redraw();
  }

  clear(): void {
    this.region = null;
    this.buildings = [];
    this.cities = [];
    this.entities.clear();
    this.tracks.clear();
    this.redraw();
  }

  /** Terrain: the region's tiles, drawn one pixel per tile then scaled (sharp). */
  drawTiles(ctx: CanvasRenderingContext2D, t: WorldTransform): void {
    const p = this.region;
    if (!this.active || !p || !this.image) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const x = t.sx(p.x0), y = t.sy(p.y0);
    // A hair larger than the tiles so no seam shows between two scaled tiles.
    ctx.drawImage(this.image, x, y, p.w * t.ppt + 0.5, p.h * t.ppt + 0.5);
    ctx.restore();
  }

  /** Buildings, cities, entities. Returns true while an entity is still moving (keep drawing). */
  drawOverlays(ctx: CanvasRenderingContext2D, t: WorldTransform): boolean {
    if (!this.active) return false;
    ctx.save();
    if (this.layers.buildings) this.drawBuildings(ctx, t);
    if (this.layers.cities) this.drawCities(ctx, t);
    let moving = false;
    if (this.layers.entities) moving = this.drawEntities(ctx, t);
    ctx.restore();
    return moving;
  }

  private drawBuildings(ctx: CanvasRenderingContext2D, t: WorldTransform): void {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(255,190,60,.95)";
    ctx.font = "11px sans-serif";
    ctx.textBaseline = "top";
    for (const b of this.buildings) {
      const { x0, y0, x1, y1 } = b.bbox;
      const x = t.sx(x0), y = t.sy(y0);
      const w = (x1 - x0 + 1) * t.ppt, h = (y1 - y0 + 1) * t.ppt;
      if (x + w < 0 || y + h < 0 || x > t.w || y > t.h) continue;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      if (w >= 40 && h >= 14) this.label(ctx, b.config, x + 3, y + 2);
    }
  }

  private drawCities(ctx: CanvasRenderingContext2D, t: WorldTransform): void {
    for (const c of this.cities) {
      if (t.ppt >= 3) {
        ctx.fillStyle = "rgba(90,200,255,.9)";
        const r = Math.max(1.2, t.ppt * 0.2);
        for (const n of c.nodes) {
          ctx.beginPath();
          ctx.arc(t.sx(n.x + 0.5), t.sy(n.y + 0.5), r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      const cx = t.sx(c.x + 0.5), cy = t.sy(c.y + 0.5);
      const r = Math.max(5, t.ppt * 0.7);
      ctx.fillStyle = "rgba(255,80,80,.95)";
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.font = "bold 12px sans-serif";
      ctx.textBaseline = "top";
      this.label(ctx, c.name, cx + r + 3, cy - 6);
    }
  }

  private drawEntities(ctx: CanvasRenderingContext2D, t: WorldTransform): boolean {
    const now = performance.now();
    const r = Math.max(2.5, t.ppt * 0.3);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(0,0,0,.8)";
    ctx.fillStyle = "#fff";
    ctx.font = "10px sans-serif";
    ctx.textBaseline = "top";
    for (const tr of this.tracks.values()) {
      const p = trackAt(tr, now);
      const x = t.sx(p.x + 0.5), y = t.sy(p.y + 0.5);
      if (x < -10 || y < -10 || x > t.w + 10 || y > t.h + 10) continue;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const name = this.entities.get(tr.id)?.name;
      if (name && t.ppt >= 14) {
        this.label(ctx, name, x + r + 2, y - 5);
        ctx.fillStyle = "#fff";
      }
    }
    return anyMoving(this.tracks.values(), now);
  }

  /** Text with a dark outline, readable on any terrain. */
  private label(ctx: CanvasRenderingContext2D, s: string, x: number, y: number): void {
    ctx.save();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,0,0,.75)";
    ctx.fillStyle = "#fff";
    ctx.strokeText(s, x, y);
    ctx.fillText(s, x, y);
    ctx.restore();
  }
}

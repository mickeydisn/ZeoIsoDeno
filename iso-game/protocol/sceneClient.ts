/**
 * The page's end of the scene of game-iso2: starts the worker, sends the changes, moves the camera, and answers at once
 * where a point of the land is on the screen and what the mouse points at. It keeps a copy of the sprites for that.
 */
import { SceneCamera } from "@iso-engine/iso/camera.ts";
import { cellAnchor, SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import { type CellOutline, type LevelAt, outlineCentre, type Pickable, pickSprite, pickTile } from "@iso-engine/iso/pick.ts";
import { terrace, toScreen, type Window2D } from "@iso-engine/iso/view.ts";
import type { LandChange, SceneChange } from "./scene.ts";
import { listenToScene, type SceneListeners, sceneSender, type SceneToWorker } from "./sceneMessages.ts";
import { type Moving, placeAt } from "./sceneMotion.ts";

export interface SceneClientOptions {
  worker: Worker;
  canvas: HTMLCanvasElement;
  /** The level of a tile, from the page's own copy of the land. */
  levelAt: LevelAt;
  start?: Omit<SceneToWorker["start"], "canvas">;
  on?: Partial<SceneListeners>;
}

export interface Pointed {
  tile: { x: number; y: number } | null;
  /** The sprite pointed at (a roof hides the ground behind it), or null. */
  id: string | null;
}

export class SceneClient {
  readonly camera = new SceneCamera();
  readonly send: ReturnType<typeof sceneSender>;
  /** Resolved when the land can be drawn. */
  readonly ready: Promise<void>;
  window: Window2D = { w: 1, h: 1 };
  /** Id of the player's sprite: followed by the camera, seen through the buildings. */
  player: string | undefined;

  private sprites = new Map<string, Moving>();
  private outlines = new Map<string, CellOutline>();
  private levelAt: LevelAt;
  private viewSent = "";

  constructor(o: SceneClientOptions) {
    this.levelAt = o.start?.cartoon ? (x, y) => terrace(o.levelAt(x, y)) : o.levelAt;
    this.send = sceneSender(o.worker);
    const { promise, resolve, reject } = Promise.withResolvers<void>();
    this.ready = promise;
    listenToScene(o.worker, {
      ready: (m) => (resolve(), o.on?.ready?.(m)),
      landed: (m) => o.on?.landed?.(m),
      sheets: (m) => o.on?.sheets?.(m),
      failed: (m) => (reject(new Error(m.message)), o.on?.failed?.(m)),
      outline: (m) => (this.outlines.set(`${m.label} ${m.dir}`, m.outline), o.on?.outline?.(m)),
      stats: (m) => o.on?.stats?.(m),
      effects: (m) => o.on?.effects?.(m),
      missing: (m) => o.on?.missing?.(m),
    });
    const canvas = o.canvas.transferControlToOffscreen();
    this.send("start", { canvas, ...o.start }, [canvas]);
  }

  /** The window changed. Above 2 device px per px nothing more is seen: it only costs. */
  resize(w: number, h: number, ratio: number): void {
    this.window = { w, h };
    this.send("size", { w, h, ratio: Math.min(2, ratio) });
  }

  change(c: SceneChange, now = performance.now()): void {
    for (const id of c.drop ?? []) this.sprites.delete(id);
    for (const t of c.put ?? []) if (t.kind === "sprite") this.sprites.set(t.id, { s: t, since: now });
    this.send("scene", c);
  }
  /** Fetches the sheets of these labels before they are first drawn. */
  preload(labels: string[]): void {
    this.send("preload", { labels });
  }
  changeLand(c: LandChange): void {
    this.send("land", c);
  }

  /** Once per picture, after the changes: the camera moves and is sent when needed. */
  update(dt: number, now = performance.now()): void {
    const p = this.player === undefined ? undefined : this.sprites.get(this.player);
    if (p) {
      const at = placeAt(p, now);
      this.camera.follow(at.x + 0.5, at.y + 0.5, this.levelAt(Math.round(at.x), Math.round(at.y)));
    }
    this.camera.step(dt, this.window);
    const v = this.camera.view, key = `${v.x} ${v.y} ${v.z} ${v.zoom} ${this.player}`;
    if (key === this.viewSent) return;
    this.viewSent = key;
    this.send("view", { ...v, player: this.player });
  }

  /** Window px of a point of the land; `up`: px at zoom 1 above its ground. */
  screenOf(x: number, y: number, up = 0): { sx: number; sy: number } {
    const p = toScreen(this.camera.view, this.window, x, y, this.levelAt(Math.floor(x), Math.floor(y)));
    return { sx: p.sx, sy: p.sy - up * this.camera.view.zoom };
  }

  /** Window px of the middle of a sprite's picture (the body of a building), or null while it is not known. */
  centreOf(id: string, now = performance.now()): { sx: number; sy: number } | null {
    const m = this.sprites.get(id), outline = m && this.outlines.get(`${m.s.label} ${m.s.dir}`);
    if (!m || !outline) return null;
    const { x, y } = placeAt(m, now), { w, h } = m.s, v = this.camera.view;
    const at = toScreen(v, this.window, x, y, this.levelAt(Math.floor(x + w / 2), Math.floor(y + h / 2)) + (m.s.lift ?? 0));
    const [ax, ay] = cellAnchor(outline, w, h), [cx, cy] = outlineCentre(outline);
    return { sx: at.sx + (cx - ax) / SHEET_SCALE * v.zoom, sy: at.sy + (cy - ay) / SHEET_SCALE * v.zoom };
  }

  /** What is under a px of the window. */
  pick(sx: number, sy: number, now = performance.now()): Pointed {
    const tile = pickTile(this.camera.view, this.window, sx, sy, this.levelAt);
    const hit = pickSprite(this.camera.view, this.window, sx, sy, this.pickable(now));
    if (!hit) return { tile, id: null };
    // a hill in front of the building hides it; the ground behind the building does not
    const s = this.sprites.get(hit.id)!.s, base = this.levelAt(Math.floor(s.x + s.w / 2), Math.floor(s.y + s.h / 2));
    const hidden = tile && tile.x + tile.y < hit.depth - 0.5 && this.levelAt(tile.x, tile.y) > base + 0.3;
    return { tile, id: hidden ? null : hit.id };
  }

  private *pickable(now: number): Generator<Pickable> {
    for (const [id, m] of this.sprites) {
      const outline = this.outlines.get(`${m.s.label} ${m.s.dir}`);
      if (!outline) continue;
      const { x, y } = placeAt(m, now), { w, h } = m.s;
      yield { id, x, y, w, h, outline, z: this.levelAt(Math.floor(x + w / 2), Math.floor(y + h / 2)) + (m.s.lift ?? 0) };
    }
  }
}

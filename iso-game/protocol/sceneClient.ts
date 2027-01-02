/**
 * The page's end of the scene of game-iso2: starts the worker, sends the changes, moves the camera, and answers at once
 * where a point of the land is on the screen and what the mouse points at. It keeps a copy of the sprites for that.
 */
import { SceneCamera } from "@iso-engine/iso/camera.ts";
import { cellAnchor, SHEET_SCALE } from "@iso-engine/iso/cell.ts";
import { type CellOutline, type LevelAt, outlineCentre, type Pickable, pickSprite, pickTile } from "@iso-engine/iso/pick.ts";
import { softLevel, terrace, toScreen, type Window2D } from "@iso-engine/iso/view.ts";
import { turnedDir, turnPoint, turnRect, turnTile } from "@iso-engine/iso/turn.ts";
import type { LandChange, SceneChange } from "./scene.ts";
import { listenToScene, type PictureAt, type SceneListeners, sceneSender, type SceneToWorker } from "./sceneMessages.ts";
import { liftAt, type Moving, placeAt, sinceOf } from "./sceneMotion.ts";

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
  private paceSent = "";
  private turnSent = 0;
  private turnWait: ReturnType<typeof setTimeout> | undefined;
  /** The view starts a turn, or is done with it: what the page lays over the world hides meanwhile. */
  onTurning: (on: boolean) => void = () => {};
  /** The last picture on the screen: the worker draws a little after the camera moved, more so when it has much to draw. */
  drawn: PictureAt | null = null;
  onDrawn: () => void = () => {};

  constructor(o: SceneClientOptions) {
    this.levelAt = o.start?.cartoon ? (x, y) => terrace(o.levelAt(x, y)) : o.levelAt;
    this.send = sceneSender(o.worker);
    const { promise, resolve, reject } = Promise.withResolvers<void>();
    this.ready = promise;
    listenToScene(o.worker, {
      ready: (m) => (resolve(), o.on?.ready?.(m)),
      landed: (m) => o.on?.landed?.(m),
      sheets: (m) => o.on?.sheets?.(m),
      preloaded: (m) => o.on?.preloaded?.(m),
      grown: (m) => o.on?.grown?.(m),
      failed: (m) => (reject(new Error(m.message)), o.on?.failed?.(m)),
      // an older turn that ends while a newer one is asked for changes nothing
      turned: (m) => m.turn === this.turnSent && this.turned(),
      drawn: (m) => (this.drawn = m, this.onDrawn()),
      outline: (m) => (this.outlines.set(`${m.label} ${m.dir}`, m.outline), o.on?.outline?.(m)),
      stats: (m) => o.on?.stats?.(m),
      effects: (m) => o.on?.effects?.(m),
      missing: (m) => o.on?.missing?.(m),
    });
    const canvas = o.canvas.transferControlToOffscreen();
    this.send("start", { canvas, ...o.start }, [canvas]);
  }

  /** The window changed. Above 2 device px per px nothing more is seen: it only costs. */
  resize(w: number, h: number, ratio: number, finer = 1): void {
    this.window = { w, h };
    this.send("size", { w, h, ratio: Math.min(2, ratio), finer });
  }

  change(c: SceneChange, now = performance.now()): void {
    for (const id of c.drop ?? []) this.sprites.delete(id);
    for (const t of c.put ?? []) if (t.kind === "sprite") this.sprites.set(t.id, { s: t, since: sinceOf(t, now) });
    this.send("scene", c);
  }
  /** Pictures a second of the drawing at most; `rest`: a pause. Said when it changes only. */
  pace(fps: number, rest: boolean): void {
    const key = `${fps} ${rest}`;
    if (key !== this.paceSent) this.paceSent = key, this.send("pace", { fps, rest });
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
    const who = p && placeAt(p, now);
    if (p && who) this.camera.follow(who.x + 0.5, who.y + 0.5, softLevel(this.levelAt, who.x, who.y) + liftAt(p, now));
    this.camera.step(dt, this.window);
    // asked by the system, or by the player in the settings of the game
    const calm = !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches || !!globalThis.document?.documentElement?.classList?.contains("calm");
    const v = this.camera.view, key = `${v.x} ${v.y} ${v.z} ${v.zoom} ${v.turn} ${this.player} ${who?.x} ${who?.y} ${calm}`;
    if (key === this.viewSent) return;
    this.viewSent = key;
    if ((v.turn ?? 0) !== this.turnSent) {
      this.turnSent = v.turn ?? 0;
      if (!calm) {
        clearTimeout(this.turnWait);
        // a hidden page draws nothing and would never say it is done
        this.turnWait = setTimeout(() => this.turned(), 1500);
        this.onTurning(true);
      }
    }
    this.send("view", { ...v, player: this.player, calm, at: performance.timeOrigin + now, ...(who ? { who: { x: who.x, y: who.y } } : {}) });
  }

  private turned(): void {
    clearTimeout(this.turnWait);
    this.onTurning(false);
  }

  /** The level of the ground at a point, as who walks there stands on it. */
  groundAt(x: number, y: number): number {
    return softLevel(this.levelAt, x, y);
  }

  /** Where the camera has the land now (`drawn`: where the screen shows it). */
  get place(): PictureAt {
    const v = this.camera.view, at = toScreen(v, this.window, 0, 0, 0);
    return { x: at.sx, y: at.sy, zoom: v.zoom, turn: v.turn ?? 0 };
  }

  /** Window px of a point of the land; `up`: px at zoom 1 above its ground. */
  screenOf(x: number, y: number, up = 0): { sx: number; sy: number } {
    const p = toScreen(this.camera.view, this.window, x, y, this.levelAt(Math.floor(x), Math.floor(y)));
    return { sx: p.sx, sy: p.sy - up * this.camera.view.zoom };
  }

  /** Window px of the middle of a sprite's picture (the body of a building), or null while it is not known. */
  centreOf(id: string, now = performance.now()): { sx: number; sy: number } | null {
    const m = this.sprites.get(id), turn = this.camera.view.turn ?? 0, outline = m && this.outlines.get(`${m.s.label} ${turnedDir(turn, m.s.dir)}`);
    if (!m || !outline) return null;
    const { x, y } = placeAt(m, now), { w, h } = m.s, v = this.camera.view;
    // the corner nearest to the eye, and the footprint as it lies in the turned view
    const seen = turnRect(turn, x, y, w, h), corner = turnPoint(-turn, seen.x, seen.y);
    const at = toScreen(v, this.window, ...corner, this.levelAt(Math.floor(x + w / 2), Math.floor(y + h / 2)) + (m.s.lift ?? 0));
    const [ax, ay] = cellAnchor(outline, seen.w, seen.h), [cx, cy] = outlineCentre(outline);
    return { sx: at.sx + (cx - ax) / SHEET_SCALE * v.zoom, sy: at.sy + (cy - ay) / SHEET_SCALE * v.zoom };
  }

  /** The camera as it lies in the turned view, where the picking is done. */
  private turnedView() {
    const v = this.camera.view, turn = v.turn ?? 0, [x, y] = turnPoint(turn, v.x, v.y);
    return { turn, view: { ...v, x, y, turn: 0 } };
  }

  /** The tile of the land under a px of the window: the pictures (thousands in a town) are not looked at. */
  tileUnder(sx: number, sy: number): { x: number; y: number } | null {
    // looked for in the turned view, answered in the world
    const { turn, view } = this.turnedView();
    const seen = pickTile(view, this.window, sx, sy, (x, y) => this.levelAt(...turnTile(-turn, x, y)));
    if (!seen) return null;
    const [x, y] = turnTile(-turn, seen.x, seen.y);
    return { x, y };
  }

  /** What is under a px of the window. */
  pick(sx: number, sy: number, now = performance.now()): Pointed {
    const { turn, view } = this.turnedView(), tile = this.tileUnder(sx, sy);
    const hit = pickSprite(view, this.window, sx, sy, this.pickable(now));
    if (!hit) return { tile, id: null };
    // a hill in front of the building hides it; the ground behind the building does not
    const s = this.sprites.get(hit.id)!.s, base = this.levelAt(Math.floor(s.x + s.w / 2), Math.floor(s.y + s.h / 2));
    const [vx, vy] = tile ? turnTile(turn, tile.x, tile.y) : [0, 0];
    const hidden = tile && vx + vy < hit.depth - 0.5 && this.levelAt(tile.x, tile.y) > base + 0.3;
    return { tile, id: hidden ? null : hit.id };
  }

  private *pickable(now: number): Generator<Pickable> {
    const turn = this.camera.view.turn ?? 0;
    for (const [id, m] of this.sprites) {
      const outline = this.outlines.get(`${m.s.label} ${turnedDir(turn, m.s.dir)}`);
      if (!outline) continue;
      const { x, y } = placeAt(m, now), { w, h } = m.s;
      yield { id, ...turnRect(turn, x, y, w, h), outline, z: this.levelAt(Math.floor(x + w / 2), Math.floor(y + h / 2)) + (m.s.lift ?? 0) };
    }
  }
}

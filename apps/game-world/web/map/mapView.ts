/** The map on its canvas: drag, wheel, pinch, keys, and one drawing per frame when something changed. */
import { type Camera, fit, type Size, toScreen, toWorld, zoomAt } from "./camera.ts";
import { drawThings, drawWays, type Look, onPicture } from "./drawThings.ts";
import { picturesStamp } from "../../../../libs/web/gameUi/buildPictures.ts";
import { wheelDelta } from "../../../../libs/web/isoPointer.ts";
import { TerrainCache } from "./terrainCache.ts";
import type { Bounds, World } from "../world/model.ts";

export interface MapEvents {
  /** The pointer is over this point (tiles), at (sx, sy) px of the view; null: it left. */
  hover(at: { x: number; y: number; sx: number; sy: number } | null): void;
  click(at: { x: number; y: number }): void;
  moved(camera: Camera): void;
}

export class MapView {
  camera: Camera = { x: 0, y: 0, ppt: 8 };
  look: Look = { hidden: new Set(), highlight: "", selected: null };
  private world: World | null = null;
  private terrain: TerrainCache | null = null;
  private size: Size = { w: 1, h: 1 };
  private asked = false;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly on: MapEvents) {
    this.listen();
    new ResizeObserver(() => this.resize()).observe(canvas);
    // the pictures of the buildings load late
    onPicture(() => this.redraw());
    let stamp = picturesStamp();
    setInterval(() => picturesStamp() !== stamp && (stamp = picturesStamp(), this.redraw()), 400);
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.canvas, ratio = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    this.size = { w, h };
    this.canvas.width = Math.round(w * ratio);
    this.canvas.height = Math.round(h * ratio);
    this.redraw();
  }

  show(world: World | null): void {
    this.world = world;
    this.terrain = world && new TerrainCache(world.terrain);
    this.look.selected = null;
    this.look.highlight = "";
    if (world) this.fitTo(world.bounds);
    this.redraw();
  }

  fitTo(bounds: Bounds | undefined = this.world?.bounds): void {
    if (!bounds) return;
    this.resize();
    this.set(fit(bounds, this.size));
  }

  set(camera: Camera): void {
    this.camera = camera;
    this.on.moved(camera);
    this.redraw();
  }

  zoom(factor: number, sx = this.size.w / 2, sy = this.size.h / 2): void {
    this.set(zoomAt(this.camera, this.size, sx, sy, factor));
  }

  /** Moves the view by px of the screen. */
  pan(dx: number, dy: number): void {
    this.set({ ...this.camera, x: this.camera.x + dx / this.camera.ppt, y: this.camera.y + dy / this.camera.ppt });
  }

  screenOf(x: number, y: number) {
    return toScreen(this.camera, this.size, x, y);
  }

  redraw(): void {
    if (this.asked) return;
    this.asked = true;
    requestAnimationFrame(() => this.draw());
  }

  private draw(): void {
    this.asked = false;
    const g = this.canvas.getContext("2d")!, ratio = this.canvas.width / this.size.w;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.fillStyle = "#15170f";
    g.fillRect(0, 0, this.size.w, this.size.h);
    if (!this.world || !this.terrain) return;
    const more = this.terrain.draw(g, this.camera, this.size, !this.look.hidden.has("plants"));
    this.drawGrid(g);
    drawWays(g, this.world, this.camera, this.size, this.look);
    drawThings(g, this.world, this.camera, this.size, this.look);
    if (more) this.redraw();
  }

  private drawGrid(g: CanvasRenderingContext2D): void {
    if (this.camera.ppt < 24) return;
    const a = toWorld(this.camera, this.size, 0, 0), b = toWorld(this.camera, this.size, this.size.w, this.size.h);
    g.strokeStyle = "rgba(0, 0, 0, .14)";
    g.lineWidth = 1;
    g.beginPath();
    for (let x = Math.ceil(a.x); x < b.x; x++) {
      const sx = this.screenOf(x, 0).x;
      g.moveTo(sx, 0), g.lineTo(sx, this.size.h);
    }
    for (let y = Math.ceil(a.y); y < b.y; y++) {
      const sy = this.screenOf(0, y).y;
      g.moveTo(0, sy), g.lineTo(this.size.w, sy);
    }
    g.stroke();
  }

  private listen(): void {
    const c = this.canvas, pointers = new Map<number, { x: number; y: number }>();
    let moved = 0;
    const local = (e: MouseEvent) => {
      const r = c.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const spread = () => {
      const [a, b] = [...pointers.values()];
      return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    c.addEventListener("pointerdown", (e) => {
      if (!pointers.size) moved = 0;
      pointers.set(e.pointerId, local(e));
      c.setPointerCapture(e.pointerId);
      c.focus();
    });
    c.addEventListener("pointermove", (e) => {
      const at = local(e), was = pointers.get(e.pointerId);
      if (!was) return this.on.hover({ ...toWorld(this.camera, this.size, at.x, at.y), sx: at.x, sy: at.y });
      this.on.hover(null);
      if (pointers.size === 2) {
        const before = spread();
        pointers.set(e.pointerId, at);
        const now = spread();
        this.pan(before.x - now.x, before.y - now.y);
        if (before.d > 0) this.zoom(now.d / before.d, now.x, now.y);
        moved = Infinity;
        return;
      }
      pointers.set(e.pointerId, at);
      moved += Math.hypot(at.x - was.x, at.y - was.y);
      this.pan(was.x - at.x, was.y - at.y);
    });
    const up = (e: PointerEvent) => {
      const at = local(e);
      if (pointers.delete(e.pointerId) && e.type === "pointerup" && !pointers.size && moved < 4) this.on.click(toWorld(this.camera, this.size, at.x, at.y));
    };
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    c.addEventListener("pointerleave", () => this.on.hover(null));
    c.addEventListener("wheel", (e) => {
      e.preventDefault();
      const at = local(e), delta = wheelDelta(e);
      // a trackpad pinch comes as a wheel with ctrl, in small steps
      this.zoom(Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0018)), at.x, at.y);
    }, { passive: false });
  }
}

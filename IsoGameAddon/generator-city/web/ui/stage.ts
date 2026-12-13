/// <reference lib="dom" />
/**
 * The map canvas: tiles of the current replay step, the city graph over
 * them, pan (drag), zoom (wheel), and a click that moves the city start.
 */
import { CITY_RADIUS } from "../../../lib/engine/generator/city/sim/city.ts";
import type { SimResult } from "../../../lib/engine/generator/city/sim/run.ts";
import { buildingTypeIndex, type Frame, FrameCache, type Layers, paintFrame } from "./render.ts";
import type { CitySectionKey } from "../../../../IsoGame/map/generator/city/cityConf.ts";

export interface StageHooks {
  /** A click (not a drag) on tile (x, y). */
  onPick(x: number, y: number): void;
  /** Text about the tile under the pointer ("" when it leaves the map). */
  onHover(text: string): void;
}

function token(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export class Stage {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly off = document.createElement("canvas");
  private result: SimResult | null = null;
  private frames: FrameCache | null = null;
  private typeIndex = new Map<number, number>();
  private step = 0;
  private layers: Layers;
  /** Pixels per tile, and the tile at the canvas' top-left corner. */
  private view = { scale: 3, ox: 0, oy: 0 };
  private painted = "";
  private hover: { x: number; y: number } | null = null;
  private drag: { x: number; y: number; ox: number; oy: number; moved: boolean } | null = null;
  private colors: Record<CitySectionKey, string>;
  private raf = 0;

  constructor(private readonly canvas: HTMLCanvasElement, layers: Layers, private readonly hooks: StageHooks) {
    this.ctx = canvas.getContext("2d")!;
    this.layers = { ...layers };
    this.colors = {
      mainRoad: token("--accent", "#e2a53a"),
      crossingRoad: token("--info", "#789cd6"),
      connectRoad: token("--ok", "#8fbf6a"),
      mainBuilding: token("--danger", "#e07a68"),
    };
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement!);
    this.bindPointer();
  }

  get scale(): number {
    return this.view.scale;
  }

  setResult(result: SimResult, buildTypes: readonly string[]): void {
    const sizeChanged = !this.result || this.result.terrain.size !== result.terrain.size;
    this.result = result;
    this.frames = new FrameCache(result);
    this.typeIndex = buildingTypeIndex(result, buildTypes);
    this.painted = "";
    if (sizeChanged) this.fit();
    this.requestDraw();
  }

  setStep(step: number): void {
    this.step = step;
    this.requestDraw();
  }

  setLayers(layers: Layers): void {
    this.layers = { ...layers };
    this.painted = "";
    this.requestDraw();
  }

  /** Whole map in view. */
  fit(): void {
    if (!this.result) return;
    const w = this.canvas.clientWidth || 600, h = this.canvas.clientHeight || 400;
    const size = this.result.terrain.size;
    const scale = Math.max(0.5, Math.min(w, h) / size);
    this.view = { scale, ox: size / 2 - w / scale / 2, oy: size / 2 - h / scale / 2 };
    this.requestDraw();
  }

  /** Zoom by `factor` around canvas point (cx, cy) (centre by default). */
  zoomBy(factor: number, cx = this.canvas.clientWidth / 2, cy = this.canvas.clientHeight / 2): void {
    const v = this.view;
    const tx = v.ox + cx / v.scale, ty = v.oy + cy / v.scale;
    v.scale = Math.max(0.5, Math.min(40, v.scale * factor));
    v.ox = tx - cx / v.scale;
    v.oy = ty - cy / v.scale;
    this.requestDraw();
  }

  /** Current frame, for the tile info. */
  frame(): Frame | null {
    return this.frames?.at(this.step) ?? null;
  }

  requestDraw(): void {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.draw();
    });
  }

  private resize(): void {
    const parent = this.canvas.parentElement!;
    const dpr = devicePixelRatio || 1;
    const w = parent.clientWidth, h = parent.clientHeight;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.draw();
  }

  private tileAt(ev: { offsetX: number; offsetY: number }): { x: number; y: number } {
    return { x: Math.floor(this.view.ox + ev.offsetX / this.view.scale), y: Math.floor(this.view.oy + ev.offsetY / this.view.scale) };
  }

  private bindPointer(): void {
    const c = this.canvas;
    c.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      c.setPointerCapture(ev.pointerId);
      this.drag = { x: ev.offsetX, y: ev.offsetY, ox: this.view.ox, oy: this.view.oy, moved: false };
    });
    c.addEventListener("pointermove", (ev) => {
      const d = this.drag;
      if (d) {
        const dx = ev.offsetX - d.x, dy = ev.offsetY - d.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
        if (d.moved) {
          this.view.ox = d.ox - dx / this.view.scale;
          this.view.oy = d.oy - dy / this.view.scale;
          c.classList.add("is-panning");
          this.requestDraw();
          return;
        }
      }
      const t = this.tileAt(ev);
      if (!this.hover || this.hover.x !== t.x || this.hover.y !== t.y) {
        this.hover = t;
        this.hooks.onHover(this.describe(t.x, t.y));
        this.requestDraw();
      }
    });
    c.addEventListener("pointerup", (ev) => {
      const d = this.drag;
      this.drag = null;
      c.classList.remove("is-panning");
      if (d && !d.moved) {
        const t = this.tileAt(ev);
        const size = this.result?.terrain.size ?? 0;
        if (t.x >= 0 && t.y >= 0 && t.x < size && t.y < size) this.hooks.onPick(t.x, t.y);
      }
    });
    c.addEventListener("pointerleave", () => {
      this.hover = null;
      this.hooks.onHover("");
      this.requestDraw();
    });
    c.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      this.zoomBy(Math.exp(-ev.deltaY * 0.0015), ev.offsetX, ev.offsetY);
    }, { passive: false });
    c.addEventListener("dblclick", () => this.fit());
  }

  /** One line about tile (x, y) at the current step. */
  describe(x: number, y: number): string {
    const r = this.result, f = this.frame();
    if (!r || !f) return "";
    const size = r.terrain.size;
    if (x < 0 || y < 0 || x >= size || y >= size) return "";
    const i = y * size + x;
    const parts = [`(${x}, ${y})`];
    const base = r.terrain.lvl[i], now = f.lvl[i];
    parts.push(Math.abs(base - now) < 0.01 ? `lvl ${base}` : `lvl ${base} → ${now.toFixed(1)}`);
    if (r.terrain.water[i]) parts.push("water");
    else if (r.terrain.block[i]) parts.push("rock");
    if (f.frise[i]) parts.push("frise");
    if (f.color[i] !== -1) parts.push(`road #${f.color[i].toString(16).padStart(6, "0")}`);
    if (f.build[i]) {
      const s = r.steps.find((st) => st.building?.id === f.build[i] - 1);
      if (s?.building) parts.push(`building ${s.building.id + 1}: ${s.building.type}`);
    }
    let best: { d: number; n: SimResult["nodes"][number] } | null = null;
    for (const n of r.nodes) {
      if (n.createdAt >= this.step && n.createdAt !== 0) continue;
      const d = Math.hypot(n.x - x, n.y - y);
      if (d <= 2 && (!best || d < best.d)) best = { d, n };
    }
    if (best) parts.push(`node: power ${best.n.power} (end), ${best.n.links} links (end), step ${best.n.createdAt}`);
    return parts.join(" · ");
  }

  draw(): void {
    const { ctx, canvas, view } = this;
    const dpr = devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const r = this.result;
    if (!r || !this.frames) return;
    const size = r.terrain.size;

    // Tiles: repaint the offscreen image only when the step or the layers changed.
    const key = `${this.step}|${JSON.stringify(this.layers)}`;
    if (this.painted !== key) {
      if (this.off.width !== size) this.off.width = this.off.height = size;
      const img = new ImageData(size, size);
      paintFrame(r, this.frames.at(this.step), this.layers, this.typeIndex, img.data);
      this.off.getContext("2d")!.putImageData(img, 0, 0);
      this.painted = key;
    }
    ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, -view.ox * view.scale * dpr, -view.oy * view.scale * dpr);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.off, 0, 0);
    ctx.strokeStyle = "rgba(255,255,255,.15)";
    ctx.lineWidth = 1 / view.scale;
    ctx.strokeRect(0, 0, size, size);

    // Overlays in screen pixels (tile centres).
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sx = (x: number) => (x + 0.5 - view.ox) * view.scale;
    const sy = (y: number) => (y + 0.5 - view.oy) * view.scale;
    const done = r.steps.slice(0, this.step);

    let center = r.start as { x: number; y: number };
    for (const s of done) if (s.recentred) center = { x: s.to[0], y: s.to[1] };

    if (this.layers.graph) {
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = "rgba(255,255,255,.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx(center.x), sy(center.y), CITY_RADIUS * view.scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.lineCap = "round";
      for (const s of done) {
        if (s.kind === "none") continue;
        ctx.strokeStyle = this.colors[s.section];
        ctx.lineWidth = s.kind === "building" ? 1.5 : 2.5;
        ctx.setLineDash(s.kind === "connect" ? [5, 4] : s.kind === "building" ? [2, 3] : []);
        ctx.beginPath();
        ctx.moveTo(sx(s.from[0]), sy(s.from[1]));
        ctx.lineTo(sx(s.to[0]), sy(s.to[1]));
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    if (this.layers.graph || this.layers.power) {
      const final = this.step >= r.steps.length;
      for (const n of r.nodes) {
        if (n.createdAt >= this.step && n.createdAt !== 0) continue;
        let rad = 3;
        if (this.layers.power && final) rad = 3 + Math.sqrt(Math.abs(n.power)) * 1.6;
        ctx.beginPath();
        ctx.arc(sx(n.x), sy(n.y), rad, 0, Math.PI * 2);
        ctx.fillStyle = this.layers.power && final
          ? (n.power >= 0 ? "rgba(226,165,58,.75)" : "rgba(120,156,214,.75)")
          : "#f3efe4";
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,.6)";
        ctx.lineWidth = 1;
        ctx.stroke();
        if (this.layers.power && final && view.scale >= 3) {
          ctx.fillStyle = "#f3efe4";
          ctx.font = "11px ui-monospace, Menlo, monospace";
          ctx.fillText(String(n.power), sx(n.x) + rad + 2, sy(n.y) - rad);
        }
      }
    }

    // The last step: its path and both ends.
    const last = done[done.length - 1];
    if (last && last.kind !== "none" && this.step < r.steps.length) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      if (last.path && last.path.length >= 4) {
        ctx.beginPath();
        ctx.moveTo(sx(last.path[0]), sy(last.path[1]));
        for (let i = 2; i < last.path.length; i += 2) ctx.lineTo(sx(last.path[i]), sy(last.path[i + 1]));
        ctx.stroke();
      }
      for (const [x, y] of [last.from, last.to]) {
        ctx.beginPath();
        ctx.arc(sx(x), sy(y), 7, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Start (ring) and centre (cross).
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sx(r.start.x), sy(r.start.y), 9, 0, Math.PI * 2);
    ctx.stroke();
    if (center.x !== r.start.x || center.y !== r.start.y) {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx(center.x) - 6, sy(center.y) - 6);
      ctx.lineTo(sx(center.x) + 6, sy(center.y) + 6);
      ctx.moveTo(sx(center.x) + 6, sy(center.y) - 6);
      ctx.lineTo(sx(center.x) - 6, sy(center.y) + 6);
      ctx.stroke();
    }

    if (this.hover) {
      ctx.strokeStyle = "rgba(255,255,255,.8)";
      ctx.lineWidth = 1;
      const s = Math.max(view.scale, 3);
      ctx.strokeRect(sx(this.hover.x) - s / 2, sy(this.hover.y) - s / 2, s, s);
    }
  }
}

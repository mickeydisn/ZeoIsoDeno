/// <reference lib="dom" />
/**
 * The city over the nav map (lib/web/map/navMap.ts, the same map as the Map
 * Generator's and the World's): the tiles of the current replay step (roads,
 * frise, buildings), the city graph, the start and the border of the city
 * area. Everything is drawn in the map's draw hook, in world tiles: the
 * result's tile (x, y) is world tile (area.x + x, area.y + y).
 */
import { CITY_RADIUS } from "@iso-engine/generator/city/sim/city.ts";
import type { SimResult } from "@iso-engine/generator/city/sim/run.ts";
import type { TerrainParams } from "@iso-engine/generator/city/sim/terrain.ts";
import type { WorldTransform } from "../../../../libs/web/map/blockMap.ts";
import {
  buildingTypeIndex,
  type Frame,
  FrameCache,
  type Layers,
  paintFrame,
} from "./render.ts";
import type { CitySectionKey } from "@iso-engine/generator/city/fields.ts";

function token(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name)
    .trim() || fallback;
}

export class CityLayer {
  private result: SimResult | null = null;
  private frames: FrameCache | null = null;
  private typeIndex = new Map<number, number>();
  private step = 0;
  private layers: Layers;
  /** The city's tiles at the current step, one pixel per tile, and what they show. */
  private readonly canvas = document.createElement("canvas");
  private painted = "";
  private colors: Record<CitySectionKey, string>;

  /** `area()`: the city area asked (its border is drawn before a result arrives). `redraw()`: draw the map again. */
  constructor(
    layers: Layers,
    private readonly area: () => TerrainParams,
    private readonly redraw: () => void,
  ) {
    this.layers = { ...layers };
    this.colors = {
      mainRoad: token("--accent", "#e2a53a"),
      crossingRoad: token("--info", "#789cd6"),
      connectRoad: token("--ok", "#8fbf6a"),
      mainBuilding: token("--danger", "#e07a68"),
    };
  }

  setResult(result: SimResult, buildTypes: readonly string[]): void {
    this.result = result;
    this.frames = new FrameCache(result);
    this.typeIndex = buildingTypeIndex(result, buildTypes);
    this.painted = "";
    this.redraw();
  }

  setStep(step: number): void {
    this.step = step;
    this.redraw();
  }

  setLayers(layers: Layers): void {
    this.layers = { ...layers };
    this.redraw();
  }

  /** Current frame, for the tile info. */
  frame(): Frame | null {
    return this.frames?.at(this.step) ?? null;
  }

  /** One line about world tile (wx, wy) at the current step, "" outside the city area. */
  describe(wx: number, wy: number): string {
    const r = this.result, f = this.frame();
    if (!r || !f) return "";
    const t = r.input.terrain;
    const x = wx - t.x, y = wy - t.y;
    const size = r.terrain.size;
    if (x < 0 || y < 0 || x >= size || y >= size) return "";
    const i = y * size + x;
    const parts = [`world (${wx}, ${wy}) · area (${x}, ${y})`];
    const base = r.terrain.lvl[i], now = f.lvl[i];
    parts.push(
      Math.abs(base - now) < 0.01
        ? `lvl ${base.toFixed(1)}`
        : `lvl ${base.toFixed(1)} → ${now.toFixed(1)}`,
    );
    if (r.terrain.water[i]) parts.push("water");
    if (r.terrain.block[i]) parts.push("blocked");
    if (f.frise[i]) parts.push("frise");
    if (f.color[i] !== -1) {
      parts.push(`road #${f.color[i].toString(16).padStart(6, "0")}`);
    }
    if (f.build[i]) {
      const s = r.steps.find((st) => st.building?.id === f.build[i] - 1);
      if (s?.building) {
        parts.push(`building ${s.building.id + 1}: ${s.building.type}`);
      }
    }
    let best: { d: number; n: SimResult["nodes"][number] } | null = null;
    for (const n of r.nodes) {
      if (n.createdAt >= this.step && n.createdAt !== 0) continue;
      const d = Math.hypot(n.x - x, n.y - y);
      if (d <= 2 && (!best || d < best.d)) best = { d, n };
    }
    if (best) {
      parts.push(
        `node: power ${best.n.power} (end), ${best.n.links} links (end), step ${best.n.createdAt}`,
      );
    }
    return parts.join(" · ");
  }

  /** The map's draw hook. `shade`: the map's Shade filter, also on the city's tiles. */
  draw(ctx: CanvasRenderingContext2D, t: WorldTransform, shade: boolean): void {
    this.drawArea(ctx, t);
    const r = this.result;
    if (!r || !this.frames) return;
    const o = r.input.terrain;
    const size = r.terrain.size;

    // The city's tiles: painted again only when the step or the layers changed.
    const key = `${this.step}|${shade}|${JSON.stringify(this.layers)}`;
    if (this.painted !== key) {
      this.painted = key;
      this.canvas.width = this.canvas.height = size;
      const img = new ImageData(size, size);
      paintFrame(
        r,
        this.frames.at(this.step),
        { ...this.layers, relief: shade },
        this.typeIndex,
        img.data,
        false,
      );
      this.canvas.getContext("2d")!.putImageData(img, 0, 0);
    }
    ctx.imageSmoothingEnabled = t.ppt < 1;
    ctx.drawImage(
      this.canvas,
      t.sx(o.x),
      t.sy(o.y),
      size * t.ppt,
      size * t.ppt,
    );

    // Area tile (x, y) -> canvas: the centre of the tile.
    const sx = (x: number) => t.sx(o.x + x + 0.5),
      sy = (y: number) => t.sy(o.y + y + 0.5);
    this.drawGraph(ctx, r, sx, sy, t.ppt);
  }

  /** Dashed border of the city area. */
  private drawArea(ctx: CanvasRenderingContext2D, t: WorldTransform): void {
    const a = this.area();
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = "rgba(255,255,255,.6)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(t.sx(a.x), t.sy(a.y), a.size * t.ppt, a.size * t.ppt);
    ctx.restore();
  }

  private drawGraph(
    ctx: CanvasRenderingContext2D,
    r: SimResult,
    sx: (x: number) => number,
    sy: (y: number) => number,
    scale: number,
  ): void {
    const done = r.steps.slice(0, this.step);

    let center = r.start as { x: number; y: number };
    for (const s of done) if (s.recentred) center = { x: s.to[0], y: s.to[1] };

    if (this.layers.graph) {
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = "rgba(255,255,255,.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx(center.x), sy(center.y), CITY_RADIUS * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.lineCap = "round";
      for (const s of done) {
        if (s.kind === "none") continue;
        ctx.strokeStyle = this.colors[s.section];
        ctx.lineWidth = s.kind === "building" ? 1.5 : 2.5;
        ctx.setLineDash(
          s.kind === "connect" ? [5, 4] : s.kind === "building" ? [2, 3] : [],
        );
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
        if (this.layers.power && final) {
          rad = 3 + Math.sqrt(Math.abs(n.power)) * 1.6;
        }
        ctx.beginPath();
        ctx.arc(sx(n.x), sy(n.y), rad, 0, Math.PI * 2);
        ctx.fillStyle = this.layers.power && final
          ? (n.power >= 0 ? "rgba(226,165,58,.75)" : "rgba(120,156,214,.75)")
          : "#f3efe4";
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,.6)";
        ctx.lineWidth = 1;
        ctx.stroke();
        if (this.layers.power && final && scale >= 3) {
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
        for (let i = 2; i < last.path.length; i += 2) {
          ctx.lineTo(sx(last.path[i]), sy(last.path[i + 1]));
        }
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
  }
}

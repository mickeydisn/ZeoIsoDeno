/// <reference lib="dom" />
/** WorldApp, second layer: the saved tiles (read, painted over the map, shown). */
import { byId } from "../../../libs/web/dom.ts";
import { itemColor } from "@iso-engine/generator/map/paint.ts";
import { chunkOf, chunkSpan, customItemKeys, savedBounds } from "@iso-engine/world/model.ts";
import { type MapSample, rgbMix, type WorldTransform } from "../../../libs/web/map/blockMap.ts";
import { fetchDeltas } from "./api.ts";
import { BLOCK, type DeltaData, PIXEL_STEPS, pixelScale } from "./types.ts";
import { type LoadInfo, renderLoaded } from "./ui/inspector.ts";
import type { SavedState } from "./ui/sidebar.ts";
import { type Saved, type Block, chunkKey, FRISE_RGBA, BLOCK_RGBA, genItemKey } from "./worldPrefs.ts";
import { WorldBase } from "./worldState.ts";

export abstract class WorldSaved extends WorldBase {
  /** The block's saved tiles: read only when one of its chunks has some. */
  protected async readDeltas(b: Block): Promise<void> {
    const world = this.world, conf = this.conf, openId = this.openId;
    if (!world || !conf) return;
    const cs = conf.world.chunkSize, span = BLOCK;
    const x0 = b.bx * span, y0 = b.by * span;
    const [cx0, cx1] = chunkSpan(x0, x0 + span, cs),
      [cy0, cy1] = chunkSpan(y0, y0 + span, cs);
    let any = false;
    for (let cy = cy0; cy <= cy1 && !any; cy++) {
      for (let cx = cx0; cx <= cx1 && !any; cx++) {
        any = this.chunks.has(chunkKey(cx, cy));
      }
    }
    const map = new Map<number, DeltaData | null>();
    if (any) {
      try {
        for (
          const d of await fetchDeltas(
            world.info.name,
            x0,
            y0,
            x0 + span,
            y0 + span,
            cs,
          )
        ) map.set((d.y - y0) * BLOCK + (d.x - x0), d.data);
      } catch (e) {
        if (openId === this.openId) {
          this.readError = `Saved tiles not read: ${(e as Error).message}`;
        }
        return this.scheduleLoaded();
      }
    }
    if (openId !== this.openId || !this.map.isLive(b)) return;
    b.data.deltas = map;
    b.data.custom = [];
    for (const [i, d] of map) {
      const keys = customItemKeys(d, genItemKey(b.region, conf, i));
      if (keys.length) b.data.custom.push({ i, keys });
    }
    this.map.requestDraw();
    this.renderTileInfo();
    this.scheduleLoaded();
  }

  /** The saved colour of a tile replaces the generated one; Frise and Block tint the tiles. */
  protected paintSaved(b: Block, px: Uint8ClampedArray): void {
    if (!b.data.deltas) return;
    const o = this.prefs.saved;
    for (const [i, d] of b.data.deltas) {
      if (!d) continue;
      if (d.color) { for (let c = 0; c < 3; c++) px[i * 4 + c] = d.color[c]; }
      if (o.block && d.isBlock) rgbMix(px, i, BLOCK_RGBA);
      if (o.frise && d.isFrise) rgbMix(px, i, FRISE_RGBA);
    }
  }

  /** Saved chunks (their border, a filled square when too small) and custom items. */
  protected drawSaved(ctx: CanvasRenderingContext2D, t: WorldTransform): void {
    const conf = this.conf;
    if (!conf) return;
    const cs = conf.world.chunkSize, o = this.prefs.saved;
    const vx0 = t.wx(0), vx1 = t.wx(t.w), vy0 = t.wy(0), vy1 = t.wy(t.h);

    if (o.saved && this.chunks.size) {
      const accent =
        getComputedStyle(document.documentElement).getPropertyValue("--accent")
          .trim() || "#e0a030";
      ctx.save();
      ctx.fillStyle = accent;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1;
      for (const c of this.chunks.values()) {
        const x0 = c.cx * cs, y0 = c.cy * cs;
        if (x0 + cs < vx0 || x0 > vx1 || y0 + cs < vy0 || y0 > vy1) continue;
        const [x, y, w, h] = this.map.rect(t, x0, y0, x0 + cs, y0 + cs);
        if (w >= 6) {
          ctx.globalAlpha = 0.8;
          ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        } else {
          ctx.globalAlpha = 0.5;
          ctx.fillRect(x, y, Math.max(1, w), Math.max(1, h));
        }
      }
      ctx.restore();
    }

    if (o.customItems && this.map.step === 1) {
      // A dot on each saved tile holding an item the generator did not put there, coloured by its first item.
      const r = Math.max(1.5, t.ppt * 0.22);
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(0,0,0,.7)";
      for (const b of this.map.currentBlocks()) {
        if (b.step !== 1 || !b.data.custom.length) continue;
        const [bx, by, bw, bh] = this.map.rect(
          t,
          b.bx * BLOCK,
          b.by * BLOCK,
          (b.bx + 1) * BLOCK,
          (b.by + 1) * BLOCK,
        );
        if (bx + bw < 0 || by + bh < 0 || bx > t.w || by > t.h) continue;
        for (const { i, keys } of b.data.custom) {
          const x = b.bx * BLOCK + (i % BLOCK) + 0.5,
            y = b.by * BLOCK + Math.floor(i / BLOCK) + 0.5;
          const [cr, cg, cb] = itemColor(keys[0]);
          ctx.fillStyle = `rgb(${cr | 0},${cg | 0},${cb | 0})`;
          ctx.beginPath();
          ctx.arc(t.sx(x), t.sy(y), r, 0, Math.PI * 2);
          ctx.fill();
          if (r >= 2.5) ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  protected scheduleLoaded(): void {
    if (this.loadedTimer) return;
    this.loadedTimer = window.setTimeout(() => {
      this.loadedTimer = 0;
      renderLoaded(byId("loadedBox"), this.loadInfo());
    }, 200);
  }

  protected loadInfo(): LoadInfo {
    const cur = this.map.currentBlocks();
    return {
      ...this.map.loadInfo(),
      deltas: cur.reduce((t, b) => t + (b.data.deltas?.size ?? 0), 0),
      error: this.map.error || this.readError,
    };
  }

  // ---------- view ----------

  /** Centres on every saved chunk, with the biggest pixel size that shows them all. */
  protected showSaved(): void {
    const conf = this.conf;
    const box = conf &&
      savedBounds([...this.chunks.values()], conf.world.chunkSize);
    if (!box) return;
    const t = this.map.transform;
    const fit = Math.min(t.w / (box.x1 - box.x0), t.h / (box.y1 - box.y0)) *
      0.9;
    const pixel =
      [...PIXEL_STEPS].reverse().find((p) => pixelScale(p) <= fit) ??
        PIXEL_STEPS[0];
    this.map.setView((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, pixel);
  }

  protected savedState(s: MapSample<Saved>): SavedState {
    const cs = this.conf!.world.chunkSize;
    const chunk = this.chunks.get(chunkKey(chunkOf(s.x, cs), chunkOf(s.y, cs)));
    if (s.block.step > 1) {
      return { kind: "overview", chunkTiles: chunk?.tiles ?? 0 };
    }
    if (!chunk) return { kind: "none" };
    if (!s.block.data.deltas) return { kind: "loading" };
    return s.block.data.deltas.has(s.i)
      ? { kind: "saved", data: s.block.data.deltas.get(s.i)! }
      : { kind: "none" };
  }
}

/// <reference lib="dom" />
/** WorldApp, fourth layer: the toolbar, the tile under the pointer and the pinned one. */
import { byId, setStatusLine } from "../../../libs/web/dom.ts";
import { deltaSummary } from "@iso-engine/world/model.ts";
import type { MapSample, Tile, WorldTransform } from "../../../libs/web/map/blockMap.ts";
import type { ToScreen } from "@iso-game/protocol/toScreen.ts";
import { withItem } from "./ui/cellPanel.ts";
import { brushArea, toolClick, toolDef, toolHint, toolProblem, type ToolId, toolSetup } from "./tools.ts";
import { fetchAssets } from "./api.ts";
import { renderTile } from "./ui/sidebar.ts";
import { type Saved, customOf } from "./worldPrefs.ts";
import { WorldEngine } from "./worldEngine.ts";

export abstract class WorldTools extends WorldEngine {
  /** The hover line when no tile is under the pointer. */
  protected baseHint(): string {
    const sel = this.tools.tool === "select";
    return `${toolHint(this.tools)}. Drag to pan, wheel to zoom${sel ? "" : ", Esc for Select"}. ↑ ↓ change the world.`;
  }

  protected setTool(id: ToolId): void {
    this.tools.tool = id;
    this.toolChanged();
    this.toolbar.render();
  }

  /** The tool or one of its settings changed: tell the engine, redraw the brush. */
  protected toolChanged(): void {
    this.engine.sendAll(toolSetup(this.tools));
    if (!this.map.hover) this.hoverInfo.textContent = this.baseHint();
    else this.onHover(this.map.hover, this.map.sampleAt(this.map.hover));
    this.map.requestDraw();
  }

  /** A click of the map (the NavMap's pin: a click that was not a drag). */
  protected onPin(p: Tile | null): void {
    const tool = this.tools.tool;
    if (tool !== "select") {
      // Clicking the selected tile again unpins it, but with a tool it is still a click.
      const at = p ?? this.v.pinned;
      if (!at) return;
      if (!p) this.map.setPinned(at);
      this.v.pinned = at;
      this.engine.select(at.x, at.y);
      this.renderTileInfo();
      this.savePrefs();
      this.applyTool(at.x, at.y);
      return;
    }
    this.v.pinned = p;
    if (p) this.engine.select(p.x, p.y);
    else {
      this.cell = null;
      this.cellPanel.render(null, this.engine.state);
    }
    this.renderTileInfo();
    this.savePrefs();
  }

  /** Runs the active tool at a tile: only when the engine's tiles are shown (one sample per tile). */
  protected applyTool(x: number, y: number): void {
    const problem = toolProblem(this.tools);
    if (problem) return setStatusLine(this.status, problem, "error");
    if (!this.engine.ready || !this.topDown.active || this.map.step !== 1) {
      return setStatusLine(this.status, "Zoom in to use the tools (256 tiles wide at most)", "error");
    }
    this.engine.sendAll(toolClick(this.tools, x, y));
    // The game's tools (raise, paint, building…) do not report back: `onToolExecuted` redraws.
    setStatusLine(this.status, "");
  }

  /** A game tool ran: read the region and the cell again, and once more for a slow building. */
  protected onToolExecuted(e: ToScreen["toolExecuted"]): void {
    if (!e.success) {
      const name = this.tools.tool === "select" ? "Tool" : toolDef(this.tools.tool).label;
      setStatusLine(this.status, `${name}: ${e.reason ?? "nothing done"}`, "error");
    }
    const again = () => {
      this.requestRegion(true);
      const p = this.v.pinned;
      if (p) this.engine.select(p.x, p.y);
    };
    again();
    clearTimeout(this.toolTimer);
    this.toolTimer = window.setTimeout(again, 600);
  }

  /** The area the next click touches, outlined on the map (a brush of 3 or 5, the reset area). */
  protected drawBrush(ctx: CanvasRenderingContext2D, t: WorldTransform): void {
    const h = this.map.hover;
    if (!h || this.tools.tool === "select" || !this.topDown.active || this.map.step !== 1) return;
    const a = brushArea(this.tools, h.x, h.y);
    const x = t.sx(a.x0), y = t.sy(a.y0);
    const w = (a.x1 - a.x0 + 1) * t.ppt, hh = (a.y1 - a.y0 + 1) * t.ppt;
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#e0a030";
    ctx.strokeRect(x + 1, y + 1, w - 2, hh - 2);
    ctx.restore();
  }

  // ---------- items ----------

  /** "Add item": the asset picker next to the button; the item goes on top of the cell's items. */
  protected async pickItem(anchor: Element, x: number, y: number): Promise<void> {
    try {
      if (!this.assetLabels) {
        this.assetLabels = await fetchAssets();
        this.images.setLabels(this.assetLabels);
        this.picker.setLabels(this.assetLabels);
      }
    } catch (e) {
      return setStatusLine(this.status, `Assets not read: ${(e as Error).message}`, "error");
    }
    this.picker.open(anchor, {
      onPick: (label) => {
        const c = this.cell;
        if (c && c.x === x && c.y === y) this.engine.editTile(x, y, { items: withItem(c.tile.items, label) });
      },
    });
  }

  protected unpin(): void {
    if (!this.v.pinned) return;
    this.v.pinned = null;
    this.map.setPinned(null);
    this.cell = null;
    this.cellPanel.render(null, this.engine.state);
    this.renderTileInfo();
    this.savePrefs();
  }

  protected onHover(t: Tile | null, s: MapSample<Saved> | null): void {
    const tool = `[${toolDef(this.tools.tool).label}${
      toolDef(this.tools.tool).brush && this.tools.brush > 1 ? ` ${this.tools.brush}×${this.tools.brush}` : ""
    }] `;
    if (!t) this.hoverInfo.textContent = this.baseHint();
    else if (!s || !this.conf) {
      this.hoverInfo.textContent = `${tool}(${t.x}, ${t.y}) · not loaded`;
    } else {
      const r = s.block.region, conf = this.conf, i = s.i;
      const b = conf.biomes.biomes[r.biome[i]];
      const it = r.item[i];
      const saved = this.savedState(s);
      this.hoverInfo.textContent = tool + [
        `(${s.x}, ${s.y})`,
        `lvl ${r.fields.lvl[i].toFixed(1)}`,
        b ? b.name : "",
        it >= 0 ? `item ${conf.items.items[it].key}` : "",
        customOf(s.block, s.i).length
          ? `custom: ${customOf(s.block, s.i).join(", ")}`
          : "",
        saved.kind === "saved"
          ? (saved.data
            ? `saved: ${deltaSummary(saved.data)}`
            : "saved, no data")
          : saved.kind === "overview" && saved.chunkTiles
          ? `chunk: ${saved.chunkTiles} saved`
          : "",
      ].filter(Boolean).join(" · ");
    }
    if (!this.v.pinned) this.renderTileInfo();
  }

  protected renderTileInfo(): void {
    const pinned = this.v.pinned;
    const s = this.map.sampleAt(pinned ?? this.map.hover);
    const hint = byId("tileHint");
    if (!s || !this.conf) {
      if (pinned) {
        hint.textContent = "selected";
        this.tileRoot.innerHTML =
          `<p class="hint">(${pinned.x}, ${pinned.y}) is not loaded. <button type="button" class="ico-btn" data-act="goto-pin">Go to it</button>
          <button type="button" class="ico-btn" data-act="unpin">×</button></p>`;
        return;
      }
      return renderTile(this.tileRoot, hint, null);
    }
    renderTile(this.tileRoot, hint, {
      region: s.block.region,
      conf: this.conf,
      i: s.i,
      x: s.x,
      y: s.y,
      pinned: !!pinned,
      saved: this.savedState(s),
    });
  }

  // ---------- panels ----------
}

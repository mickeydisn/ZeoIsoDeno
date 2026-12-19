/// <reference lib="dom" />
/**
 * The stage, two tabs:
 * - Tile: the selected tile type, one column per variant, each drawn in the
 *   four rotations with the face labels on its edges (which side is the
 *   outside of a wall), the share of each variant under its name. Click an
 *   asset: selects it (and its variant). With an asset selected, its four
 *   pictures on each turn of the tile, on the right: click the one that fits,
 *   the other turns follow (its `keyR`).
 * - Building: `placeBuilding` on a flat map (the game's code: same seed, same
 *   building), every cell drawn with the variant it rolled. Size (the config's
 *   sizes), Seed, Re-roll, Re-roll variants (same layout). Click a cell: selects
 *   its tile type and variant.
 * Both tabs draw the layer colours (`layerTint`) over the assets' own.
 * Drag to pan, wheel to zoom (kept in the view settings).
 */
import { byId } from "../../../../libs/web/dom.ts";
import {
  drawSprites,
  edgeMiddle,
  isoPoint,
  itemSprites,
  paintOrder,
  type Sprite,
  spriteAt,
  spritesBox,
  stackSprites,
  tileDiamond,
} from "../../../../libs/web/assetStack.ts";
import { MapStore } from "@iso-engine/map/store.ts";
import { FlatSource } from "@iso-engine/map/source.ts";
import { noSync } from "@iso-engine/map/sync.ts";
import { MapActions } from "@iso-engine/map/actions/mapActions.ts";
import {
  directionAt,
  directionOf,
  keyRFor,
  layerTintOf,
  type PlacedCell,
  placeBuilding,
  tintedAssets,
} from "@iso-engine/generator/building/place.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { buildingSizes, setAsset, sizeOf, variantShares } from "@iso-engine/generator/building/assets/model.ts";
import type { BuildingConfig, StageTab, TileRef } from "../types.ts";
import type { AppContext } from "./context.ts";

const ROT_LABEL = ["r0", "r1", "r2", "r3"];

/** A drawn tile of the Tile tab: where its anchor is (screen px) and its sprites. */
interface TileCell {
  variant: number;
  r: number;
  ax: number;
  ay: number;
  sprites: Sprite[];
}

/** A picture of the direction picker (Tile tab): where it is drawn and the keyR it sets. */
interface DirPick {
  x: number;
  y: number;
  w: number;
  h: number;
  variant: number;
  asset: number;
  keyR: number;
}

/** The building placed for the Building tab. */
interface Placed {
  key: string;
  error?: string;
  cells: PlacedCell[];
  items: Map<string, { key: string; lvl?: number; off?: { x: number; y: number } }[]>;
  colors: Map<string, [number, number, number]>;
  sprites: Sprite[];
}

export class StageView {
  private readonly host = byId("stage");
  private readonly canvas = byId<HTMLCanvasElement>("stageCanvas");
  private readonly ctx2d = this.canvas.getContext("2d")!;
  private cells: TileCell[] = [];
  private picks: DirPick[] = [];
  private placed: Placed | null = null;
  /** The variant seed of "Re-roll variants" (null: the layout's seed). */
  variantSeed: number | null = null;
  /** Pan of each tab (screen px). */
  private pan: Record<StageTab, { x: number; y: number }> = { tile: { x: 0, y: 0 }, building: { x: 0, y: 0 } };
  private frame = 0;

  constructor(private readonly ctx: AppContext) {
    new ResizeObserver(() => this.redraw()).observe(this.host);
    this.bindPointer();
    document.querySelectorAll<HTMLButtonElement>(".stage-tabs [data-tab]").forEach((b) =>
      b.addEventListener("click", () => ctx.setPrefs({ tab: b.dataset.tab as StageTab }))
    );
    byId<HTMLInputElement>("seed").addEventListener("change", (e) => {
      const n = Math.round(Number((e.target as HTMLInputElement).value));
      if (Number.isFinite(n)) this.reroll(n, true);
    });
    byId<HTMLSelectElement>("sizeSel").addEventListener("change", (e) => ctx.setPrefs({ size: (e.target as HTMLSelectElement).value }));
    byId("btnReroll").addEventListener("click", () => this.reroll());
    byId("btnRerollVariants").addEventListener("click", () => this.rerollVariants());
  }

  /** A new seed (a new layout, other looks), or `seed`. */
  reroll(seed = Math.floor(Math.random() * 1e6), keepVariants = false): void {
    if (!keepVariants) this.variantSeed = null;
    this.ctx.setPrefs({ seed });
  }

  /** The same layout, other variant rolls. */
  rerollVariants(): void {
    this.variantSeed = Math.floor(Math.random() * 1e6);
    this.render();
  }

  render(): void {
    const { prefs } = this.ctx;
    document.querySelectorAll<HTMLButtonElement>(".stage-tabs [data-tab]").forEach((b) =>
      b.setAttribute("aria-selected", String(b.dataset.tab === prefs.tab))
    );
    byId("buildingTools").hidden = prefs.tab !== "building";
    const seed = byId<HTMLInputElement>("seed");
    if (document.activeElement !== seed) seed.value = String(prefs.seed);
    this.renderSizes();
    this.host.className = `stage bg-${prefs.bg}`;
    this.redraw();
  }

  /** The Size menu: the config's sizes (none: "default", the phases' own counts). */
  private renderSizes(): void {
    const select = byId<HTMLSelectElement>("sizeSel");
    const cfg = this.ctx.config;
    const sizes = cfg ? buildingSizes(cfg) : [];
    const current = cfg ? sizeOf(cfg, this.ctx.prefs.size).name : "";
    const opts = sizes.map((s) => {
      const o = document.createElement("option");
      o.value = s.name;
      o.textContent = `${s.name} · ${s.grow}`;
      o.selected = s.name === current;
      return o;
    });
    select.replaceChildren(...opts);
    select.disabled = sizes.length < 2;
  }

  /** Draws again on the next frame (images arrived, a view setting changed). */
  redraw(): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.draw());
  }

  private draw(): void {
    const dpr = devicePixelRatio || 1;
    const w = this.host.clientWidth, hgt = this.host.clientHeight;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(hgt * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(hgt * dpr);
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${hgt}px`;
    }
    const c = this.ctx2d;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, hgt);
    const hint = byId("stageHint");
    if (!this.ctx.config) {
      hint.textContent = "";
      return;
    }
    if (this.ctx.prefs.tab === "tile") hint.textContent = this.drawTile(c, w, hgt);
    else hint.textContent = this.drawBuilding(c, w, hgt);
  }

  // ---------- Tile tab ----------

  private drawTile(c: CanvasRenderingContext2D, w: number, hgt: number): string {
    this.cells = [];
    this.picks = [];
    const ref = this.ctx.tile();
    if (!ref) return "Pick a tile type on the left.";
    const scale = this.ctx.prefs.scale;
    const tint = layerTintOf(this.ctx.config!, ref.tile);
    const variants = ref.tile.variants.map((v) => ({ ...v, assets: tintedAssets(v.assets, tint) }));
    const shares = variantShares(variants);
    const cols = Math.max(1, variants.length);
    // The box every stack of the tile needs, over the four rotations.
    const all = variants.flatMap((v) => [0, 1, 2, 3].flatMap((r) => stackSprites(v.assets, r)));
    const box = spritesBox(all) ?? { x: -48, y: -112, w: 96, h: 112 };
    const top = Math.min(box.y, -40), bottom = 24, left = Math.min(box.x, -70), right = Math.max(box.x + box.w, 70);
    const colW = (right - left + 30) * scale, rowH = (bottom - top + 14) * scale;
    const headH = 40;
    const ox = 16 + 30 + this.pan.tile.x, oy = 8 + headH + this.pan.tile.y;
    const multi = this.ctx.sel.multi.length > 1 ? ` · ${this.ctx.sel.multi.length} tiles selected` : "";

    c.font = "12px sans-serif";
    for (let col = 0; col < cols; col++) {
      const v = variants[col];
      const x0 = ox + col * colW;
      const selected = !!v && col === this.ctx.sel.variant;
      // The column header: name, weight, share.
      c.fillStyle = selected ? "rgba(224, 170, 64, .16)" : "rgba(255,255,255,.04)";
      c.fillRect(x0 + 2, oy - headH + 4, colW - 4, headH - 8 + rowH * 4);
      c.fillStyle = v ? (v.weight > 0 ? "#f3efe4" : "#8a8a7a") : "#8a8a7a";
      c.textAlign = "center";
      c.fillText(v ? (v.name || `variant ${col + 1}`) : "no variant: nothing drawn", x0 + colW / 2, oy - headH + 20);
      if (v) {
        c.fillStyle = "#b8b4a4";
        c.fillText(v.weight > 0 ? `weight ${v.weight} · ${Math.round(shares[col] * 1000) / 10} %` : "off (weight 0)", x0 + colW / 2, oy - headH + 34);
      }
      for (let r = 0; r < 4; r++) {
        const ax = x0 + (-left + 15) * scale, ay = oy + r * rowH + (-top + 6) * scale;
        if (col === 0) {
          c.fillStyle = "#8a8a7a";
          c.textAlign = "left";
          c.fillText(ROT_LABEL[r], 16, ay - 10 * scale);
        }
        this.drawGround(c, ref, r, ax, ay, scale);
        const sprites = paintOrder(v ? stackSprites(v.assets, r) : []);
        drawSprites(c, this.ctx.images, sprites, { x: ax, y: ay, scale }, v && v.weight <= 0 ? 0.45 : 1);
        if (selected && this.ctx.sel.asset !== null) this.outline(c, sprites.filter((s) => s.index === this.ctx.sel.asset), ax, ay, scale);
        this.cells.push({ variant: col, r, ax, ay, sprites });
      }
    }
    const picker = this.drawDirections(c, ref, { x: ox + cols * colW + 30, oy, headH, rowH, left, right, top, bottom, scale });
    return `${ref.name}: ${variants.length} variant${variants.length === 1 ? "" : "s"}${ref.tile.pick === "building" ? ", one roll per building" : ", one roll per cell"}${multi}. ${
      picker ? "Right: click the picture that fits each turn." : "Click an asset to edit it, and check its direction on each turn."
    }`;
  }

  /**
   * The direction picker: the selected asset in its four pictures, on each turn of the
   * tile (its faces shown), the stack around it. The one drawn now is framed; a click
   * on another sets the keyR that shows it on that turn, and the other turns follow.
   */
  private drawDirections(
    c: CanvasRenderingContext2D,
    ref: TileRef,
    g: { x: number; oy: number; headH: number; rowH: number; left: number; right: number; top: number; bottom: number; scale: number },
  ): boolean {
    this.picks = [];
    const vi = this.ctx.sel.variant, ai = this.ctx.sel.asset;
    const v = ref.tile.variants[vi];
    const asset = v && ai !== null ? v.assets[ai] : undefined;
    if (!asset?.key) return false;
    const ms = g.scale * 0.62;
    const cw = (g.right - g.left + 12) * ms;
    c.font = "12px sans-serif";
    c.textAlign = "left";
    c.fillStyle = "#f3efe4";
    c.fillText(`Direction of ${asset.key}`, g.x, g.oy - g.headH + 20);
    c.fillStyle = "#b8b4a4";
    c.fillText("the picture that fits each turn: the other turns follow", g.x, g.oy - g.headH + 34);
    for (let r = 0; r < 4; r++) {
      const ay = g.oy + r * g.rowH + (-g.top + 6) * g.scale;
      const now = directionAt(asset.keyR ?? 0, r);
      for (let d = 0; d < 4; d++) {
        const x0 = g.x + d * cw, ax = x0 + (-g.left + 6) * ms;
        const box = { x: x0, y: ay + (g.top - 4) * ms, w: cw - 4, h: (g.bottom - g.top + 8) * ms };
        c.fillStyle = d === now ? "rgba(224, 170, 64, .22)" : "rgba(255,255,255,.04)";
        c.fillRect(box.x, box.y, box.w, box.h);
        if (d === now) {
          c.strokeStyle = "#e0aa40";
          c.lineWidth = 2;
          c.strokeRect(box.x + 1, box.y + 1, box.w - 2, box.h - 2);
        }
        const keyR = keyRFor(d, r);
        this.drawGround(c, ref, r, ax, ay, ms);
        const assets = v.assets.map((a, i) => (i === ai ? { ...a, keyR } : a));
        drawSprites(c, this.ctx.images, paintOrder(stackSprites(assets, r)), { x: ax, y: ay, scale: ms });
        c.font = "11px ui-monospace, monospace";
        c.textAlign = "left";
        c.fillStyle = d === now ? "#e0aa40" : "#b8b4a4";
        c.fillText(directionOf(d).slice(1), box.x + 4, box.y + 12);
        this.picks.push({ ...box, variant: vi, asset: ai!, keyR });
      }
    }
    return true;
  }

  /** The tile's diamond, its ground colour, the face labels of rotation r. */
  private drawGround(c: CanvasRenderingContext2D, ref: TileRef, r: number, ax: number, ay: number, scale: number): void {
    const pts = tileDiamond(0, 0).map((p) => ({ x: ax + p.x * scale, y: ay + p.y * scale }));
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.closePath();
    const rgb = ref.tile.rgbT ?? ref.tile.rgb;
    c.fillStyle = rgb ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},.85)` : "rgba(160,160,140,.18)";
    c.fill();
    if (this.ctx.prefs.grid) {
      c.strokeStyle = "rgba(255,255,255,.35)";
      c.lineWidth = 1;
      c.stroke();
    }
    if (!this.ctx.prefs.faces) return;
    c.font = `${Math.max(9, Math.min(12, 10 * scale))}px ui-monospace, monospace`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (let side = 0; side < 4; side++) {
      const label = ref.tile.face[(side - r + 4) % 4];
      const { at, out } = edgeMiddle(0, 0, side);
      const x = ax + (at.x + out.x * 16) * scale, y = ay + (at.y + out.y * 12) * scale;
      const text = label ?? "∅";
      const tw = c.measureText(text).width + 6;
      c.fillStyle = "rgba(10,12,8,.72)";
      c.fillRect(x - tw / 2, y - 7, tw, 14);
      c.fillStyle = label ? this.ctx.config?.edgeColor?.[label] ?? "#e8e4d4" : "#777";
      c.fillText(text, x, y);
    }
    c.textBaseline = "alphabetic";
  }

  private outline(c: CanvasRenderingContext2D, sprites: Sprite[], ax: number, ay: number, scale: number): void {
    c.save();
    c.strokeStyle = "#e0aa40";
    c.setLineDash([5, 3]);
    c.lineWidth = 1.5;
    for (const s of sprites) c.strokeRect(ax + s.x * scale, ay + s.y * scale, s.w * scale, s.h * scale);
    c.restore();
  }

  // ---------- Building tab ----------

  /** Places the building again when the config or the seeds changed. */
  private place(cfg: BuildingConfig): Placed {
    const seed = this.ctx.prefs.seed;
    const size = sizeOf(cfg, this.ctx.prefs.size);
    const key = `${this.ctx.current}|${seed}|${this.variantSeed}|${size.grow}|${JSON.stringify(cfg)}`;
    if (this.placed?.key === key) return this.placed;
    const map = new MapStore(new FlatSource(), { sync: noSync });
    const result = placeBuilding(normalizeConfig(structuredClone(cfg)), map, 0, 0, { grow: size.grow }, {
      seed,
      variantSeed: this.variantSeed ?? undefined,
    });
    const placed: Placed = { key, cells: [], items: new Map(), colors: new Map(), sprites: [] };
    if (!result.ok) {
      placed.error = result.error;
      return this.placed = placed;
    }
    new MapActions(map).doActions(result.actions);
    placed.cells = result.cells;
    result.cells.forEach((cell, i) => {
      const tile = map.getTile(cell.x, cell.y);
      const items = tile.items.map((it) => ({ key: String(it.key ?? ""), lvl: it.lvl, off: it.off }));
      placed.items.set(`${cell.x},${cell.y}`, items);
      placed.colors.set(`${cell.x},${cell.y}`, [...tile.color] as [number, number, number]);
      placed.sprites.push(...itemSprites(items, { x: cell.x, y: cell.y }, i));
    });
    placed.sprites = paintOrder(placed.sprites);
    return this.placed = placed;
  }

  /** Screen position of the projection of map (0, 0, 0) in the Building tab. */
  private buildingOrigin(w: number, hgt: number): { x: number; y: number } {
    return { x: w / 2 + this.pan.building.x, y: hgt * 0.62 + this.pan.building.y };
  }

  private drawBuilding(c: CanvasRenderingContext2D, w: number, hgt: number): string {
    const cfg = this.ctx.config!;
    const placed = this.place(cfg);
    if (placed.error) return `Not placed: ${placed.error}`;
    const scale = this.ctx.prefs.scale * 0.75;
    const o = this.buildingOrigin(w, hgt);
    const view = { x: o.x, y: o.y, scale };
    const sel = this.ctx.sel.tile;
    // Ground first, far cells first.
    const cells = [...placed.cells].sort((a, b) => (b.x + b.y) - (a.x + a.y));
    for (const cell of cells) {
      const pts = tileDiamond(cell.x, cell.y).map((p) => ({ x: o.x + p.x * scale, y: o.y + p.y * scale }));
      c.beginPath();
      pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
      c.closePath();
      const [r, g, b] = placed.colors.get(`${cell.x},${cell.y}`) ?? [120, 120, 110];
      c.fillStyle = `rgb(${r},${g},${b})`;
      c.fill();
      if (this.ctx.prefs.grid) {
        c.strokeStyle = "rgba(255,255,255,.18)";
        c.lineWidth = 1;
        c.stroke();
      }
    }
    drawSprites(c, this.ctx.images, placed.sprites, view);
    // The cells of the selected tile type, and their faces.
    if (sel && this.ctx.prefs.highlight) {
      c.save();
      c.strokeStyle = "#e0aa40";
      c.lineWidth = 2;
      for (const cell of placed.cells.filter((x) => x.tile === sel)) {
        const pts = tileDiamond(cell.x, cell.y).map((p) => ({ x: o.x + p.x * scale, y: o.y + p.y * scale }));
        c.beginPath();
        pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
        c.closePath();
        c.stroke();
        if (cell.variant >= 0) {
          c.fillStyle = "#e0aa40";
          c.font = "11px sans-serif";
          c.textAlign = "center";
          const m = isoPoint(cell.x + 0.5, cell.y + 0.5);
          c.fillText(`v${cell.variant + 1}`, o.x + m.x * scale, o.y + m.y * scale + 4);
        }
      }
      c.restore();
    }
    if (this.ctx.prefs.faces && sel) {
      c.font = "10px ui-monospace, monospace";
      c.textAlign = "center";
      c.textBaseline = "middle";
      for (const cell of placed.cells.filter((x) => x.tile === sel)) {
        cell.face.forEach((label, side) => {
          if (!label) return;
          const { at, out } = edgeMiddle(cell.x, cell.y, side);
          const x = o.x + (at.x - out.x * 6) * scale, y = o.y + (at.y - out.y * 5) * scale;
          c.fillStyle = "rgba(10,12,8,.7)";
          const tw = c.measureText(label).width + 4;
          c.fillRect(x - tw / 2, y - 6, tw, 12);
          c.fillStyle = cfg.edgeColor?.[label] ?? "#e8e4d4";
          c.fillText(label, x, y);
        });
      }
      c.textBaseline = "alphabetic";
    }
    const count = new Map<number, number>();
    for (const cell of placed.cells.filter((x) => x.tile === sel)) count.set(cell.variant, (count.get(cell.variant) ?? 0) + 1);
    const rolls = sel && count.size
      ? ` · ${sel}: ${[...count].sort((a, b) => a[0] - b[0]).map(([v, n]) => (v < 0 ? `none ×${n}` : `v${v + 1} ×${n}`)).join(", ")}`
      : "";
    return `${sizeOf(cfg, this.ctx.prefs.size).name} · seed ${this.ctx.prefs.seed}${this.variantSeed !== null ? `, variants ${this.variantSeed}` : ""} · ${placed.cells.length} cells${rolls}. Click a cell to edit its tile type.`;
  }

  // ---------- pointer ----------

  private bindPointer(): void {
    let drag: { x: number; y: number; px: number; py: number; moved: boolean } | null = null;
    this.canvas.addEventListener("pointerdown", (e) => {
      const tab = this.ctx.prefs.tab;
      drag = { x: e.clientX, y: e.clientY, px: this.pan[tab].x, py: this.pan[tab].y, moved: false };
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      this.canvas.classList.add("is-panning");
      this.pan[this.ctx.prefs.tab] = { x: drag.px + dx, y: drag.py + dy };
      this.redraw();
    });
    this.canvas.addEventListener("pointerup", (e) => {
      const was = drag;
      drag = null;
      this.canvas.classList.remove("is-panning");
      if (was && !was.moved) {
        const r = this.canvas.getBoundingClientRect();
        this.click(e.clientX - r.left, e.clientY - r.top);
      }
    });
    this.canvas.addEventListener("dblclick", () => {
      this.pan[this.ctx.prefs.tab] = { x: 0, y: 0 };
      this.redraw();
    });
    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      const scale = Math.max(0.25, Math.min(4, Math.round(this.ctx.prefs.scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15) * 20) / 20));
      this.ctx.setPrefs({ scale });
    }, { passive: false });
  }

  private click(px: number, py: number): void {
    if (this.ctx.prefs.tab === "tile") {
      const pick = this.picks.find((p) => px >= p.x && py >= p.y && px < p.x + p.w && py < p.y + p.h);
      if (pick) {
        return this.ctx.editTile((d) => setAsset(d, pick.variant, pick.asset, { keyR: pick.keyR }), "direction");
      }
      const scale = this.ctx.prefs.scale;
      for (const cell of this.cells) {
        const s = spriteAt(this.ctx.images, cell.sprites, { x: cell.ax, y: cell.ay, scale }, px, py);
        if (s) return this.ctx.select(this.ctx.sel.tile, { variant: cell.variant, asset: s.index, focus: "asset" });
      }
      // Not on an asset: the variant of the nearest column.
      const near = this.cells.reduce<TileCell | null>((best, c) =>
        !best || Math.abs(c.ax - px) + Math.abs(c.ay - py) < Math.abs(best.ax - px) + Math.abs(best.ay - py) ? c : best, null);
      if (near && this.ctx.tile()?.tile.variants[near.variant]) {
        this.ctx.select(this.ctx.sel.tile, { variant: near.variant, asset: null, focus: "variant" });
      }
      return;
    }
    const placed = this.placed;
    if (!placed || placed.error) return;
    const w = this.host.clientWidth, hgt = this.host.clientHeight;
    const o = this.buildingOrigin(w, hgt);
    const scale = this.ctx.prefs.scale * 0.75;
    const s = spriteAt(this.ctx.images, placed.sprites, { ...o, scale }, px, py);
    let cell = s ? placed.cells[s.stack] : undefined;
    if (!cell) {
      // The floor under the point: the inverse of isoPoint.
      const mx = (px - o.x) / scale, my = (py - o.y) / scale;
      const x = Math.floor((mx / 32 - my / 16) / 2), y = Math.floor((-my / 16 - mx / 32) / 2);
      cell = placed.cells.find((c) => c.x === x && c.y === y);
    }
    if (cell?.tile) {
      this.ctx.select(cell.tile, { variant: Math.max(0, cell.variant), asset: s && placed.cells[s.stack] === cell ? s.index : null, focus: "tile" });
    }
  }
}

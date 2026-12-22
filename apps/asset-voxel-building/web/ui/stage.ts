/// <reference lib="dom" />
/**
 * Centre: the whole building in 3D (three.js, libs/3d-web/voxelEnvThree.ts: the
 * building grown by the building generator, its tiles drawn with the look),
 * then one row per tile type of the look: its 4 directions drawn by the
 * engine's rasteriser (the same function as the server's sheet render: same
 * picture), the slices of a level stacked as the game draws them, and, when
 * "2D" is on, the 2D drawing of the tile (Asset Manager assets) on the left.
 *
 * Drawn a short while after the last edit; the tile rows a few at a time, so
 * the page stays responsive. Rendered slices are kept by tile settings: an
 * edit redraws only the tiles it changed.
 */
import { byId, h } from "../../../../libs/web/dom.ts";
import { BitmapCache } from "../../../../libs/web/http.ts";
import type { EnvOrbitView } from "../../../../libs/3d-web/voxelEnvThree.ts";
import { buildingFaces } from "@iso-engine/asset/voxelBuilding/building.ts";
import { buildingTiles, facesMesh, planTiles, sliceCount, sliceFaces, tileFaces, type TilePlan } from "@iso-engine/asset/voxelBuilding/generate.ts";
import { renderDirections } from "@iso-engine/asset/voxelEnv/sheet.ts";
import { tileDiamond } from "@iso-engine/iso/tileOutline.ts";
import { ASSET_CELL_H, ASSET_CELL_W, ASSET_DIRS_4 } from "@iso-engine/config/paths.ts";
import type { Raster } from "@iso-engine/raster/raster.ts";
import { imageUrl } from "../api.ts";
import type { VoxelBuildingApp } from "../app.ts";
import type { LookConf } from "../types.ts";
import type { TileVariant } from "@iso-engine/generator/building/types.ts";

const W = ASSET_CELL_W, H = ASSET_CELL_H;
/** Pixels per level of height. */
const LEVEL_PX = 78;
const CACHE_MAX = 400;

type SliceCanvas = HTMLCanvasElement | null;

interface Rendered {
  /** Number of level slices. */
  n: number;
  /** [direction][slice]: a canvas, or null when the slice is empty. */
  dirs: SliceCanvas[][];
}

/** A raster as a canvas (kept, to draw it again at any height). */
function rasterCanvas(img: Raster): HTMLCanvasElement {
  const c = h("canvas", { width: img.width, height: img.height });
  const out = new ImageData(img.width, img.height);
  out.data.set(img.data);
  c.getContext("2d")!.putImageData(out, 0, 0);
  return c;
}

export class Stage {
  private view3d: EnvOrbitView | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** Bumped by each new draw: older tile loops stop. */
  private generation = 0;
  private bitmaps = new BitmapCache();
  private cache = new Map<string, Rendered>();
  /** What the camera was last aimed at: look, size, seed (a new one: frame the building again). */
  private frameKey = "";

  constructor(private app: VoxelBuildingApp) {
    this.loadView3d();
  }

  /** The 3D preview is optional: without libs/3d-web the editor works without it. */
  private async loadView3d(): Promise<void> {
    try {
      const { EnvOrbitView } = await import("../../../../libs/3d-web/voxelEnvThree.ts");
      this.view3d = new EnvOrbitView(byId<HTMLCanvasElement>("view3d"));
    } catch (e) {
      console.warn("3D view off:", e);
    }
  }

  /** Draws the selection again, soon (edits come in bursts). */
  show(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.draw(), 150);
  }

  // ---------- the whole building ----------

  private draw3d(look: LookConf, name: string): void {
    const app = this.app, building = app.building()!, hint = byId("view3dHint");
    try {
      const res = buildingFaces(look, building, app.kitConfs(), { seed: app.prefs.seed, grow: app.grow(), envModels: app.envModels });
      if (!res.ok) {
        hint.textContent = `Cannot grow the building: ${res.error}`;
        return;
      }
      const key = `${name}|${app.prefs.size}|${app.prefs.seed}`;
      this.view3d?.setMesh(facesMesh(res.faces), key !== this.frameKey);
      this.frameKey = key;
      hint.textContent = `${res.cells.length} cells, seed ${app.prefs.seed}, size ${app.prefs.size || "config"}. Drag to turn, wheel to zoom.`;
    } catch (e) {
      hint.textContent = `Cannot draw the building: ${(e as Error).message}`;
    }
  }

  // ---------- the tiles ----------

  /** The slices of variant `v` of a plan, rendered in the 4 directions (kept by the plan's settings). */
  private rendered(look: LookConf, plan: TilePlan, v: number): Rendered {
    const key = JSON.stringify([plan.tile, v, look.seed, plan.kit, plan.overrides, plan.palette, plan.storeys, plan.shape, this.app.envRev]);
    const hit = this.cache.get(key);
    if (hit) return hit;
    const faces = tileFaces(look, plan, v, this.app.envModels);
    const n = sliceCount(faces);
    const dirs: SliceCanvas[][] = ASSET_DIRS_4.map(() => []);
    for (let k = 0; k < n; k++) {
      const sl = sliceFaces(faces, k, k === n - 1);
      const imgs = sl.length ? renderDirections(facesMesh(sl)) : null;
      dirs.forEach((d, i) => d.push(imgs ? rasterCanvas(imgs[i]) : null));
    }
    if (this.cache.size >= CACHE_MAX) this.cache.clear();
    const out = { n, dirs };
    this.cache.set(key, out);
    return out;
  }

  /** The game's tile, under the sprite (drawn behind it, thin), at the foot of a stack of `levels`. */
  private tile(ctx: CanvasRenderingContext2D, levels: number) {
    const d = tileDiamond();
    ctx.save();
    ctx.translate(0, (levels - 1) * LEVEL_PX);
    ctx.globalCompositeOperation = "destination-over";
    ctx.strokeStyle = "rgba(90, 127, 208, 0.9)";
    ctx.beginPath();
    d.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  /** A canvas of a stack of `levels` cells, with the caption under it. */
  private cell(levels: number, caption: string, draw: (ctx: CanvasRenderingContext2D) => void, cls = ""): HTMLElement {
    const zoom = this.app.prefs.zoom, ch = H + LEVEL_PX * (levels - 1);
    const canvas = h("canvas", { width: W, height: ch, style: { width: `${W * zoom}px`, height: `${ch * zoom}px` } });
    const ctx = canvas.getContext("2d")!;
    draw(ctx);
    if (this.app.prefs.grid) this.tile(ctx, levels);
    return h("div", { class: `vb-cell ${cls}` }, canvas, h("span", { class: "cap" }, caption));
  }

  /** The 4 directions of one variant, slice k drawn k levels higher. */
  private dirCells(r: Rendered, levels: number): HTMLElement[] {
    return ASSET_DIRS_4.map((dir, d) =>
      this.cell(levels, dir, (ctx) => {
        r.dirs[d].forEach((c, k) => c && ctx.drawImage(c, 0, (levels - 1 - k) * LEVEL_PX));
      })
    );
  }

  /** The 2D drawing of a tile (its first variant's assets) in the 4 directions: sheet cells at their height. */
  private cells2d(variant: TileVariant, levels: number): HTMLElement[] {
    const app = this.app;
    return ASSET_DIRS_4.map((dir, r) => {
      const cell = this.cell(levels, `2D ${dir}`, () => {}, "old");
      const ctx = cell.querySelector("canvas")!.getContext("2d")!;
      const gen = this.generation;
      const assets = [...variant.assets].sort((a, b) => (a.h ?? 0) - (b.h ?? 0));
      Promise.all(assets.map((a) => {
        const old = app.old[a.key];
        return old ? this.bitmaps.get(imageUrl(old.src)).then((bmp) => ({ a, old, bmp })).catch(() => null) : null;
      })).then((loaded) => {
        if (gen !== this.generation) return;
        ctx.save();
        // Under the tile guide that is already drawn.
        ctx.globalCompositeOperation = "source-over";
        for (const l of loaded) {
          if (!l) continue;
          const col = (((l.a.keyR ?? 0) + r) % 4 + 4) % 4;
          ctx.drawImage(l.bmp, col * W, l.old.row * H, W, H, 0, (levels - 1) * LEVEL_PX - (l.a.h ?? 0) * LEVEL_PX, W, H);
        }
        ctx.restore();
      });
      return cell;
    });
  }

  private draw(): void {
    const gen = ++this.generation;
    const app = this.app, look = app.look(), name = app.lookName();
    const title = byId("stageTitle"), hint = byId("stageHint"), tiles = byId("tiles");
    if (!look || !name) {
      title.textContent = "—", hint.textContent = "Select a look.", tiles.replaceChildren();
      return;
    }
    const building = app.building();
    title.textContent = name;
    if (!building) {
      hint.textContent = `building "${look.building}" not found in iso-config/generator-building`;
      byId("view3dHint").textContent = "";
      tiles.replaceChildren(h("p", { class: "empty" }, `No building "${look.building}".`));
      return;
    }
    hint.textContent = `building ${look.building}, ${Object.keys(look.layers).length} layers`;
    this.draw3d(look, name);

    const kits = app.kitConfs();
    const { plans, problems } = planTiles(look, building, kits);
    const byTile = new Map(plans.map((p) => [p.tile, p]));
    // The empty layer X draws nothing: left out unless the look says something about the tile.
    const defs = buildingTiles(building).filter((t) => t.name && (t.layer !== "X" || byTile.has(t.name) || look.tiles[t.name]));
    byId("tilesHint").textContent = problems.length
      ? `${problems.length} problem(s): ${problems[0]}`
      : "one row per tile type: its 4 directions as the game draws them (slices of a level stacked)";

    const selected = app.tileName();
    const blocks = defs.map((def) => {
      const tile = def.name!, plan = byTile.get(tile);
      const active = tile === selected;
      const sub = plan
        ? `${plan.kitName}${plan.storeys !== undefined ? `, ${plan.storeys} storey` : ""}${plan.variants > 1 ? `, ${plan.variants} variants` : ""}`
        : look.tiles[tile]?.skip ? "skipped" : "no kit";
      const body = h("div", { class: "vb-tile-body" });
      const block = h(
        "div",
        { class: `vb-tile${active ? " is-active" : ""}${plan ? "" : " is-off"}`, attrs: { title: "Select this tile type" } },
        h("div", { class: "vb-tile-h" }, h("span", { class: "name mono" }, tile), h("span", { class: "badge" }, def.layer ?? "start"), h("span", { class: "hint" }, sub)),
        body,
      );
      block.addEventListener("click", () => app.select({ kind: "tile", look: name, tile }));
      return { def, plan, body, block, active };
    });
    // Keep the height while the rows are rebuilt: the page does not jump.
    tiles.style.minHeight = `${tiles.offsetHeight}px`;
    tiles.replaceChildren(...blocks.map((b) => b.block));

    let i = 0;
    const step = () => {
      const t0 = performance.now();
      while (i < blocks.length && performance.now() - t0 < 14) {
        if (gen !== this.generation) return;
        this.fillBlock(look, blocks[i++]);
      }
      if (i < blocks.length) setTimeout(step, 0);
      else {
        tiles.style.minHeight = "";
        blocks.find((b) => b.active)?.block.scrollIntoView({ block: "nearest" });
      }
    };
    setTimeout(step, 0);
  }

  /** Draws the rows of one tile block: variant 0 (all variants when the tile is selected), and the 2D stack on the left. */
  private fillBlock(
    look: LookConf,
    b: { def: ReturnType<typeof buildingTiles>[number]; plan: TilePlan | undefined; body: HTMLElement; active: boolean },
  ): void {
    const { def, plan, body, active } = b;
    if (!plan) {
      body.append(h("span", { class: "hint" }, "Nothing drawn: pick a kit for this tile or its layer."));
      if (!this.app.prefs.twoD) return;
    }
    try {
      const shown = plan ? (active ? plan.variants : 1) : 1;
      for (let v = 0; v < shown; v++) {
        const r = plan ? this.rendered(look, plan, v) : null;
        const two = this.app.prefs.twoD && v === 0 ? def.variants?.[0] : undefined;
        const twoLevels = two ? Math.max(1, ...two.assets.map((a) => Math.ceil((a.h ?? 0) + 1))) : 1;
        const levels = Math.max(r?.n ?? 1, twoLevels);
        const row = h("div", { class: "vb-row" });
        if (two) row.append(h("div", { class: "vb-dirs" }, ...this.cells2d(two, levels)));
        if (r) row.append(h("div", { class: "vb-dirs" }, ...this.dirCells(r, levels)));
        if (shown > 1) row.prepend(h("span", { class: "vb-var mono" }, `v${v}`));
        body.append(row);
      }
    } catch (e) {
      body.append(h("p", { class: "empty" }, `Cannot generate: ${(e as Error).message}`));
    }
  }
}

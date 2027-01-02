/// <reference lib="dom" />
/**
 * The rows of a sheet as the Asset Manager shows them: cells cut as the game cuts them on a checker backdrop, tagged
 * with their direction (and frame), animations playing their own frames, at the view --scale. The pieces are the Asset
 * Manager's (its slots are editable); SheetRows is the read-only view of them for the other tools.
 * Styles: libs/web/css/slots.css (and .checker, .anim-strip of base.css).
 *
 *   const view = new SheetRows((src) => `./api/image?path=${encodeURIComponent(src)}`);
 *   root.append(view.el);
 *   view.el.style.setProperty("--scale", "0.5");
 *   await view.show([{ config, labels }]);      // labels: those rows only
 */
import { assetCellName, assetCellSize, assetRowSpan, isAnimImgType, type TypeAssetCell, type TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { imageAtRow, slotCells, slotFrames, slotRows, slotSource } from "@iso-engine/asset/manager/model.ts";
import { animStrip, type AnimSettings, AnimTicker } from "../anim/animPreview.ts";
import { h } from "../dom.ts";
import { managerHref } from "../exportPanel.ts";
import { askServer } from "../appNav.ts";
import { BitmapCache } from "../http.ts";

/** The limits of the view zoom of the cells. */
export const VIEW_SCALE = { min: 0.1, max: 2 };

/** The box of a slot's cells: the canvas, the direction tags laid over it. */
export function shotNode(canvas: HTMLCanvasElement, tags: HTMLElement[], cols: number, span: number, w: number, high: number): HTMLElement {
  return h(
    "div",
    { class: "shot checker", style: { "--pxw": `${cols * w}px`, "--pxh": `${span * high}px`, "--cols": String(cols), "--span": String(span) } },
    canvas,
    h("div", { class: "tags" }, ...tags),
  );
}

export const tagNodes = (n: number): HTMLElement[] => Array.from({ length: n }, () => h("span", { class: "tag" }, h("b")));

/** Writes on each tag the cell under it. `used`: the row is an asset; `name`: its label. */
export function paintTags(tags: HTMLElement[], config: TypeAssetGroupConfig, row: number, name: string, used: boolean): void {
  const cols = tags.length / assetRowSpan(config.imgType), cells = slotCells(config, row);
  tags.forEach((tag, t) => {
    const cell: TypeAssetCell | undefined = cells.find((c) => c.col === t % cols && c.row === row + Math.floor(t / cols));
    tag.classList.toggle("off", !cell || !used);
    tag.firstElementChild!.textContent = !cell ? "–" : cell.frame === undefined ? cell.dir : `${cell.dir} ${cell.frame}`;
    tag.title = cell ? assetCellName(name, cell) : "not cut";
  });
}

/** Draws `cols` x `span` cells of `bitmap`, from row `row`, at the view zoom. */
export function drawCells(canvas: HTMLCanvasElement, bitmap: ImageBitmap | null, o: { row: number; cols: number; span: number; w: number; high: number; scale: number }): void {
  const zoom = o.scale * (globalThis.devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(o.cols * o.w * zoom));
  canvas.height = Math.max(1, Math.round(o.span * o.high * zoom));
  const g = bitmap && canvas.getContext("2d");
  if (!g) return;
  g.imageSmoothingQuality = "high";
  g.drawImage(bitmap, 0, o.row * o.high, o.cols * o.w, o.span * o.high, 0, 0, canvas.width, canvas.height);
}

/** The animation of the slot at `row`: direction d is row `srcRow` + d of its PNG, frame f column f. */
export function slotAnim(ticker: AnimTicker, settings: AnimSettings, config: TypeAssetGroupConfig, row: number, srcRow: number, bitmap: () => ImageBitmap | null): HTMLElement {
  const { w, h: high } = assetCellSize(config);
  return animStrip(
    ticker,
    settings,
    w,
    high,
    (dir, frame) => {
      const image = bitmap();
      return image ? { image, sx: frame * w, sy: (srcRow + dir) * high, sw: w, sh: high } : null;
    },
    slotFrames(config, row),
    // Out of the anim layout the frames are those of one direction.
    isAnimImgType(config.imgType) ? undefined : slotCells(config, row)[0].dir,
  );
}

/** A group to show: all its assets, or those of `labels`. */
export interface SheetPart {
  config: TypeAssetGroupConfig;
  labels?: ReadonlySet<string>;
}

const link = (src: string, text: string, title: string): HTMLAnchorElement => {
  const a = h("a", { href: managerHref(src), target: "_blank", title }, text);
  // Alone on its own port, the link points to the main server: known only after asking.
  void askServer().then(() => a.href = managerHref(src));
  return a;
};

export class SheetRows {
  readonly el = h("div", { class: "sheet-rows" });
  private readonly bitmaps = new BitmapCache();
  private readonly settings: AnimSettings = { play: true, fps: 8, axis: "all" };
  private readonly ticker = new AnimTicker(this.settings);
  private observer: IntersectionObserver | null = null;
  private draws = new Map<Element, () => void>();
  private parts: SheetPart[] = [];
  private seq = 0;

  constructor(private readonly urlOf: (src: string) => string) {}

  /** The view zoom: the cells are drawn again at it. */
  setScale(scale: number): void {
    this.el.style.setProperty("--scale", String(scale));
    void this.show(this.parts);
  }

  async show(parts: SheetPart[]): Promise<void> {
    const seq = ++this.seq;
    this.parts = parts;
    const loaded = await Promise.all(parts.map(async (part) => ({ part, bitmap: await this.bitmaps.get(this.urlOf(part.config.src)).catch(() => null) })));
    if (seq !== this.seq) return;
    this.observer?.disconnect();
    this.ticker.clear();
    this.draws.clear();
    this.observer = new IntersectionObserver((seen) => {
      for (const s of seen) {
        if (!s.isIntersecting) continue;
        this.observer?.unobserve(s.target);
        this.draws.get(s.target)?.();
      }
    }, { root: this.el, rootMargin: "300px 0px" });
    this.el.replaceChildren(...loaded.flatMap(({ part, bitmap }) => this.sheet(part, bitmap)));
    this.el.querySelectorAll("canvas").forEach((c) => this.draws.has(c) && this.observer!.observe(c));
  }

  private sheet({ config, labels }: SheetPart, bitmap: ImageBitmap | null): HTMLElement[] {
    const rows = slotRows(undefined, config).filter((r) => {
      const i = imageAtRow(config, r);
      return i >= 0 && (!labels || labels.has(config.images[i].label));
    });
    const head = h(
      "div",
      { class: "sheet-head" },
      h("b", null, config.src),
      h("span", { class: "hint" }, `${rows.length} asset${rows.length > 1 ? "s" : ""}`),
      link(config.src, "Asset Manager ↗", `Open ${config.src} in the Asset Manager`),
    );
    if (!bitmap) return [head, h("p", { class: "empty" }, `The picture ${config.src} cannot be read.`)];
    return [head, ...rows.map((row) => this.slot(config, row, bitmap))];
  }

  private slot(config: TypeAssetGroupConfig, row: number, bitmap: ImageBitmap): HTMLElement {
    const label = config.images[imageAtRow(config, row)].label;
    const { w, h: high } = assetCellSize(config), span = assetRowSpan(config.imgType);
    const src = slotSource(config.src, config, row), frames = slotFrames(config, row);
    let body: HTMLElement;
    if (isAnimImgType(config.imgType) || (frames ?? 1) > 1) body = slotAnim(this.ticker, this.settings, config, row, src.row, () => bitmap);
    else {
      const cols = frames ?? Math.max(1, Math.floor(bitmap.width / w), ...slotCells(config, row).map((c) => c.col + 1));
      const canvas = h("canvas"), tags = tagNodes(cols * span);
      paintTags(tags, config, row, label, true);
      this.draws.set(canvas, () => drawCells(canvas, bitmap, { row: src.row, cols, span, w, high, scale: Number(this.el.style.getPropertyValue("--scale")) || 0.5 }));
      body = shotNode(canvas, tags, cols, span, w, high);
    }
    return h(
      "div",
      { class: "slot" },
      h("div", { class: "slot-bar" }, h("span", { class: "rowno" }, `row ${row}`), link(`${config.src}@${label}`, label, `Open ${label} in the Asset Manager`)),
      body,
    );
  }
}

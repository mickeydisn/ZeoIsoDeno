/// <reference lib="dom" />
/**
 * A sheet as its game cuts it: one row for each picture of an Asset Manager group, its directions side by side, its
 * frames played. What is laid over another picture (a stock, the lights of the night, a level) is shown over it.
 *
 *   const view = new GroupView((src) => `./api/image?path=${encodeURIComponent(src)}`);
 *   root.append(view.el);
 *   await view.show(group);        // null: nothing
 */
import { assetCellSize, assetImageCells, assetImageSrc, type TypeAssetGroupConfig, type TypeAssetImageConfig } from "@iso-engine/asset/sheetConfig.ts";
import { h } from "../dom.ts";

const FPS = 6;

/** The label a picture is laid over (libs/engine/generator/voxelBuilding/placeable/iso/sheet.ts), or "". */
export function underOf(image: Pick<TypeAssetImageConfig, "label" | "whole">): string {
  const [, what, id] = /^(fill|lit|lvl|part)_(.+?)(?:_\d)?$/.exec(image.label) ?? [];
  return !what || image.whole ? "" : `${what === "part" ? "base" : "bld"}_${id}`;
}

export class GroupView {
  readonly el = h("div", { class: "group-view" });
  private pictures = new Map<string, Promise<HTMLImageElement>>();
  private draws: ((frame: number) => void)[] = [];
  private seq = 0;

  constructor(private readonly urlOf: (src: string) => string) {
    let last = -1;
    const loop = (t: number) => {
      const frame = Math.floor(t / 1000 * FPS);
      if (frame !== last && this.el.offsetParent) last = frame, this.draws.forEach((d) => d(frame));
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private picture(src: string): Promise<HTMLImageElement> {
    let p = this.pictures.get(src);
    if (!p) {
      const img = new Image();
      img.src = this.urlOf(src);
      this.pictures.set(src, p = img.decode().then(() => img));
    }
    return p;
  }

  /** Shows the groups one after the other; a picture that cannot be read is told in the view. */
  async show(groups: TypeAssetGroupConfig | TypeAssetGroupConfig[] | null): Promise<void> {
    const seq = ++this.seq;
    this.draws = [], this.el.replaceChildren();
    for (const group of groups ? [groups].flat() : []) {
      let rows: HTMLElement[];
      const draws: typeof this.draws = [];
      try {
        rows = await this.rows(group, draws);
      } catch {
        rows = [h("p", { class: "empty" }, `The picture of ${group.group} cannot be read.`)];
      }
      if (seq !== this.seq) return;
      this.el.append(...rows), this.draws.push(...draws);
    }
  }

  private async rows(group: TypeAssetGroupConfig, draws: typeof this.draws): Promise<HTMLElement[]> {
    const sheets = new Map(await Promise.all([...new Set(group.images.map((i) => assetImageSrc(group, i)))].map(async (src) => [src, await this.picture(src)] as const)));
    const { w, h: high } = assetCellSize(group), byLabel = new Map(group.images.map((image, i) => [image.label, { image, i }]));
    const cellsOf = (image: TypeAssetImageConfig, i: number) => ({ img: sheets.get(assetImageSrc(group, image))!, cells: assetImageCells(group.imgType, image, i) });
    return group.images.map((image, i) => {
      const own = cellsOf(image, i), under = byLabel.get(underOf(image)), base = under && cellsOf(under.image, under.i);
      const dirs = [...new Set(own.cells.map((c) => c.dir))], count = own.cells.length / dirs.length;
      const shown = dirs.map((dir) => {
        const frames = own.cells.filter((c) => c.dir === dir), below = base?.cells.find((c) => c.dir === dir);
        const canvas = h("canvas", { title: `${image.label}_${dir}` });
        canvas.width = w, canvas.height = high;
        const ctx = canvas.getContext("2d")!;
        const draw = (frame: number) => {
          const c = frames[frame % frames.length];
          ctx.clearRect(0, 0, w, high);
          if (base && below) ctx.drawImage(base.img, below.col * w, below.row * high, w, high, 0, 0, w, high);
          ctx.drawImage(own.img, c.col * w, c.row * high, w, high, 0, 0, w, high);
        };
        draw(0);
        if (frames.length > 1) draws.push(draw);
        return h("figure", null, canvas, h("figcaption", null, dir));
      });
      const words = `${dirs.length} direction${dirs.length > 1 ? "s" : ""}${count > 1 ? `, ${count} frames` : ""}`;
      return h("section", { class: "group-row" }, h("h3", null, image.label, h("span", { class: "hint" }, words)), h("div", { class: "group-cells" }, ...shown));
    });
  }
}

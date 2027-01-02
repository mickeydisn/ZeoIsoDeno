/** What the configs say of the sheets: each label, its sheet and its cells; and the reading of a whole name. */
import { shapeOf } from "@iso-engine/asset/pixelCells.ts";
import {
  type TypeAssetGroupConfig,
  type TypeAssetImageConfig,
  assetCellSize,
  assetImageCells,
  assetImageSrc,
  assetSrcPath,
  reducedSrcPath,
} from "@iso-engine/asset/sheetConfig.ts";
import type { CellShape } from "@iso-engine/iso/cell.ts";
import type { SceneDir } from "@iso-game/protocol/scene.ts";
import type { Sheet } from "./sheetFile.ts";

export type GroupConfig = TypeAssetGroupConfig & { anchor?: [number, number] };
export type ImageConfig = TypeAssetImageConfig & { anchor?: [number, number] };

type At = { col: number; row: number };
export interface Label {
  sheet: Sheet;
  shape: CellShape;
  /** "NE" or "NE_2" -> column, row. */
  cells: Map<string, At>;
  frames: number;
  anim: ImageConfig["anim"];
  whole?: boolean;
}

const NEXT: Record<SceneDir, SceneDir> = { N: "NW", W: "SW", S: "SE", E: "NE", NE: "NE", NW: "NW", SW: "SW", SE: "SE" };
const NAME = /^(.*?)_(NE|NW|SE|SW|N|E|S|W)(?:_(\d+))?$/;

/** Where a label has the cell of this side and frame, else the nearest it has. */
export const cellAt = ({ cells }: Label, dir: SceneDir, frame: string | undefined): At =>
  cells.get(`${dir}_${frame}`) ?? cells.get(dir) ?? cells.get(NEXT[dir]) ?? [...cells.values()][0];

export class SheetLabels {
  private labels = new Map<string, Label>();
  readonly sheets = new Map<string, Sheet>();
  /** Some sheets are read made smaller: they weigh little, so they stay open rather than be read again. */
  lean = false;

  constructor(private origin: string, private scale: number, private art: boolean) {}

  get(label: string): Label | undefined {
    return this.labels.get(label);
  }

  has(label: string): boolean {
    return this.labels.has(label);
  }

  /** Learns the labels of these groups; loads nothing. */
  learn(groups: GroupConfig[]): void {
    for (const g of groups) {
      const { w, h } = assetCellSize(g);
      (g.images ?? []).forEach((image: ImageConfig, i) => {
        const sheet = this.sheetOf(assetImageSrc(g, image), image);
        const cells = new Map<string, At>();
        let frames = 1;
        for (const c of assetImageCells(g.imgType, image, i)) {
          cells.set(c.frame === undefined ? c.dir : `${c.dir}_${c.frame}`, c);
          if (!c.frame) cells.set(c.dir, c);
          frames = Math.max(frames, (c.frame ?? 0) + 1);
          sheet.mb = Math.max(sheet.mb, (c.col + 1) * w * (c.row + 1) * h * 4 / 1e6 / (sheet.reduced ?? 1) ** 2);
        }
        this.labels.set(image.label, { sheet, shape: shapeOf(g, image), cells, frames, anim: image.anim, whole: image.whole });
      });
    }
  }

  private sheetOf(src: string, image: ImageConfig): Sheet {
    let sheet = this.sheets.get(src);
    if (sheet) return sheet;
    const unit = Math.round(1 / this.scale), reduced = this.art && image.reduced?.includes(unit) ? unit : undefined;
    const full = `${this.origin}/${assetSrcPath(src)}`, url = reduced ? `${this.origin}/${reducedSrcPath(src, reduced)}` : full;
    this.sheets.set(src, sheet = { url, full, reduced, state: "known", mb: 0, wanted: new Set(), ahead: new Set() });
    if (reduced) this.lean = true;
    return sheet;
  }

  /** A whole name, `<label>_<DIR>[_<frame>][#<filter>]`: its label, its side, its frame and its filter. */
  read(name: string) {
    const hash = name.indexOf("#"), plain = hash < 0 ? name : name.slice(0, hash);
    const m = NAME.exec(plain), whole = this.labels.get(plain), label = whole ? plain : m?.[1] ?? plain;
    return { label, l: whole ?? this.labels.get(label), dir: (whole ? "NE" : m?.[2] ?? "NE") as SceneDir, frame: whole ? undefined : m?.[3], filter: hash < 0 ? "" : name.slice(hash + 1), still: hash < 0 && !(!whole && Number(m?.[3]) > 0) };
  }
}

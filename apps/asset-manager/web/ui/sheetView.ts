/// <reference lib="dom" />
/**
 * Center: the asset slots of the selected sheet (a row, two for perso, eight
 * for anim), or of the selected animation folder (one file each). Each slot: use it or not, its label (empty: the default one),
 * 8 directions, and its cells cut as the game cuts them, tagged with their
 * direction (and frame). With the anim layout and Play on (inspector), a slot
 * shows its animation instead: one canvas per direction of the axis.
 *
 * Slots are rebuilt when the sheet, layout or zoom change; otherwise they are
 * updated in place (inputs keep focus). Cells are drawn when scrolled into view.
 */
import { byId, h } from "../../../../libs/web/dom.ts";
import {
  assetCellName,
  assetCellSize,
  assetRowSpan,
  isAnimImgType,
} from "@iso-engine/asset/sheetConfig.ts";
import { animStrip } from "../../../../libs/web/animPreview.ts";
import {
  duplicateLabels,
  imageAtRow,
  isFolderConf,
  newConfig,
  rowOutside,
  setRow8Axes,
  setRowLabel,
  setRowUsed,
  sheetCols,
  slotCells,
  slotFileIndex,
  slotLabel,
  slotRows,
  slotSource,
} from "@iso-engine/asset/manager/model.ts";
import type { SheetItem, TypeAssetGroupConfig } from "../types.ts";
import type { AppContext } from "./context.ts";

interface SlotRefs {
  node: HTMLElement;
  use: HTMLInputElement;
  label: HTMLInputElement;
  axes: HTMLInputElement;
  axesBox: HTMLElement;
  note: HTMLElement;
  tags: HTMLElement[];
}

export class SheetView {
  private readonly root = byId("rows");
  private slots = new Map<number, SlotRefs>();
  private key = "";
  private observer: IntersectionObserver | null = null;

  constructor(private readonly ctx: AppContext) {
    this.root.addEventListener("change", (event) => {
      const input = event.target as HTMLInputElement;
      const row = Number(input.closest<HTMLElement>("[data-row]")?.dataset.row);
      if (Number.isNaN(row)) return;
      const slot = this.slots.get(row);
      if (input.dataset.use !== undefined) {
        ctx.edit((e) =>
          setRowUsed(e.config, row, input.checked, slot?.label.value)
        );
      } else if (input.dataset.label !== undefined) {
        ctx.edit((e) => setRowLabel(e.config, row, input.value));
      } else if (input.dataset.axes !== undefined) {
        ctx.edit((e) => setRow8Axes(e.config, row, input.checked));
      }
    });
  }

  render(force = false): void {
    const item = this.ctx.selectedItem();
    const entry = this.ctx.currentEntry();
    const title = byId("sheetTitle");
    const hint = byId("sheetHint");
    if (!item) {
      this.clear();
      title.textContent = "No sheet";
      hint.textContent = "Pick a sheet on the left.";
      return;
    }
    // No config yet: show the sheet as a new config would cut it.
    const config = entry?.config ??
      newConfig(item.path, this.ctx.state.entries);
    title.textContent = item.path;
    hint.textContent = this.hintText(item, config, !!entry);

    const rows = slotRows(item.sheet, config);
    const cols = this.colCount(item, config, rows);
    const { w, h: ch } = assetCellSize(config);
    const { anim } = this.ctx.state;
    const key = [
      item.path,
      entry ? this.ctx.state.entries.indexOf(entry) : -1,
      config.imgType,
      w,
      ch,
      cols,
      this.ctx.state.scale,
      rows.join(","),
      this.playing(config) ? `anim:${anim.axis}` : "",
    ].join("|");
    if (force || key !== this.key) this.build(item, config, rows, cols);
    this.key = key;
    this.refresh(item, config, !!entry);
  }

  private hintText(
    item: SheetItem,
    config: TypeAssetGroupConfig,
    hasConfig: boolean,
  ): string {
    if (!item.sheet) {
      return `PNG not found in ${this.ctx.state.imageDir}: the game cannot load "${config.group}".`;
    }
    const { w, h: ch } = assetCellSize(config);
    if (item.sheet.files) {
      const n = item.sheet.files.length;
      const folder = `Animation folder · ${n} animation${
        n === 1 ? "" : "s"
      } (anim-1…${n}.png) of ${item.sheet.width}×${item.sheet.height}px`;
      return hasConfig
        ? `${folder}. Untick an animation to leave it out; an empty label takes the default name.`
        : `${folder}. No config: the game does not load it. Create one on the right.`;
    }
    const size = `${item.sheet.width}×${item.sheet.height}px · ${
      sheetCols(item.sheet, config)
    } × ${Math.floor(item.sheet.height / ch)} cells of ${w}×${ch}`;
    return hasConfig
      ? `${size}. Untick a row to leave it out; an empty label takes the default name.`
      : `${size}. No config: the game does not load this sheet. Create one on the right.`;
  }

  /** Columns to draw: the sheet's, and any the layout uses beyond them. */
  private colCount(
    item: SheetItem,
    config: TypeAssetGroupConfig,
    rows: number[],
  ): number {
    const used = rows.flatMap((r) =>
      slotCells(config, r).map((c) => c.col + 1)
    );
    return Math.max(sheetCols(item.sheet, config), ...used, 1);
  }

  /** True when the slots show their animation (anim layout, Play on). */
  private playing(config: TypeAssetGroupConfig): boolean {
    return isAnimImgType(config.imgType) && this.ctx.state.anim.play;
  }

  private clear(): void {
    this.observer?.disconnect();
    this.ctx.ticker.clear();
    this.slots.clear();
    this.key = "";
    this.root.replaceChildren();
  }

  private build(
    item: SheetItem,
    config: TypeAssetGroupConfig,
    rows: number[],
    cols: number,
  ): void {
    const scrollTop = this.root.scrollTop;
    this.clear();
    const span = assetRowSpan(config.imgType);
    const { w, h: ch } = assetCellSize(config);
    this.observer = new IntersectionObserver((seen) => {
      for (const s of seen) {
        if (!s.isIntersecting) continue;
        this.observer?.unobserve(s.target);
        void this.draw(s.target as HTMLCanvasElement, item, config, cols, span);
      }
    }, { root: this.root, rootMargin: "400px 0px" });

    const playing = this.playing(config);
    for (const row of rows) {
      const tags = playing
        ? []
        : Array.from({ length: cols * span }, () =>
          h("span", { class: "tag" }, h("b")));
      const canvas = h("canvas", { dataset: { row: String(row) } });
      const refs: SlotRefs = {
        node: h("div", { class: "slot", dataset: { row: String(row) } }),
        use: h("input", { type: "checkbox", dataset: { use: "" } }),
        label: h("input", {
          type: "text",
          class: "label",
          dataset: { label: "" },
          autocomplete: "off",
          spellcheck: false,
          attrs: { "aria-label": `Label of row ${row}` },
        }),
        axes: h("input", { type: "checkbox", dataset: { axes: "" } }),
        axesBox: h("label", {
          class: "check",
          title: "Cut 4 more cells: N W S E (columns 5 to 8)",
        }),
        note: h("span"),
        tags,
      };
      refs.axesBox.append(refs.axes, " 8 dir");
      refs.node.append(
        h(
          "div",
          { class: "slot-bar" },
          h(
            "span",
            { class: "rowno" },
            isFolderConf(config)
              ? `anim-${slotFileIndex(config, row) + 1}`
              : span > 1
              ? `rows ${row}-${row + span - 1}`
              : `row ${row}`,
          ),
          h("label", { class: "check" }, refs.use, " Use"),
          refs.label,
          refs.axesBox,
          refs.note,
        ),
        playing ? this.animNode(item, config, row) : h(
          "div",
          {
            class: "shot checker",
            style: {
              "--pxw": `${cols * w}px`,
              "--pxh": `${span * ch}px`,
              "--cols": String(cols),
              "--span": String(span),
            },
          },
          canvas,
          h("div", { class: "tags" }, ...tags),
        ),
      );
      this.slots.set(row, refs);
      this.root.append(refs.node);
      if (!playing) this.observer.observe(canvas);
    }
    if (!rows.length) {
      this.root.append(
        h(
          "p",
          { class: "empty" },
          item.sheet ? "The sheet is smaller than one cell." : "No asset.",
        ),
      );
    }
    this.root.scrollTop = scrollTop;
  }

  /** The animation of the slot at `row`: direction d is row row + d of its PNG, frame f column f. */
  private animNode(
    item: SheetItem,
    config: TypeAssetGroupConfig,
    row: number,
  ): HTMLElement {
    const { w, h: ch } = assetCellSize(config);
    const src = slotSource(item.path, config, row);
    let bitmap: ImageBitmap | null = null;
    if (item.sheet && !rowOutside(item.sheet, config, row)) {
      this.ctx.sheets.get(src.path).then((b) => {
        bitmap = b;
        this.ctx.ticker.invalidate();
      }).catch((error) =>
        this.ctx.setStatus(
          `Could not draw ${src.path}: ${(error as Error).message}`,
          "error",
        )
      );
    }
    return animStrip(
      this.ctx.ticker,
      this.ctx.state.anim,
      w,
      ch,
      (dir, frame) =>
        bitmap
          ? {
            image: bitmap,
            sx: frame * w,
            sy: (src.row + dir) * ch,
            sw: w,
            sh: ch,
          }
          : null,
    );
  }

  /** Draws the slot's cells from the sheet, at the view zoom. */
  private async draw(
    canvas: HTMLCanvasElement,
    item: SheetItem,
    config: TypeAssetGroupConfig,
    cols: number,
    span: number,
  ): Promise<void> {
    if (!item.sheet) return;
    const row = Number(canvas.dataset.row);
    const { w, h: ch } = assetCellSize(config);
    const zoom = this.ctx.state.scale * (globalThis.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(cols * w * zoom));
    canvas.height = Math.max(1, Math.round(span * ch * zoom));
    // A folder slot whose file is missing stays empty.
    if (item.sheet.files && rowOutside(item.sheet, config, row)) return;
    const src = slotSource(item.path, config, row);
    try {
      const bitmap = await this.ctx.sheets.get(src.path);
      const g = canvas.getContext("2d");
      if (!g) return;
      g.imageSmoothingQuality = "high";
      g.drawImage(
        bitmap,
        0,
        src.row * ch,
        cols * w,
        span * ch,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    } catch (error) {
      this.ctx.setStatus(
        `Could not draw ${src.path}: ${(error as Error).message}`,
        "error",
      );
    }
  }

  /** Updates the slots in place from the config. */
  private refresh(
    item: SheetItem,
    config: TypeAssetGroupConfig,
    hasConfig: boolean,
  ): void {
    const dups = duplicateLabels(this.ctx.state.entries);
    const fixedDirs = config.imgType === "perso" ||
      isAnimImgType(config.imgType);
    for (const [row, s] of this.slots) {
      const i = imageAtRow(config, row);
      const image = i >= 0 ? config.images[i] : undefined;
      const outside = !!item.sheet && rowOutside(item.sheet, config, row);

      s.node.classList.toggle("is-off", !image);
      s.node.classList.toggle("is-bad", !!image && outside);
      s.use.checked = !!image;
      s.use.disabled = !hasConfig;
      s.label.disabled = !hasConfig;
      s.label.placeholder = slotLabel(config, row);
      if (document.activeElement !== s.label) {
        s.label.value = image?.label ?? "";
      }
      s.axesBox.hidden = fixedDirs;
      s.axes.checked = !!image?.["8axes"];
      s.axes.disabled = !image;

      // A label used twice: the game keeps only one of the two assets.
      const users = image ? dups.get(image.label) : undefined;
      const elsewhere = [...new Set(users?.filter((g) => g !== config.group))];
      s.label.classList.toggle("dup", !!users);
      s.note.className = outside && image ? "err" : "warn";
      s.note.textContent = outside && image
        ? (item.sheet?.files ? "file missing" : "outside the sheet")
        : users
        ? (elsewhere.length
          ? `label also in ${elsewhere.join(", ")}`
          : "label twice in this group")
        : "";

      const cols = s.tags.length / assetRowSpan(config.imgType);
      const cells = slotCells(config, row);
      s.tags.forEach((tag, t) => {
        const cell = cells.find((c) =>
          c.col === t % cols && c.row === row + Math.floor(t / cols)
        );
        tag.classList.toggle("off", !cell || !image);
        tag.firstElementChild!.textContent = !cell
          ? "–"
          : cell.frame === undefined
          ? cell.dir
          : `${cell.dir} ${cell.frame}`;
        tag.title = cell
          ? assetCellName(image?.label || slotLabel(config, row), cell)
          : "not cut";
      });
    }
  }
}

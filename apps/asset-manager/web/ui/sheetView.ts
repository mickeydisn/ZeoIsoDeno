/// <reference lib="dom" />
/**
 * Center: the asset slots of the selected sheet (a row, two for perso, eight
 * for anim), or of the selected animation folder (one file each). Each slot: use it or not, its label (empty: the default one),
 * 8 directions, and its cells cut as the game cuts them, tagged with their
 * direction (and frame). With the anim layout and Play on (inspector), a slot
 * shows its animation instead: one canvas per direction of the axis. An asset
 * with its own `frames` shows and plays those only; so does a one-row asset of
 * several frames (one direction).
 *
 * Slots are rebuilt when the sheet, layout or zoom change; otherwise they are
 * updated in place (inputs keep focus). Cells are drawn when scrolled into view.
 */
import { byId, h } from "../../../../libs/web/dom.ts";
import { lineIcon } from "../../../../libs/web/icons.ts";
import {
  assetCellName,
  assetCellSize,
  assetRowSpan,
  isAnimImgType,
} from "@iso-engine/asset/sheetConfig.ts";
import { animStrip } from "../../../../libs/web/anim/animPreview.ts";
import { appHref } from "../../../../libs/web/appNav.ts";
import { describeUses, useLink } from "@iso-engine/generator/building/assets/usage.ts";
import {
  duplicateLabels,
  imageAtRow,
  isFolderConf,
  moveImage,
  newConfig,
  rowOutside,
  setRow8Axes,
  setRowLabel,
  setRowUsed,
  sheetCols,
  slotCells,
  slotFileIndex,
  slotFrames,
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
  /** The buildings that draw the label (link to the Building Asset Editor). */
  used: HTMLAnchorElement;
  /** Times the chosen save uses the asset. */
  times: HTMLElement;
  /** The map's biomes can place the asset. */
  nature: HTMLElement;
  tags: HTMLElement[];
}

export class SheetView {
  private readonly root = byId("rows");
  private slots = new Map<number, SlotRefs>();
  private key = "";
  private observer: IntersectionObserver | null = null;

  constructor(private readonly ctx: AppContext) {
    this.bindReorder();
    this.root.addEventListener("change", (event) => {
      const input = event.target as HTMLInputElement;
      const row = Number(input.closest<HTMLElement>("[data-row]")?.dataset.row);
      if (Number.isNaN(row)) return;
      const slot = this.slots.get(row);
      const labelAt = (c: TypeAssetGroupConfig) => c.images[imageAtRow(c, row)]?.label;
      if (input.dataset.use !== undefined) {
        ctx.edit((e) => {
          const old = labelAt(e.config);
          if (!input.checked && old && !ctx.confirmDrop([old], "Leave out this asset")) {
            input.checked = true;
            return false;
          }
          return setRowUsed(e.config, row, input.checked, slot?.label.value);
        });
      } else if (input.dataset.label !== undefined) {
        ctx.edit((e) => {
          const old = labelAt(e.config);
          if (!setRowLabel(e.config, row, input.value)) return false;
          const now = labelAt(e.config);
          if (old && now && old !== now) ctx.confirmRename(e, old, now);
          return true;
        });
      } else if (input.dataset.axes !== undefined) {
        ctx.edit((e) => setRow8Axes(e.config, row, input.checked));
      }
    });
  }

  /** Drag a used slot (by its grip) to reorder the assets; the order is saved in the config. */
  private bindReorder(): void {
    let dragged: number | null = null;
    const clear = () =>
      this.root.querySelectorAll(".is-insert, .is-dragging").forEach((n) =>
        n.classList.remove("is-insert", "is-dragging")
      );
    /** The slot a drop at `y` goes before (null: after the last). */
    const target = (y: number): HTMLElement | null => {
      for (const n of this.root.querySelectorAll<HTMLElement>(".slot")) {
        const r = n.getBoundingClientRect();
        if (y < r.top + r.height / 2) return n;
      }
      return null;
    };
    this.root.addEventListener("dragstart", (event) => {
      const grip = (event.target as Element).closest<HTMLElement>(".grip");
      const slot = grip?.closest<HTMLElement>(".slot");
      if (!grip || !slot) return;
      dragged = Number(slot.dataset.row);
      event.dataTransfer?.setData("text/plain", String(dragged));
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setDragImage(slot, 10, 10);
      }
      slot.classList.add("is-dragging");
    });
    this.root.addEventListener("dragover", (event) => {
      if (dragged === null) return;
      event.preventDefault();
      clear();
      this.root.querySelector(`.slot[data-row="${dragged}"]`)?.classList.add(
        "is-dragging",
      );
      (target(event.clientY) ?? this.root.querySelector(".slot:last-child"))
        ?.classList.add(target(event.clientY) ? "is-insert" : "is-insert-end");
    });
    this.root.addEventListener("dragend", () => {
      dragged = null;
      clear();
      this.root.querySelector(".is-insert-end")?.classList.remove(
        "is-insert-end",
      );
    });
    this.root.addEventListener("drop", (event) => {
      if (dragged === null) return;
      event.preventDefault();
      const row = dragged;
      const before = target(event.clientY)?.dataset.row;
      dragged = null;
      clear();
      this.root.querySelector(".is-insert-end")?.classList.remove(
        "is-insert-end",
      );
      const item = this.ctx.selectedItem();
      this.ctx.edit((e) =>
        moveImage(
          e.config,
          item?.sheet,
          row,
          before === undefined ? null : Number(before),
        ), { rows: true });
    });
  }

  /** Scrolls to the slot of `row` and marks it (a deep link to one label). */
  reveal(row: number): void {
    const node = this.slots.get(row)?.node;
    node?.classList.add("is-asked");
    node?.scrollIntoView({ block: "center" });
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

    // With a save chosen: only the rows of the assets it uses.
    const save = this.ctx.state.save;
    const rows = slotRows(item.sheet, config).filter((r) => {
      const label = config.images[imageAtRow(config, r)]?.label;
      return !save || save.counts.has(label) || !!save.nature?.has(label);
    });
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
      `${save?.key ?? ""}${save?.nature ? "+nature" : ""}`,
      rows.map((r) => `${slotFrames(config, r) ?? ""}${this.playing(config, r) ? "p" : ""}`).join(","),
      anim.play ? `anim:${anim.axis}` : "",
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

  /** True when the slot at `row` shows its animation (Play on: the anim layout, or a one-row asset of several frames). */
  private playing(config: TypeAssetGroupConfig, row: number): boolean {
    return this.ctx.state.anim.play && (isAnimImgType(config.imgType) || (slotFrames(config, row) ?? 1) > 1);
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
        const canvas = s.target as HTMLCanvasElement;
        void this.draw(canvas, item, config, Number(canvas.dataset.cols), span);
      }
    }, { root: this.root, rootMargin: "400px 0px" });

    for (const row of rows) {
      const playing = this.playing(config, row);
      // An asset with its own frames: its columns only, not the sheet's (those of its longest neighbour).
      const slotCols = slotFrames(config, row) ?? cols;
      const tags = playing
        ? []
        : Array.from({ length: slotCols * span }, () =>
          h("span", { class: "tag" }, h("b")));
      const canvas = h("canvas", { dataset: { row: String(row), cols: String(slotCols) } });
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
        used: h("a", { class: "used-by", hidden: true }),
        times: h("span", { class: "times" }),
        nature: h("span", { class: "nature", hidden: true }, lineIcon("leaf", 14)),
        tags,
      };
      refs.axesBox.append(refs.axes, " 8 dir");
      refs.node.append(
        h(
          "div",
          { class: "slot-bar" },
          h("span", {
            class: "grip",
            draggable: true,
            title: "Drag to reorder the assets",
            attrs: { "aria-label": "Drag to reorder" },
          }, "⠿"),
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
          refs.used,
          refs.times,
          refs.nature,
        ),
        playing ? this.animNode(item, config, row) : h(
          "div",
          {
            class: "shot checker",
            style: {
              "--pxw": `${slotCols * w}px`,
              "--pxh": `${span * ch}px`,
              "--cols": String(slotCols),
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
          this.ctx.state.save ? `${this.ctx.state.save.name} uses nothing of this sheet.` : item.sheet ? "The sheet is smaller than one cell." : "No asset.",
        ),
      );
    }
    this.root.scrollTop = scrollTop;
  }

  /** The animation of the slot at `row`: direction d is row row + d of its PNG (one row: that row), frame f column f. */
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
      slotFrames(config, row),
      // Out of the anim layout the frames are those of one direction.
      isAnimImgType(config.imgType) ? undefined : slotCells(config, row)[0].dir,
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
      s.node.querySelector(".grip")?.toggleAttribute("hidden", !image);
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

      const times = image && this.ctx.state.save?.counts.get(image.label);
      s.times.textContent = times ? `×${times}` : "";
      s.times.title = times ? `Used ${times} time${times > 1 ? "s" : ""} in ${this.ctx.state.save!.name}` : "";

      const biomes = image && this.ctx.state.save?.nature?.get(image.label);
      s.nature.hidden = !biomes;
      s.nature.title = biomes ? `Nature of the map: ${[...biomes].sort().join(", ")}` : "";

      // Drawn by buildings: a mark, its tiles in the title, a link to the first one.
      const uses = image ? this.ctx.state.usage[image.label] ?? [] : [];
      s.used.hidden = !uses.length;
      if (uses.length) {
        const buildings = new Set(uses.map((u) => u.name));
        s.used.textContent = `▦ ${buildings.size} building${buildings.size > 1 ? "s" : ""}`;
        s.used.title = `Drawn by ${describeUses(uses)}. Open it there.`;
        s.used.href = appHref(useLink(uses[0]));
      }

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

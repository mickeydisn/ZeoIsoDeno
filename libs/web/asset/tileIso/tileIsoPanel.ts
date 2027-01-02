/// <reference lib="dom" />
/**
 * The two "Tile iso" sections of the right menu (Sheet Editor):
 *  - setEl, "Tile iso set": what the guide shows (tile, form), and the form
 *    of the selected row: a preset, its details (folded by default: kind,
 *    turn, size, place), its mask, the rows a slope or a wall generates (when the
 *    target has `derive`), and giving them to every row.
 *  - applyEl, "Tile iso apply": the auto fit of the row's cells onto the
 *    form.
 * The app owns the conf: the panel shows the one it is given (set) and
 * reports each edit (hooks). Options live in
 * @iso-engine/asset/tileIso/tileIsoConfig.ts.
 *
 *   const panel = new TileIsoPanel({ store: "my-app-tile-iso", applyAll: "…", guides }, hooks);
 *   inspector.append(panel.setEl, panel.applyEl);
 *   panel.set({ conf, label: "row 3", cell: true });   // or panel.set(null, "Select a row")
 */
import { h, readLocal, writeIdle, writeLocal } from "../../dom.ts";
import { clampNum, type NumRange, typedNum } from "@iso-engine/core/num.ts";
import {
  FIT_MODES,
  type FitMode,
  FORM_KINDS,
  type FormKind,
  isSloped,
  MASK_MODES,
  type MaskMode,
  presetById,
  presetOf,
  TILE_ISO_PRESETS,
  TILE_ISO_RANGE as R,
  TILE_ISO_STEP as STEP,
  type TileIsoConf,
  type TileIsoForm,
} from "@iso-engine/asset/tileIso/tileIsoConfig.ts";
import {
  defaultTileIso,
  normalizeTileIso,
} from "@iso-engine/asset/tileIso/model.ts";
import {
  canDerive,
  DERIVE_KINDS,
  deriveFamily,
  type DeriveKind,
  deriveKindsOf,
} from "@iso-engine/asset/tileIso/derive.ts";
import { GuideChecks, type TileIsoGuides } from "./tileIsoGuides.ts";

export interface TileIsoPanelHooks {
  /** The conf of the row was edited. */
  onChange(conf: TileIsoConf): void;
  /** Fit the selected cell, or every cell of the row (`sameScale`: one scale for all its directions). */
  onFit(mode: FitMode, scope: "cell" | "row", sameScale: boolean): void;
  /** Give this conf to every row of the sheet. */
  onApplyAll(conf: TileIsoConf): void;
  /** The rows a slope or a wall row generates were changed (target with `derive` only). */
  onDerive?(kinds: DeriveKind[]): void;
}

export interface TileIsoTarget {
  conf: TileIsoConf;
  /** What is edited, in the sections' titles ("row 3"). */
  label: string;
  /** A cell is selected: Fit cell works. */
  cell: boolean;
  /** The conf a reset goes back to (default: a cube). */
  reset?: TileIsoConf;
  /** The rows this slope or wall row generates (tileIso/derive.ts); undefined: not offered. */
  derive?: DeriveKind[];
}

export interface TileIsoPanelOptions {
  /** localStorage key of the fit mode and "same scale". */
  store: string;
  /** Text of the apply-to-all button ("Give it to every row"). */
  applyAll: string;
  /** The guide checks shown at the top of "Tile iso set". */
  guides: TileIsoGuides;
}

const CUSTOM = "";
type NumKey = "w" | "d" | "h" | "x" | "y" | "z" | "t" | "b";

export class TileIsoPanel {
  readonly setEl: HTMLDetailsElement;
  readonly applyEl: HTMLDetailsElement;
  /** The guide checks (sync them after restoring the app's settings). */
  readonly guides: GuideChecks;
  private target: TileIsoTarget | null = null;
  private readonly setLabel = h("span", { class: "hint" });
  private readonly applyLabel = h("span", { class: "hint" });
  private readonly setEmpty = h("p", { class: "hint" });
  private readonly applyEmpty = h("p", { class: "hint" });
  private readonly setBody = h("div", { class: "inspector-body flush" });
  private readonly applyBody = h("div", { class: "inspector-body flush" });
  private readonly preset = h("select", {
    title: "The form of the row: pick the closest, tune it in Details",
  });
  private readonly details = h("details", {
    class: "disclose tile-iso-details",
  });
  private readonly kind = h("select");
  private readonly nums: Record<NumKey, HTMLInputElement>;
  private readonly thick: HTMLLabelElement;
  private readonly start: HTMLLabelElement;
  private readonly rot = h("select", {
    title: "Quarter turns of the form in the NE cell",
  });
  private readonly turn = h("input", { type: "checkbox" });
  private readonly mask = h("select");
  private readonly margin = h("input", {
    type: "number",
    attrs: { min: String(R.margin.min), max: String(R.margin.max), step: "1" },
  });
  private readonly fitMode = h("select");
  private readonly sameScale = h("input", { type: "checkbox" });
  private readonly fitCell = h("button", {
    type: "button",
    title: "Shift / scale the selected cell onto the form",
  }, "Fit cell");
  private readonly fitRow = h("button", {
    type: "button",
    class: "primary",
    title: "Shift / scale every cell of the row onto the form",
  }, "Fit row");
  private readonly applyAll: HTMLButtonElement;
  private readonly deriveBox = h("div", { class: "tile-iso-derive" });
  private readonly deriveHint = h("p", { class: "hint" });
  private readonly deriveChecks = new Map<DeriveKind, HTMLInputElement>();
  private readonly deriveLabels = new Map<DeriveKind, HTMLElement>();
  private readonly reset = h("button", {
    type: "button",
    class: "danger",
    title: "Back to the default form, no mask",
  }, "Reset form");

  constructor(
    private readonly opt: TileIsoPanelOptions,
    private readonly hooks: TileIsoPanelHooks,
  ) {
    const num = (range: NumRange, step: number, title: string) =>
      h("input", {
        type: "number",
        title,
        attrs: {
          min: String(range.min),
          max: String(range.max),
          step: String(step),
        },
      });
    this.nums = {
      w: num(
        R.size,
        STEP.size,
        "Width of the footprint, in tiles (along the form's x)",
      ),
      d: num(
        R.size,
        STEP.size,
        "Depth of the footprint, in tiles (along the form's y)",
      ),
      h: num(
        R.height,
        STEP.height,
        "Height, in levels (one level: a stacked item)",
      ),
      x: num(
        R.offset,
        STEP.offset,
        "Shift of the footprint from the tile centre, in tiles",
      ),
      y: num(
        R.offset,
        STEP.offset,
        "Shift of the footprint from the tile centre, in tiles",
      ),
      z: num(R.lift, STEP.lift, "Base above the tile, in levels"),
      t: num(R.thick, STEP.thick, "Thickness of the two walls, in tiles"),
      b: num(
        R.height,
        STEP.height,
        "Where the slope starts, in levels: straight walls below, then the slope rises H",
      ),
    };
    this.preset.append(
      h("option", { value: CUSTOM, disabled: true }, "Custom (edited)"),
      ...TILE_ISO_PRESETS.map((p) => h("option", { value: p.id }, p.label)),
    );
    this.kind.append(
      ...FORM_KINDS.map(([k, text, hint]) =>
        h("option", { value: k, title: hint }, text)
      ),
    );
    this.rot.append(
      ...[0, 1, 2, 3].map((r) =>
        h("option", { value: String(r) }, `${r * 90}°`)
      ),
    );
    this.mask.append(
      ...MASK_MODES.map(([k, text, hint]) =>
        h("option", { value: k, title: hint }, text)
      ),
    );
    this.fitMode.append(
      ...FIT_MODES.map(([k, text, hint]) =>
        h("option", { value: k, title: hint }, text)
      ),
    );
    this.applyAll = h("button", {
      type: "button",
      title: "Give this form and mask to every row",
    }, opt.applyAll);

    const prefs = readLocal(opt.store);
    this.preset.title = "The form of the row; Details to tune it";
    this.fitMode.value = FIT_MODES.some(([k]) => k === prefs.fit)
      ? String(prefs.fit)
      : "shape";
    this.sameScale.checked = prefs.sameScale !== false;

    const field = (text: string, input: HTMLElement) =>
      h("label", { class: "field" }, text, input);
    this.thick = field("T", this.nums.t);
    this.start = field("Start", this.nums.b);
    this.details.append(
      h("summary", null, "Details"),
      h(
        "div",
        { class: "inspector-body flush" },
        h(
          "div",
          { class: "field-row" },
          field("Kind", this.kind),
          field("Turn", this.rot),
        ),
        h(
          "div",
          { class: "field-row" },
          field("W", this.nums.w),
          field("D", this.nums.d),
          field("H", this.nums.h),
        ),
        h(
          "div",
          { class: "field-row" },
          field("X", this.nums.x),
          field("Y", this.nums.y),
          field("Z", this.nums.z),
          this.thick,
          this.start,
        ),
        h(
          "label",
          {
            class: "check",
            title:
              "The NW, SW, SE cells show the form turned with their direction",
          },
          this.turn,
          " Turns with the direction",
        ),
      ),
    );
    this.setBody.append(
      field("Form", this.preset),
      this.details,
      h("h3", { class: "sec" }, "Mask"),
      h(
        "div",
        { class: "field-row" },
        field("Erase", this.mask),
        field("Margin px", this.margin),
      ),
      this.deriveBox,
      h("div", { class: "btn-row" }, this.applyAll, this.reset),
    );
    this.applyBody.append(
      field("Fit", this.fitMode),
      h(
        "label",
        {
          class: "check",
          title: "Fit row: the median scale of its cells, for every direction",
        },
        this.sameScale,
        " Same scale for the row",
      ),
      h("div", { class: "btn-row" }, this.fitRow, this.fitCell),
    );
    const section = (
      title: string,
      label: HTMLElement,
      ...body: HTMLElement[]
    ) =>
      h(
        "details",
        { class: "insp-sec disclose tile-iso", open: true },
        h("summary", null, h("h2", null, title), label),
        h("div", { class: "inspector-body" }, ...body),
      );
    const checks = DERIVE_KINDS.map(([k, text, hint]) => {
      const box = h("input", { type: "checkbox" });
      this.deriveChecks.set(k, box);
      const label = h(
        "label",
        { class: "check", title: hint },
        box,
        ` ${text}`,
      );
      this.deriveLabels.set(k, label);
      return label;
    });
    this.deriveBox.append(
      h("h3", {
        class: "sec",
        title:
          "Rows built from this row's cells (a slope or a wall), added under the sheet in the _fixed file",
      }, "Generate rows"),
      h("div", { class: "field-row" }, ...checks),
      this.deriveHint,
    );
    this.guides = new GuideChecks(opt.guides);
    this.setEl = section(
      "Tile iso set",
      this.setLabel,
      this.guides.el,
      this.setEmpty,
      this.setBody,
    );
    this.applyEl = section(
      "Tile iso apply",
      this.applyLabel,
      this.applyEmpty,
      this.applyBody,
    );
    this.bind();
    this.set(null);
  }

  /** Shows `target` (null: nothing to edit, `emptyText` says why). */
  set(
    target: TileIsoTarget | null,
    emptyText = "Select a row to set its form.",
  ): void {
    this.target = target
      ? { ...target, conf: normalizeTileIso(target.conf) }
      : null;
    for (const body of [this.setBody, this.applyBody]) body.hidden = !target;
    // The reason is said once, in "Tile iso set".
    this.setEmpty.hidden = !!target;
    this.setEmpty.textContent = emptyText;
    this.applyEmpty.hidden = true;
    if (!this.target) {
      this.setLabel.textContent = this.applyLabel.textContent = "";
      return;
    }
    const { form, mask, margin } = this.target.conf;
    const preset = presetOf(form);
    this.setLabel.textContent = this.target.label;
    this.applyLabel.textContent = this.target.label;
    this.preset.value = preset?.id ?? CUSTOM;
    this.kind.value = form.kind;
    for (const key of Object.keys(this.nums) as NumKey[]) {
      writeIdle(this.nums[key], form[key]);
    }
    this.thick.hidden = form.kind !== "corner";
    this.start.hidden = !isSloped(form.kind);
    this.rot.value = String(form.rot);
    this.turn.checked = form.turn;
    this.mask.value = mask;
    writeIdle(this.margin, margin);
    this.margin.disabled = mask === "off";
    this.fitCell.disabled = !this.target.cell;
    const derive = this.target.derive;
    const family = deriveFamily(form);
    this.deriveBox.hidden = !derive || !family;
    const ok = canDerive(form), own = deriveKindsOf(form);
    for (const [k, box] of this.deriveChecks) {
      this.deriveLabels.get(k)!.hidden = !own.includes(k);
      box.checked = !!derive?.includes(k);
      box.disabled = !ok;
    }
    this.deriveHint.textContent = !ok
      ? "Needs a square footprint (W = D)."
      : family === "wall"
      ? "Built from the row's cells (the wall and the wall turned once), added under the sheet in the _fixed file. Read-only."
      : "Built from the row's cells (cut, or mirrored when a turn is missing), added under the sheet in the _fixed file. Read-only.";
  }

  private edit(change: (c: TileIsoConf) => TileIsoConf): void {
    if (!this.target) return;
    const conf = normalizeTileIso(change(structuredClone(this.target.conf)));
    this.target.conf = conf;
    this.hooks.onChange(conf);
    this.set(this.target);
  }

  private editForm(change: (f: TileIsoForm) => TileIsoForm): void {
    this.edit((c) => ({ ...c, form: change(c.form) }));
  }

  private savePrefs(): void {
    writeLocal(this.opt.store, {
      fit: this.fitMode.value,
      sameScale: this.sameScale.checked,
    });
  }

  private bind(): void {
    this.preset.addEventListener("change", () => {
      const p = presetById(this.preset.value);
      if (!p) return;
      // The fit mode that suits the form.
      this.fitMode.value = p.fit;
      this.savePrefs();
      this.editForm(() => ({ ...p.form }));
    });
    this.kind.addEventListener(
      "change",
      () => this.editForm((f) => ({ ...f, kind: this.kind.value as FormKind })),
    );
    const ranges: Record<NumKey, NumRange> = {
      w: R.size,
      d: R.size,
      h: R.height,
      x: R.offset,
      y: R.offset,
      z: R.lift,
      t: R.thick,
      b: R.height,
    };
    for (const key of Object.keys(this.nums) as NumKey[]) {
      const input = this.nums[key];
      input.addEventListener(
        "input",
        () =>
          this.editForm((f) => ({
            ...f,
            [key]: typedNum(input.value, ranges[key], f[key]),
          })),
      );
      input.addEventListener("blur", () => this.set(this.target));
    }
    this.rot.addEventListener(
      "change",
      () =>
        this.editForm((f) => ({
          ...f,
          rot: clampNum(this.rot.value, R.rot, f.rot),
        })),
    );
    this.turn.addEventListener(
      "change",
      () => this.editForm((f) => ({ ...f, turn: this.turn.checked })),
    );
    this.mask.addEventListener(
      "change",
      () => this.edit((c) => ({ ...c, mask: this.mask.value as MaskMode })),
    );
    this.margin.addEventListener(
      "input",
      () =>
        this.edit((c) => ({
          ...c,
          margin: typedNum(this.margin.value, R.margin, c.margin),
        })),
    );
    this.margin.addEventListener("blur", () => this.set(this.target));
    for (const box of this.deriveChecks.values()) {
      box.addEventListener("change", () => {
        if (!this.target) return;
        const own = deriveKindsOf(this.target.conf.form);
        const kinds = [...this.deriveChecks].filter(([k, b]) =>
          b.checked && own.includes(k)
        ).map(([k]) => k);
        this.target.derive = kinds;
        this.hooks.onDerive?.(kinds);
      });
    }
    this.fitMode.addEventListener("change", () => this.savePrefs());
    this.sameScale.addEventListener("change", () => this.savePrefs());
    const fit = (scope: "cell" | "row") =>
      this.hooks.onFit(
        this.fitMode.value as FitMode,
        scope,
        this.sameScale.checked,
      );
    this.fitCell.addEventListener("click", () => fit("cell"));
    this.fitRow.addEventListener("click", () => fit("row"));
    this.applyAll.addEventListener(
      "click",
      () => this.target && this.hooks.onApplyAll(this.target.conf),
    );
    this.reset.addEventListener("click", () => {
      if (!this.target) return;
      const back = this.target.reset ?? defaultTileIso();
      this.edit(() => structuredClone(back));
    });
  }
}

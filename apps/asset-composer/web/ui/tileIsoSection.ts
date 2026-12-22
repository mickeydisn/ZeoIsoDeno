/// <reference lib="dom" />
/**
 * Right menu, after Group: "Tile iso", view only. The forms and masks
 * are set in the Sheet Editor (Tile iso set / apply), by sheet row; here
 * they are only shown on the stage:
 *  - Show: the game's tile (blue), the row's form (red);
 *  - the selected row's form: from the Sheet Editor, or its layout's default
 *    when the Sheet Editor sets none; and a link to set it there.
 * The masks are already in the _fixed.png the Sheet Editor writes.
 */
import { h } from "../../../../libs/web/dom.ts";
import { appHref } from "../../../../libs/web/appNav.ts";
import { CELL_H } from "@iso-engine/asset/composer/constants.ts";
import {
  FORM_KINDS,
  MASK_MODES,
  presetOf,
} from "@iso-engine/asset/tileIso/tileIsoConfig.ts";
import { GuideChecks } from "../../../../libs/web/asset/tileIso/tileIsoGuides.ts";
import type { ComposerContext } from "./context.ts";

export class TileIsoSection {
  private readonly guides: GuideChecks;
  private readonly label = h("span", { class: "hint" });
  private readonly info = h("dl", { class: "stats tile-iso-info" });
  private readonly empty = h(
    "p",
    { class: "hint" },
    "Select a row to see its form.",
  );
  private readonly link = h("a", {
    class: "btn",
    href: "#",
    title: "Open this row in the Sheet Editor, to set its form, mask and fit",
  }, "Sheet Editor");
  /** Called when a guide check changed (the app repaints and saves the view settings). */
  onGuidesChange: () => void = () => {};

  constructor(private readonly ctx: ComposerContext) {
    const { state } = ctx;
    this.guides = new GuideChecks({
      tiles: state.showTiles,
      form: state.showForm,
      onChange: (key, value) => {
        if (key === "tiles") state.showTiles = value;
        else state.showForm = value;
        this.onGuidesChange();
      },
    });
    ctx.els.tileIsoMount.replaceChildren(h(
      "details",
      { class: "insp-sec disclose tile-iso", id: "tileIsoSec", open: true },
      h("summary", null, h("h2", null, "Tile iso"), this.label),
      h(
        "div",
        { class: "inspector-body" },
        this.guides.el,
        h("p", { class: "help" }, "Guides are drawn on the stage only, never exported. Forms are set in the Sheet Editor."),
        this.empty,
        this.info,
        h("div", { class: "btn-row" }, this.link),
      ),
    ));
  }

  /** Shows the guide checks and the selected row's form. */
  sync(): void {
    const { state, library, selectedRow: row } = this.ctx;
    this.guides.sync({ tiles: state.showTiles, form: state.showForm });
    const slice = row ? library.row(row.file, row.index) : undefined;
    this.empty.hidden = !!slice;
    this.info.hidden = !slice;
    const dir = this.ctx.sourceDir();
    this.link.hidden = !slice || dir === null;
    if (!row || !slice) {
      this.label.textContent = "";
      return;
    }
    const { conf, own } = this.ctx.tileFor(row.file, row.index);
    const f = conf.form;
    const preset = presetOf(f);
    const kind = FORM_KINDS.find(([k]) => k === f.kind)?.[1] ?? f.kind;
    this.label.textContent = `R${row.index}`;
    const item = (
      dt: string,
      dd: string,
    ) => [h("dt", null, dt), h("dd", null, dd)];
    this.info.replaceChildren(
      ...item(
        "Form",
        `${preset?.label ?? `${kind} (custom)`}${own ? "" : " (default)"}`,
      ),
      ...item(
        "Mask",
        MASK_MODES.find(([k]) => k === conf.mask)?.[1] ?? conf.mask,
      ),
    );
    if (dir !== null) {
      const band = Math.floor((row.index * slice.height) / CELL_H);
      this.link.href = appHref(
        `/asset-sheet-editor/#${encodeURIComponent(dir)}/${
          encodeURIComponent(row.file)
        }/${band}`,
      );
    }
  }
}

/// <reference lib="dom" />
/**
 * Right menu "Tile iso", view only: which guides are shown, the form and the mask of the picked row, and the way to
 * the Sheet Editor, where they are set (there: tileIsoPanel.ts, the editor of the same settings).
 *
 *   const summary = new TileIsoSummary(mount, { tiles: true, form: true, onChange });
 *   summary.show({ tiles, form }, { label: "R2", conf, own, href });   // null: no row picked
 */
import { h } from "../../dom.ts";
import { FORM_KINDS, MASK_MODES, presetOf, type TileIsoConf } from "@iso-engine/asset/tileIso/tileIsoConfig.ts";
import { GuideChecks, type TileIsoGuides } from "./tileIsoGuides.ts";

export interface RowForm {
  label: string;
  conf: TileIsoConf;
  /** False: the form is the default of the layout. */
  own: boolean;
  /** The row in the Sheet Editor (null: no folder to open). */
  href: string | null;
}

export class TileIsoSummary {
  private readonly guides: GuideChecks;
  private readonly label = h("span", { class: "hint" });
  private readonly info = h("dl", { class: "stats tile-iso-info" });
  private readonly empty = h("p", { class: "hint" }, "Select a row to see its form.");
  private readonly link = h("a", { class: "btn", href: "#", title: "Open this row in the Sheet Editor, to set its form, mask and fit" }, "Sheet Editor");

  constructor(mount: HTMLElement, guides: TileIsoGuides) {
    this.guides = new GuideChecks(guides);
    mount.replaceChildren(h("details", { class: "insp-sec disclose tile-iso", id: "tileIsoSec", open: true },
      h("summary", null, h("h2", null, "Tile iso"), this.label),
      h("div", { class: "inspector-body" },
        this.guides.el,
        h("p", { class: "help" }, "Guides are drawn on the stage only, never exported. Forms are set in the Sheet Editor."),
        this.empty,
        this.info,
        h("div", { class: "btn-row" }, this.link))));
  }

  show(guides: { tiles: boolean; form: boolean }, row: RowForm | null): void {
    this.guides.sync(guides);
    this.empty.hidden = !!row;
    this.info.hidden = !row;
    this.link.hidden = !row?.href;
    this.label.textContent = row?.label ?? "";
    if (!row) return;
    const { form, mask } = row.conf;
    const kind = FORM_KINDS.find(([k]) => k === form.kind)?.[1] ?? form.kind;
    const item = (dt: string, dd: string) => [h("dt", null, dt), h("dd", null, dd)];
    this.info.replaceChildren(
      ...item("Form", `${presetOf(form)?.label ?? `${kind} (custom)`}${row.own ? "" : " (default)"}`),
      ...item("Mask", MASK_MODES.find(([k]) => k === mask)?.[1] ?? mask));
    if (row.href) this.link.href = row.href;
  }
}

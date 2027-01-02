/// <reference lib="dom" />
/**
 * "Show: [x] Tile [x] Form": the two guide checks at the top of a Tile iso
 * section (Row Composer, Sheet Editor). Guides are drawn on the stage only,
 * never exported.
 */
import { h } from "../../dom.ts";

export interface TileIsoGuides {
  /** Current values. */
  tiles: boolean;
  form: boolean;
  /** A check changed. */
  onChange(key: "tiles" | "form", value: boolean): void;
}

export class GuideChecks {
  readonly el: HTMLElement;
  private readonly inputs: Record<"tiles" | "form", HTMLInputElement>;

  constructor(g: TileIsoGuides) {
    const input = (key: "tiles" | "form") => {
      const el = h("input", { type: "checkbox", checked: g[key] });
      el.addEventListener("change", () => g.onChange(key, el.checked));
      return el;
    };
    this.inputs = { tiles: input("tiles"), form: input("form") };
    this.el = h(
      "div",
      { class: "field-row tile-iso-show", title: "Drawn on the stage only, never exported" },
      h("span", { class: "hint" }, "Show"),
      h("label", { class: "check", title: "The game's tile (blue), where the game puts it under each cell" }, this.inputs.tiles, " Tile"),
      h("label", { class: "check", title: "The row's form (red) and its mask (dark)" }, this.inputs.form, " Form"),
    );
  }

  /** Shows these values (after the app restored its settings). */
  sync(v: { tiles: boolean; form: boolean }): void {
    this.inputs.tiles.checked = v.tiles;
    this.inputs.form.checked = v.form;
  }
}

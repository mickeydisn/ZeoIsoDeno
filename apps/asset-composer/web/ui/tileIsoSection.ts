/// <reference lib="dom" />
/**
 * Right menu, after Group: "Tile iso", view only (libs/web/tileIso/tileIsoSummary.ts). The forms and masks are set in
 * the Sheet Editor, by sheet row; the composer shows the guides on its stage and the selected row's form. The masks
 * are already in the _fixed.png the Sheet Editor writes.
 */
import { appHref } from "../../../../libs/web/appNav.ts";
import { CELL_H } from "@iso-engine/asset/composer/constants.ts";
import { TileIsoSummary } from "../../../../libs/web/asset/tileIso/tileIsoSummary.ts";
import type { ComposerContext } from "./context.ts";

export class TileIsoSection {
  private readonly summary: TileIsoSummary;
  /** Called when a guide check changed (the app repaints and saves the view settings). */
  onGuidesChange: () => void = () => {};

  constructor(private readonly ctx: ComposerContext) {
    const { state } = ctx;
    this.summary = new TileIsoSummary(ctx.els.tileIsoMount, {
      tiles: state.showTiles,
      form: state.showForm,
      onChange: (key, value) => {
        if (key === "tiles") state.showTiles = value;
        else state.showForm = value;
        this.onGuidesChange();
      },
    });
  }

  /** Shows the guide checks and the selected row's form. */
  sync(): void {
    const { state, library, selectedRow: row } = this.ctx;
    const slice = row ? library.row(row.file, row.index) : undefined;
    const dir = this.ctx.sourceDir();
    const band = row && slice ? Math.floor((row.index * slice.height) / CELL_H) : 0;
    this.summary.show({ tiles: state.showTiles, form: state.showForm }, row && slice
      ? {
        label: `R${row.index}`,
        ...this.ctx.tileFor(row.file, row.index),
        href: dir === null ? null : appHref(`/asset-sheet-editor/#${encodeURIComponent(dir)}/${encodeURIComponent(row.file)}/${band}`),
      }
      : null);
  }
}

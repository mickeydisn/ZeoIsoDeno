/// <reference lib="dom" />
/**
 * Left column, bottom: the tile types of the open building, grouped by layer
 * (start tiles first). Each line: the layer colour, a thumbnail of the first
 * variant, the name, the four faces, the variant count, a red dot when it has
 * issues. Filter: all / not drawn / with issues. Click selects; Ctrl/Cmd+click
 * adds or removes a tile, Shift+click a range (for copy and bulk edits).
 */
import { byId, h, rememberFolders } from "../../../../libs/web/dom.ts";
import { drawStackThumb } from "../../../../libs/web/assetStack.ts";
import { tileCoverage } from "@iso-engine/generator/building/assets/model.ts";
import type { TileRef } from "../types.ts";
import type { AppContext } from "./context.ts";

/** The tiles shown, in list order (the order Shift+click ranges over). */
export function visibleTiles(ctx: AppContext): TileRef[] {
  const withIssues = new Set(ctx.issues.map((i) => i.tile));
  return ctx.tiles().filter((t) =>
    ctx.prefs.filter === "none"
      ? tileCoverage(t.tile) === "none"
      : ctx.prefs.filter === "issues"
      ? withIssues.has(t.name)
      : true
  );
}

const faceText = (t: TileRef) => t.tile.face.map((f) => f ?? "·").join(" ");

export class TileListView {
  private readonly root = byId("tileList");
  private readonly filter = byId<HTMLSelectElement>("tileFilter");
  private readonly folders = rememberFolders(this.root);

  constructor(private readonly ctx: AppContext) {
    this.root.addEventListener("click", (event) => {
      const item = (event.target as Element).closest<HTMLElement>("[data-tile]");
      if (!item) return;
      const add = event.shiftKey ? "range" : event.ctrlKey || event.metaKey ? "toggle" : undefined;
      ctx.select(item.dataset.tile!, { add, focus: "tile" });
    });
    this.filter.addEventListener("change", () => ctx.setPrefs({ filter: this.filter.value as AppContext["prefs"]["filter"] }));
  }

  render(): void {
    const { ctx } = this;
    this.filter.value = ctx.prefs.filter;
    const all = ctx.tiles();
    const shown = visibleTiles(ctx);
    const issuesOf = new Map<string, number>();
    for (const i of ctx.issues) issuesOf.set(i.tile, (issuesOf.get(i.tile) ?? 0) + 1);
    const drawn = all.filter((t) => tileCoverage(t.tile) === "drawn").length;
    byId("tileTotals").textContent = all.length ? `${drawn} / ${all.length} drawn` : "";

    const layers = new Map<string, TileRef[]>();
    for (const t of shown) (layers.get(t.layer) ?? layers.set(t.layer, []).get(t.layer)!).push(t);
    const multi = new Set(ctx.sel.multi);
    this.root.replaceChildren(
      ...[...layers].map(([layer, tiles]) => {
        const colour = layer === "start" ? "var(--accent)" : ctx.config?.layerColor?.[layer] ?? "var(--muted)";
        // Closed by default; only the layer holding the selected tile opens.
        const open = tiles.some((t) => t.name === ctx.sel.tile) || (this.folders.get(layer) ?? false);
        return h(
          "details",
          { class: `folder disclose${tiles.some((t) => t.name === ctx.sel.tile) ? " is-current" : ""}`, open, dataset: { folder: layer } },
          h(
            "summary",
            null,
            h("span", { class: "layer-dot", style: { background: colour } }),
            layer === "start" ? "Start tiles" : `Layer ${layer || "-"}`,
            h("span", { class: "count" }, String(tiles.length)),
          ),
          h(
            "div",
            { class: "folder-items" },
            ...tiles.map((t) => {
              const thumb = h("canvas", { class: "thumb", width: 40, height: 46, dataset: { thumb: t.name } });
              const n = issuesOf.get(t.name) ?? 0;
              const cov = tileCoverage(t.tile);
              return h(
                "button",
                {
                  type: "button",
                  class: `menu-item tile-item${t.name === ctx.sel.tile ? " is-active" : ""}${multi.has(t.name) && t.name !== ctx.sel.tile ? " is-multi" : ""}`,
                  dataset: { tile: t.name },
                  title: `${t.name}: faces N E S W ${faceText(t)}${cov === "empty" ? " (empty)" : cov === "none" ? " (not drawn)" : ""}`,
                },
                thumb,
                h("span", { class: "name" }, h("b", null, t.name || "(no name)"), h("small", { class: "mono" }, faceText(t))),
                n ? h("span", { class: "issue-dot", title: `${n} issue(s)` }) : null,
                h("span", { class: `badge ${cov === "drawn" ? "used" : cov === "empty" ? "unused" : "empty"}` }, cov === "empty" ? "∅" : String(t.tile.variants.length)),
              );
            }),
          ),
        );
      }),
      ...(shown.length ? [] : [h("p", { class: "hint" }, ctx.config ? "No tile matches the filter." : "")]),
    );
    this.redraw();
  }

  /** Draws the thumbnails again (images arrived). */
  redraw(): void {
    for (const c of this.root.querySelectorAll<HTMLCanvasElement>("canvas[data-thumb]")) {
      const t = this.ctx.tiles().find((x) => x.name === c.dataset.thumb);
      const v = t?.tile.variants.find((v) => v.weight > 0) ?? t?.tile.variants[0];
      drawStackThumb(c, this.ctx.images, v?.assets ?? []);
    }
  }

  /** Brings the selected tile into view. */
  reveal(): void {
    const name = this.ctx.sel.tile;
    if (name) this.root.querySelector(`[data-tile="${CSS.escape(name)}"]`)?.scrollIntoView({ block: "nearest" });
  }
}

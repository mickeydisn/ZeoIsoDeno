/// <reference lib="dom" />
/** Map Generator: the tile under the pointer and the pinned one. */
import { type MapSample, type Tile } from "../../../libs/web/map/blockMap.ts";
import { renderTile } from "./ui/sidebar.ts";
import { updateReliefGraph } from "./relief.ts";
import { type MapApp } from "./app.ts";

export function sampleAt(app: MapApp, w: Tile | null): MapSample<null> | null {
  return app.map.sampleAt(w);
}

export function unpin(app: MapApp): void {
  app.prefs.pinned = null;
  app.map.setPinned(null);
  renderTileInfo(app);
  updateReliefGraph(app);
  app.savePrefs();
}

export function onHover(
  app: MapApp,
  t: Tile | null,
  s: MapSample<null> | null,
): void {
  if (!t) {
    app.hoverInfo.textContent = app.hoverHint;
  } else if (!s) {
    app.hoverInfo.textContent = `(${t.x}, ${t.y}) · not loaded`;
  } else {
    const r = s.block.region, conf = s.block.conf, i = s.i;
    const b = conf.biomes.biomes[r.biome[i]];
    const it = r.item[i];
    app.hoverInfo.textContent = [
      `(${s.x}, ${s.y})`,
      `lvl ${r.fields.lvl[i].toFixed(1)}`,
      `byte ${r.fields.fLvl[i]}`,
      b ? `${b.name}` : "",
      r.peakType[i] ? ["", "river", "talus", "hill"][r.peakType[i]] : "",
      it >= 0 ? `item ${conf.items.items[it].key}` : "",
    ].filter(Boolean).join(" · ");
  }
  if (!app.prefs.pinned) renderTileInfo(app);
}

export function renderTileInfo(app: MapApp): void {
  const pinned = sampleAt(app, app.prefs.pinned);
  const s = pinned ??
    (app.prefs.pinned ? null : sampleAt(app, app.map.hover));
  if (!s) return renderTile(app.tileRoot, null, null, null, false);
  renderTile(app.tileRoot, s.block.region, s.block.conf, {
    x: s.col,
    y: s.row,
  }, !!pinned);
}

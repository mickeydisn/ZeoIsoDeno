/// <reference lib="dom" />
/**
 * Left column: the saved worlds, the new world form's config list.
 * Right column: the tile under the pointer. The position panel is lib/web/mapPosition.ts.
 */
import { esc } from "../../../../libs/web/dom.ts";
import {
  classColor,
  cssRgb,
  itemColor,
} from "@iso-engine/generator/map/paint.ts";
import { chunkOf, deltaSummary } from "@iso-engine/world/model.ts";
import {
  type DeltaData,
  type MapConf,
  type MapRegion,
  PEAK_TYPES,
  type WorldInfo,
} from "../types.ts";

export function renderWorldList(
  root: HTMLElement,
  worlds: readonly WorldInfo[],
  current: string,
): void {
  root.innerHTML =
    worlds.map((w) =>
      `<button type="button" class="menu-item${
        w.name === current ? " is-active" : ""
      }" data-name="${esc(w.name)}"
        title="${
        esc(
          [w.description, w.file, `map config: ${w.mapConfig}`].filter(Boolean)
            .join("\n"),
        )
      }">
      <span class="name">${esc(w.name)}</span>
      <span class="hint">${esc(w.mapConfig)}</span>
      <span class="badge ${
        w.tiles ? "used" : "empty"
      }" title="${w.tiles} saved tiles in ${w.chunks} chunks">${w.tiles}</span>
    </button>`
    ).join("") || `<p class="hint">No world.</p>`;
}

export function renderConfigOptions(
  select: HTMLSelectElement,
  names: readonly string[],
): void {
  const keep = select.value;
  select.innerHTML = names.map((n) =>
    `<option value="${esc(n)}">${esc(n)}</option>`
  ).join("");
  if (names.includes(keep)) select.value = keep;
}

/** The saved state of the shown tile. */
export type SavedState =
  | { kind: "none" }
  | { kind: "loading" }
  | { kind: "overview"; chunkTiles: number }
  | { kind: "saved"; data: DeltaData | null };

export interface TileView {
  region: MapRegion;
  conf: MapConf;
  /** Sample index in the region. */
  i: number;
  /** World tile. */
  x: number;
  y: number;
  pinned: boolean;
  saved: SavedState;
}

const n1 = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
const swatch = (c: readonly number[]) =>
  `<span class="swatch sm" style="background:${cssRgb(c)}"></span>`;

/** The tile under the pointer, or the selected one: what the map config makes of it, and what the world saved on it. */
export function renderTile(
  root: HTMLElement,
  hint: HTMLElement,
  t: TileView | null,
): void {
  if (!t) {
    hint.textContent = "";
    root.innerHTML =
      `<p class="hint">Point at the map to see a tile; click to select it.</p>`;
    return;
  }
  const { region: r, conf, i } = t;
  const f = r.fields;
  const cs = conf.world.chunkSize;
  const b = conf.biomes.biomes[r.biome[i]];
  const it = r.item[i];
  const rgb = [r.rgb[i * 3], r.rgb[i * 3 + 1], r.rgb[i * 3 + 2]];
  const row = (k: string, v: string, title = "") =>
    `<dt${title ? ` title="${esc(title)}"` : ""}>${k}</dt><dd>${v}</dd>`;
  hint.textContent = t.pinned ? "selected" : "pointer";
  let saved: string;
  switch (t.saved.kind) {
    case "loading":
      saved = `<p class="hint">Reading the saved tiles…</p>`;
      break;
    case "overview":
      saved = t.saved.chunkTiles
        ? `<p class="hint">Its chunk has ${t.saved.chunkTiles} saved tiles. Zoom in (pixel size 1 or more) to read them.</p>`
        : `<p class="hint">Its chunk has no saved tile.</p>`;
      break;
    case "none":
      saved =
        `<p class="hint">Not saved: the tile is as the map config makes it.</p>`;
      break;
    case "saved": {
      const d = t.saved.data;
      saved =
        `<p class="saved-line">${d?.color ? swatch(d.color) : ""}${
          esc(deltaSummary(d))
        }</p>` +
        (d
          ? `<pre class="json">${esc(JSON.stringify(d, null, 1))}</pre>`
          : `<p class="hint">The row is in the db, with no data (column data is NULL).</p>`);
      break;
    }
  }
  root.innerHTML = `
    <div class="tile-h"><b class="mono">(${t.x}, ${t.y})</b><span class="hint">chunk ${
    chunkOf(t.x, cs)
  }, ${chunkOf(t.y, cs)}</span>
      ${
    t.pinned
      ? `<button type="button" class="ico-btn" data-act="unpin" title="Follow the pointer again (Esc)">×</button>`
      : ""
  }</div>
    <p class="sec">Generated</p>
    <dl class="stats">
      ${
    row(
      "level",
      `<b>${n1(f.lvl[i])}</b>${r.step > 1 ? " (not smoothed)" : ""}`,
      "tile.lvl",
    )
  }
      ${
    row(
      "level byte",
      `${f.fLvl[i]}${
        f.fLvl[i] < conf.world.waterLvl
          ? " · sea"
          : f.fLvl[i] > conf.world.mountLvl
          ? " · mountain"
          : ""
      }`,
      "fLvl",
    )
  }
      ${
    row(
      "biome",
      `${swatch(classColor(r.biome[i]))}${
        esc(b?.name ?? "?")
      } <span class="muted">${esc(b?.lvlType ?? "")}</span>`,
    )
  }
      ${
    row(
      "colour",
      `${swatch(rgb)}<span class="muted mono">${rgb.join(", ")}</span>`,
    )
  }
      ${
    row(
      "peak",
      r.peakType[i]
        ? `${PEAK_TYPES[r.peakType[i]]} ${n1(f.peakValue[i])}`
        : "—",
    )
  }
      ${
    row(
      "item",
      it < 0
        ? "—"
        : `${swatch(itemColor(conf.items.items[it].key))}<span class="mono">${
          esc(conf.items.items[it].key)
        }</span>`,
    )
  }
    </dl>
    <p class="sec">Saved</p>
    ${saved}`;
}

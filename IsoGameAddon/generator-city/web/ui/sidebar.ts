/// <reference lib="dom" />
/**
 * Left column: the config files, the preview map (a square of the world
 * from a Map Generator config), the result of the last run.
 */
import { esc } from "../../../lib/web/dom.ts";
import { isDirty, type LoadedConf } from "../../../lib/engine/generator/city/model.ts";
import type { SimResult } from "../../../lib/engine/generator/city/sim/run.ts";
import { TERRAIN_RANGES, type TerrainParams } from "../../../lib/engine/generator/city/sim/terrain.ts";

export function renderConfigList(root: HTMLElement, configs: Map<string, LoadedConf>, current: string): void {
  root.innerHTML = [...configs.entries()].map(([name, c]) => {
    const dirty = isDirty(c);
    return `<button type="button" class="menu-item${name === current ? " is-active" : ""}" data-name="${esc(name)}"
        title="${esc(c.conf.description || name)}">
      <span class="name">${esc(name)}</span>
      ${c.problems.length ? `<span class="badge partial" title="${esc(c.problems.join("\n"))}">fixed</span>` : ""}
      ${dirty ? `<span class="dirty-dot" title="Unsaved changes"></span>` : ""}
    </button>`;
  }).join("") || `<p class="hint">No config.</p>`;
}

const TERRAIN_FIELDS: { key: "size" | "buildSize"; label: string; hint: string }[] = [
  { key: "size", label: "Map size", hint: "Width and height in tiles. The city reaches 140 tiles from its centre." },
  { key: "buildSize", label: "Building tiles", hint: "Tiles covered by one building. The game grows a real building there." },
];

/** The preview map: a square of the world made by the Map Generator from a map config. */
export function renderTerrain(root: HTMLElement, t: TerrainParams, start: { x: number; y: number } | null, maps: string[]): void {
  const r = TERRAIN_RANGES;
  const names = maps.includes(t.map) ? maps : [t.map, ...maps];
  root.innerHTML = `
    <div class="field-row">
      <label class="field" title="Map config of IsoConf/generator-map/: the same terrain as the Map Generator">Map
        <select id="t-map" data-t="map">${names.map((n) => `<option${n === t.map ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>
      </label>
      <a class="btn map-link" href="../generator-map/#${encodeURIComponent(t.map)}" title="Open this map config in the Map Generator">Edit</a>
    </div>
    <div class="field-row origin-row">
      <label class="field" title="World tile of the top-left corner">x <input type="number" id="t-x" data-t="x" step="1" value="${t.x}"></label>
      <label class="field" title="World tile of the top-left corner">y <input type="number" id="t-y" data-t="y" step="1" value="${t.y}"></label>
      <div class="move-pad" title="Move by half the map">
        <button type="button" data-act="move" data-dx="-1" data-dy="0">←</button>
        <button type="button" data-act="move" data-dx="0" data-dy="-1">↑</button>
        <button type="button" data-act="move" data-dx="0" data-dy="1">↓</button>
        <button type="button" data-act="move" data-dx="1" data-dy="0">→</button>
      </div>
    </div>
    <div class="tgrid">
      ${
    TERRAIN_FIELDS.map((f) =>
      `<label for="t-${f.key}" title="${esc(f.hint)}">${f.label}</label>
       <input type="range" id="t-${f.key}" data-t="${f.key}" min="${r[f.key].min}" max="${r[f.key].max}" step="${r[f.key].step}" value="${t[f.key]}">
       <output id="t-${f.key}-v" class="mono">${t[f.key]}</output>`
    ).join("")
  }
    </div>
    <div class="row start-row">
      <span>Start <b class="mono">${start ? `(${start.x}, ${start.y})` : "centre"}</b></span>
      <button type="button" data-act="start-centre" ${start ? "" : "disabled"}>Centre</button>
    </div>
    <p class="hint">The game's terrain from x, y (Map Generator engine). Click the map to move the start. Preview only: not saved in the config.</p>`;
}

export function renderStats(root: HTMLElement, r: SimResult | null, error: string): void {
  if (error) {
    root.innerHTML = `<p class="warn-line">${esc(error)}</p>`;
    return;
  }
  if (!r) {
    root.innerHTML = `<p class="hint">Running…</p>`;
    return;
  }
  const s = r.stats;
  const c = r.input.conf;
  const line = (label: string, value: string, cls = "", title = "") =>
    `<tr class="${cls}"${title ? ` title="${esc(title)}"` : ""}><th>${label}</th><td class="mono">${value}</td></tr>`;
  root.innerHTML = `<table class="stats">
    ${line(`<i class="k k-mainRoad"></i>Main roads`, String(s.roads))}
    ${line(`<i class="k k-crossingRoad"></i>Crossing roads`, String(s.crossings))}
    ${line(`<i class="k k-connectRoad"></i>Connecting roads`, String(s.connects))}
    ${
    line(
      "Idle road steps",
      `${s.idleRoadSteps} / ${c.count}`,
      s.idleRoadSteps ? "is-warn" : "",
      "Steps where no node could grow: the city stopped early.",
    )
  }
    ${line(`<i class="k k-mainBuilding"></i>Buildings`, `${s.buildings} / ${c.mainBuilding.count}`, s.buildings < c.mainBuilding.count ? "is-warn" : "")}
    ${
    line(
      "Paths to buildings",
      `${s.buildings - s.buildingsWithoutPath} / ${s.buildings}`,
      s.buildingsWithoutPath ? "is-warn" : "",
      "The game places the building, then draws its path; the path cannot end on a building tile.",
    )
  }
    ${line("Graph nodes", String(s.nodes))}
    ${line("Road tiles", String(s.roadTiles))}
    ${line("Building tiles", String(s.buildTiles))}
    ${line("Extent", `${s.extent[0]} × ${s.extent[1]}`)}
    ${line("Time", `${s.ms.toFixed(0)} ms`)}
  </table>
  ${
    s.buildings && s.buildingsWithoutPath === s.buildings
      ? `<p class="hint">No building got its path: as in the game, the building covers the end tile of its path first.</p>`
      : ""
  }`;
}

/// <reference lib="dom" />
/**
 * Left column: the config files, the preview map, the result of the last run.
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

const TERRAIN_FIELDS: { key: keyof TerrainParams; label: string; hint: string }[] = [
  { key: "size", label: "Map size", hint: "Width and height in tiles. The city reaches 140 tiles from its centre." },
  { key: "relief", label: "Relief", hint: "Highest level. Roads cannot climb more than 2 levels per tile." },
  { key: "scale", label: "Hill size", hint: "Size of the hills, in tiles." },
  { key: "water", label: "Water", hint: "Part of the map under water (blocked)." },
  { key: "rocks", label: "Rocks", hint: "Chance of a rock (blocked tile) on each tile." },
  { key: "buildSize", label: "Building tiles", hint: "Tiles covered by one building. The game grows a real building there." },
];

export function renderTerrain(root: HTMLElement, t: TerrainParams, start: { x: number; y: number } | null): void {
  const r = TERRAIN_RANGES;
  root.innerHTML = `
    <div class="seed-row">
      <label class="field">Seed <input type="number" id="t-seed" data-t="seed" min="0" max="${r.seed.max}" step="1" value="${t.seed}"></label>
      <button type="button" data-act="seed-prev" title="Previous seed">−</button>
      <button type="button" data-act="seed-next" title="Next seed">+</button>
      <button type="button" data-act="seed-random" title="Random seed">Random</button>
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
    <p class="hint">Click the map to move the start. Preview only: not saved in the config.</p>`;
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

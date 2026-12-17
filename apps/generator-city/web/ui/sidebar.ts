/// <reference lib="dom" />
/**
 * Left column: the map config and the city area (the Position and Map
 * filters panels are lib/web/navMap.ts'), the city config files, the result
 * of the last run.
 */
import { esc } from "../../../../libs/web/dom.ts";
import { isDirty, type LoadedConf } from "@iso-engine/generator/city/model.ts";
import type { SimResult } from "@iso-engine/generator/city/sim/run.ts";
import {
  TERRAIN_RANGES,
  type TerrainParams,
} from "@iso-engine/generator/city/sim/terrain.ts";

export function renderConfigList(
  root: HTMLElement,
  configs: Map<string, LoadedConf>,
  current: string,
): void {
  root.innerHTML = [...configs.entries()].map(([name, c]) => {
    const dirty = isDirty(c);
    return `<button type="button" class="menu-item${
      name === current ? " is-active" : ""
    }" data-name="${esc(name)}"
        title="${esc(c.conf.description || name)}">
      <span class="name">${esc(name)}</span>
      ${
      c.problems.length
        ? `<span class="badge partial" title="${
          esc(c.problems.join("\n"))
        }">fixed</span>`
        : ""
    }
      ${dirty ? `<span class="dirty-dot" title="Unsaved changes"></span>` : ""}
    </button>`;
  }).join("") || `<p class="hint">No config.</p>`;
}

const TERRAIN_FIELDS: {
  key: "size" | "buildSize";
  label: string;
  hint: string;
}[] = [
  {
    key: "size",
    label: "Area size",
    hint:
      "Width and height in tiles of the square the city grows in. It reaches 140 tiles from its centre.",
  },
  {
    key: "buildSize",
    label: "Building tiles",
    hint:
      "Tiles covered by one building. The game grows a real building there.",
  },
];

/** World tile at the centre of the city area (where the city starts). */
export const areaCentre = (t: TerrainParams) => ({
  x: t.x + Math.floor(t.size / 2),
  y: t.y + Math.floor(t.size / 2),
});

/**
 * Map config: the map config of iso-config/generator-map/ the nav map and the
 * city are made from, and the city area (a square of the world around the
 * city's start).
 */
export function renderMapConf(
  root: HTMLElement,
  t: TerrainParams,
  maps: string[],
): void {
  const r = TERRAIN_RANGES;
  const names = maps.includes(t.map) ? maps : [t.map, ...maps];
  const c = areaCentre(t);
  root.innerHTML = `
    <div class="field-row">
      <label class="field" title="Map config of iso-config/generator-map/: the same terrain as the Map Generator and the World">Map
        <select id="t-map" data-t="map">${
    names.map((n) =>
      `<option${n === t.map ? " selected" : ""}>${esc(n)}</option>`
    ).join("")
  }</select>
      </label>
      <a class="btn map-link" href="../generator-map/#${
    encodeURIComponent(t.map)
  }" title="Open this map config in the Map Generator">Edit</a>
    </div>
    <div class="tgrid">
      ${
    TERRAIN_FIELDS.map((f) =>
      `<label for="t-${f.key}" title="${esc(f.hint)}">${f.label}</label>
       <input type="range" id="t-${f.key}" data-t="${f.key}" min="${
        r[f.key].min
      }" max="${r[f.key].max}" step="${r[f.key].step}" value="${t[f.key]}">
       <output id="t-${f.key}-v" class="mono">${t[f.key]}</output>`
    ).join("")
  }
    </div>
    <div class="row start-row">
      <span title="World tile at the centre of the city area">City at <b class="mono">(${c.x}, ${c.y})</b></span>
      <span class="btn-row">
        <button type="button" data-act="goto-city" title="Centre the map on the city">Go to</button>
        <button type="button" data-act="city-here" title="Move the city to the centre of the map">Here</button>
      </span>
    </div>
    <p class="hint">Click the map to grow the city there: the area (dashed) is a square around the click. Preview only: not saved in the config.</p>`;
}

export function renderStats(
  root: HTMLElement,
  r: SimResult | null,
  error: string,
): void {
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
    `<tr class="${cls}"${
      title ? ` title="${esc(title)}"` : ""
    }><th>${label}</th><td class="mono">${value}</td></tr>`;
  root.innerHTML = `<table class="stats">
    ${line(`<i class="k k-mainRoad"></i>Main roads`, String(s.roads))}
    ${
    line(`<i class="k k-crossingRoad"></i>Crossing roads`, String(s.crossings))
  }
    ${
    line(`<i class="k k-connectRoad"></i>Connecting roads`, String(s.connects))
  }
    ${
    line(
      "Idle road steps",
      `${s.idleRoadSteps} / ${c.count}`,
      s.idleRoadSteps ? "is-warn" : "",
      "Steps where no node could grow: the city stopped early.",
    )
  }
    ${
    line(
      `<i class="k k-mainBuilding"></i>Buildings`,
      `${s.buildings} / ${c.mainBuilding.count}`,
      s.buildings < c.mainBuilding.count ? "is-warn" : "",
    )
  }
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

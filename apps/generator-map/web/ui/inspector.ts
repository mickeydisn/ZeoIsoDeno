/// <reference lib="dom" />
/**
 * Right column: one tab per config file (one step of the terrain), every
 * value of the step editable. Controls carry their path in the config
 * (data-path) and how to read them (data-kind); app.ts handles every edit
 * with one listener. Rendered when a tab opens or a button changes the
 * structure; typing updates only the marks, so focus and cursor stay.
 */
import { esc } from "../../../../libs/web/dom.ts";
import { isDefaultAt, type Path } from "@iso-engine/generator/map/viewer/model.ts";
import { MAP_FILES, type MapConf, type MapFileKey } from "../types.ts";
import type { InspectorTab } from "../types.ts";
import { type ReliefGraphView } from "./reliefGraph.ts";
import {
  type AssetCell,
  type LvlZone,
} from "@iso-engine/generator/map/plants/items.ts";
import { select } from "./fields.ts";
import { noiseTab, worldTab } from "./noiseTabs.ts";
import { reliefTab } from "./reliefTab.ts";
import { biomesTab } from "./biomesTab.ts";
import { itemsTab } from "./itemsTab.ts";

export interface InspectorView {
  conf: MapConf;
  name: string;
  tab: InspectorTab;
  problems: string[];
  /** Open sections (data-open keys). */
  open: Set<string>;
  dirty: MapFileKey[];
  /** Tiles of the preview per item index. */
  itemCounts: Map<number, number> | null;
  /** Biome id shown in the Items tab, "" = none chosen (no item shown). */
  itemFilter: string;
  /** Items tab: the selected row (items.items index of its first entry, -1 = none). */
  itemSel: number;
  /** Items tab: level zone shown by the placement graph. */
  itemZone: LvlZone;
  /** Asset Manager assets with an NE picture, by label. */
  assets: Map<string, AssetCell>;
  /** The asset tree of the selected item is open; its search text. */
  assetPick: boolean;
  assetQuery: string;
  /** Biome id edited in the Biomes tab (the first one when unknown). */
  biome: string;
  jsonFile: MapFileKey;
  /** Relief tab: the graph's selected type and point, the map's byte counts, the pinned tile. */
  relief: Omit<ReliefGraphView, "conf">;
}

// ---------- tabs ----------

const TAB_LABEL: Record<InspectorTab, string> = {
  world: "World",
  noise: "Noise",
  relief: "Relief",
  biomes: "Biomes",
  items: "Items",
  json: "JSON",
};

const TAB_HINT: Record<MapFileKey, string> = {
  world:
    "Seed, global scale, water and mountain levels, chunks and smoothing (the game's seed, noise scale and chunk smoothing).",
  noise:
    "The fractal noise layers of each tile: octaves, a big slow noise, a fold (the game's noise).",
  relief:
    "The level scale of each relief type (level byte → level), ridge and gain, peaks (the game's peaks, level curve and level scale).",
  biomes:
    "Climate matrix, special biomes, biome colours and relief types (data/biomes.ts, genRawBiome, genColor).",
  items:
    "Flora items: in which biomes, at which level byte, for which flora values (data/items.ts).",
};

function jsonTab(v: InspectorView): string {
  return `<div class="inspector-body insp-head">
    <div class="field-row">
      <label class="field">File <select id="jsonFile">${
    MAP_FILES.map((k) =>
      `<option value="${k}"${k === v.jsonFile ? " selected" : ""}>${k}.json${
        v.dirty.includes(k) ? " •" : ""
      }</option>`
    ).join("")
  }</select></label>
      <div class="btn-row"><button type="button" data-act="copy-json">Copy</button><button type="button" data-act="download-json">Download</button></div>
    </div>
    <pre id="jsonView" class="json"></pre>
  </div>`;
}

export function renderInspector(root: HTMLElement, v: InspectorView): void {
  const tabs = (Object.keys(TAB_LABEL) as InspectorTab[]).map((t) =>
    `<button type="button" role="tab" data-tab="${t}" aria-selected="${
      t === v.tab
    }">${TAB_LABEL[t]}${
      t !== "json" && v.dirty.includes(t as MapFileKey)
        ? `<span class="dirty-dot" title="Unsaved changes"></span>`
        : ""
    }</button>`
  ).join("");
  const problems = v.problems.length
    ? `<div class="problems"><b>Fixed when read</b> (save to keep):<ul>${
      v.problems.slice(0, 30).map((p) => `<li>${esc(p)}</li>`).join("")
    }${
      v.problems.length > 30 ? `<li>… ${v.problems.length - 30} more</li>` : ""
    }</ul></div>`
    : "";
  let body = "";
  if (v.tab === "json") body = jsonTab(v);
  else {
    const file = v.tab as MapFileKey;
    const head =
      `<div class="panel-h"><h2>${file}.json</h2><p class="hint">iso-config/generator-map/${
        esc(v.name)
      }/</p></div>
      <div class="inspector-body tab-head">
        <p class="hint">${esc(TAB_HINT[file])}</p>
        <div class="btn-row">
          <button type="button" data-act="reset-file" data-file="${file}" ${
        isDefaultAt(v.conf, [file]) ? "disabled" : ""
      }>Reset ${file} to the game's values</button>
        </div>
      </div>`;
    const render = {
      world: worldTab,
      noise: noiseTab,
      relief: reliefTab,
      biomes: biomesTab,
      items: itemsTab,
    }[file];
    body = head + render(v);
  }
  root.innerHTML = `<div class="tabs" role="tablist">${tabs}</div>${
    problems ? `<div class="inspector-body insp-head">${problems}</div>` : ""
  }${body}`;
}

/** After an edit by typing: the changed marks of every control and row, the tab dots. */
export function refreshMarks(
  root: HTMLElement,
  conf: MapConf,
  dirty: MapFileKey[],
): void {
  root.querySelectorAll<HTMLElement>("[data-path]").forEach((el) => {
    if (el.classList.contains("reset") || el.tagName === "BUTTON") return;
    const path = JSON.parse(el.dataset.path!) as Path;
    el.classList.toggle("is-changed", !isDefaultAt(conf, path));
  });
  root.querySelectorAll<HTMLElement>("[data-gpaths]").forEach((el) => {
    const paths = JSON.parse(el.dataset.gpaths!) as Path[];
    el.classList.toggle("is-changed", paths.some((p) => !isDefaultAt(conf, p)));
  });
  root.querySelectorAll<HTMLElement>(".tabs [data-tab]").forEach((b) => {
    const t = b.dataset.tab as MapFileKey;
    const has = b.querySelector(".dirty-dot");
    if (dirty.includes(t) && !has) {
      b.insertAdjacentHTML(
        "beforeend",
        `<span class="dirty-dot" title="Unsaved changes"></span>`,
      );
    } else if (!dirty.includes(t)) has?.remove();
  });
}

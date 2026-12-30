/// <reference lib="dom" />
/**
 * The Map filters panel of the endless map (blockMap.ts), the same in the Map
 * Generator and the World: shade, tile grid, chunks, items, the app's own
 * toggles, height lines (every N levels, smooth) and steep borders (diff > N).
 *
 *   mountMapFilters(byId("mapFilters"), prefs.filters, {
 *     extras: [{ key: "saved", label: "Saved", title: "…", checked: true }],
 *     onChange: (key, checked) => { map.requestDraw(); savePrefs(); },
 *   });
 *
 * The page puts it in a side menu section:
 *   <details class="insp-sec disclose" data-open="filters" open>
 *     <summary><h2>Map filters</h2><span class="hint">drawn over the map</span></summary>
 *     <div class="inspector-body filters" id="mapFilters"></div>
 *   </details>
 * Styles: css/mapView.css (.filters, .filter-row, .filter-num, .filter-sub, .swatch-steep).
 */
import { typedNum } from "@iso-engine/core/num.ts";
import {
  CONTOUR_STEP,
  type FilterToggle,
  type MapFilters,
  STEEP_DIFF,
} from "@iso-engine/generator/map/viewer/view.ts";
import { esc } from "../dom.ts";

/** A toggle of the app's own, shown after the shared ones and before the height lines. */
export interface FilterExtra {
  key: string;
  label: string;
  title: string;
  /** CSS colour of a small swatch before the label. */
  swatch?: string;
  checked: boolean;
}

export interface MapFiltersOptions {
  extras?: FilterExtra[];
  /** A filter changed (already written in `filters`); for an extra, its new value. */
  onChange(key: keyof MapFilters | string, checked?: boolean): void;
}

const TOGGLES: Record<
  Exclude<FilterToggle, "contour" | "contourSmooth" | "steep">,
  [string, string]
> = {
  shade: ["Shade", "Light and shadow from the tile levels"],
  grid: ["Grid", "Tile borders, once a tile is more than 8 pixels"],
  chunks: [
    "Chunks",
    "Chunk borders: the smoothing is done chunk by chunk, like the game",
  ],
  items: ["Items", "A dot on each tile with a generated item (zoom in)"],
};

const check = (
  key: string,
  label: string,
  title: string,
  checked: boolean,
  attr: string,
  swatch = "",
  cls = "",
) =>
  `<label class="check${cls}" title="${
    esc(title)
  }"><input type="checkbox" ${attr}="${esc(key)}"${
    checked ? " checked" : ""
  }> ${swatch}${esc(label)}</label>`;

export function mountMapFilters(
  root: HTMLElement,
  filters: MapFilters,
  opts: MapFiltersOptions,
): void {
  const extras = opts.extras ?? [];
  root.classList.add("filters");
  root.innerHTML = [
    ...Object.entries(TOGGLES).map(([k, [label, title]]) =>
      check(k, label, title, filters[k as FilterToggle], "data-filter")
    ),
    ...extras.map((e) =>
      check(
        e.key,
        e.label,
        e.title,
        e.checked,
        "data-extra",
        e.swatch
          ? `<span class="swatch-filter" style="background:${
            esc(e.swatch)
          }"></span>`
          : "",
      )
    ),
    `<div class="filter-row">
      ${
      check(
        "contour",
        "Height",
        "Height lines over the map, every N levels; every 5th line is darker",
        filters.contour,
        "data-filter",
      )
    }
      <label class="check filter-num" title="Levels between two height lines">every
        <input type="number" data-num="contourStep" min="${CONTOUR_STEP.min}" max="${CONTOUR_STEP.max}" step="1" value="${filters.contourStep}"> lvl</label>
    </div>`,
    check(
      "contourSmooth",
      "Smooth",
      "Height lines from slightly blurred levels, drawn as smooth curves instead of tile steps",
      filters.contourSmooth,
      "data-filter",
      "",
      " filter-sub",
    ),
    `<div class="filter-row">
      ${
      check(
        "steep",
        "Steep",
        "Border between two neighbour tiles whose levels differ by more than N",
        filters.steep,
        "data-filter",
        `<span class="swatch-filter swatch-steep"></span>`,
      )
    }
      <label class="check filter-num" title="Level difference above which a border is drawn">diff &gt;
        <input type="number" data-num="steepDiff" min="${STEEP_DIFF.min}" max="${STEEP_DIFF.max}" step="1" value="${filters.steepDiff}"> lvl</label>
    </div>`,
  ].join("");

  root.addEventListener("change", (ev) => {
    const el = ev.target as HTMLInputElement;
    if (el.dataset.filter) {
      filters[el.dataset.filter as FilterToggle] = el.checked;
      opts.onChange(el.dataset.filter);
    } else if (el.dataset.extra) opts.onChange(el.dataset.extra, el.checked);
    // A number typed out of range shows the one kept once the field is left.
    else if (el.dataset.num) {
      el.value = String(filters[el.dataset.num as "contourStep" | "steepDiff"]);
    }
  });
  root.addEventListener("input", (ev) => {
    const el = ev.target as HTMLInputElement;
    const key = el.dataset.num as "contourStep" | "steepDiff" | undefined;
    if (!key) return;
    const range = key === "contourStep" ? CONTOUR_STEP : STEEP_DIFF;
    const n = typedNum(el.value, {
      min: range.min,
      max: range.max,
      integer: true,
    }, NaN);
    if (!Number.isFinite(n) || n === filters[key]) return;
    filters[key] = n;
    opts.onChange(key);
  });
}

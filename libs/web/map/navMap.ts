/// <reference lib="dom" />
/**
 * The nav map: the endless map of the game's world with its side panels, the
 * same in the Map Generator, the World and the City Config Editor.
 *
 *  - the map (blockMap.ts): blocks generated around the centre, drag to pan,
 *    wheel to zoom, click to pin, the app's paint and overlays;
 *  - the Position panel (mapPosition.ts): x, y, pixel size, − 1:1 +,
 *    Centre 0, 0, and the app's own fields and buttons;
 *  - the Map filters panel (mapFilters.ts): the shared filters and the app's
 *    own toggles;
 *  - the + and − keys (zoom), unless an input has focus.
 *
 *   const map = new NavMap(navMapParts(),   // #map, #mapPosition, #mapFilters
 *     prefs.filters, { layer, newData, onView, ... },              // BlockMap hooks
 *     { position: { buttons, onAction }, extras: [...], onFilter }); // the panels
 *
 * The page:
 *   <aside class="sidebar">
 *     …the app's sections (its map config)…
 *     <details class="insp-sec disclose" data-open="position" open>
 *       <summary><h2>Position</h2><span class="hint">…</span></summary>
 *       <div class="inspector-body" id="mapPosition"></div>
 *     </details>
 *     <details class="insp-sec disclose" data-open="filters" open>
 *       <summary><h2>Map filters</h2><span class="hint">drawn over the map</span></summary>
 *       <div class="inspector-body" id="mapFilters"></div>
 *     </details>
 *     …the app's other sections…
 *   </aside>
 *   <main class="main">
 *     <div class="map-wrap"><canvas id="map"></canvas></div>
 *     <div class="map-hover mono" id="hoverInfo">…</div>
 *   </main>
 * No zoom buttons over the map: they are in the Position panel.
 * Styles: css/mapView.css.
 */
import { BlockMap, type BlockMapHooks } from "./blockMap.ts";
import { byId, isTyping } from "../dom.ts";
import { type FilterExtra, mountMapFilters } from "./mapFilters.ts";
import type { MapFilters } from "@iso-engine/generator/map/viewer/view.ts";
import {
  type MapPosition,
  type MapPositionOptions,
  mountMapPosition,
} from "./mapPosition.ts";

export interface NavMapParts {
  /** The canvas, in a .map-wrap. */
  canvas: HTMLCanvasElement;
  /** Body of the Position section. */
  position: HTMLElement;
  /** Body of the Map filters section. */
  filters: HTMLElement;
}

/** The parts of the page by their usual ids: canvas #map, #mapPosition, #mapFilters. */
export function navMapParts(): NavMapParts {
  return {
    canvas: byId<HTMLCanvasElement>("map"),
    position: byId("mapPosition"),
    filters: byId("mapFilters"),
  };
}

export interface NavMapOptions {
  /** The app's part of the Position panel. */
  position?: MapPositionOptions;
  /** The app's own toggles of the Map filters panel. */
  extras?: FilterExtra[];
  /** A filter changed (the map is already drawn again); for an extra, its new value. */
  onFilter?(key: keyof MapFilters | string, checked?: boolean): void;
}

export class NavMap<X = null> extends BlockMap<X> {
  readonly position: MapPosition;

  constructor(
    parts: NavMapParts,
    filters: MapFilters,
    hooks: BlockMapHooks<X>,
    opts: NavMapOptions = {},
  ) {
    let position: MapPosition | null = null;
    super(parts.canvas, filters, {
      ...hooks,
      onView: () => {
        position?.sync();
        hooks.onView?.();
      },
    });
    position = this.position = mountMapPosition(
      parts.position,
      this,
      opts.position,
    );
    mountMapFilters(parts.filters, filters, {
      extras: opts.extras,
      onChange: (key, checked) => {
        this.requestDraw();
        opts.onFilter?.(key, checked);
      },
    });
    document.addEventListener("keydown", (ev) => {
      if (isTyping() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.key === "+" || ev.key === "=") this.zoom(1);
      else if (ev.key === "-") this.zoom(-1);
      else return;
      ev.preventDefault();
    });
  }
}

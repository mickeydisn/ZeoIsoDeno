/// <reference lib="dom" />
/**
 * The nav map: the game's endless world with its side panels, shared by the map editing apps.
 * - the map (blockMap.ts): blocks generated around the centre, drag to pan, wheel to zoom, click to pin, the app's
 *   paint and overlays;
 * - the Position panel (mapPosition.ts) and the Map filters panel (mapFilters.ts);
 * - + and − zoom, unless an input has focus.
 *
 *   const map = new NavMap(navMapParts(), prefs.filters, hooks, { position, extras, onFilter });
 *
 * The page gives #map, #mapPosition, #mapFilters and #hoverInfo. No zoom buttons over the map. Styles: css/mapView.css.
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

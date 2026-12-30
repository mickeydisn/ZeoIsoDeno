/// <reference lib="dom" />
/**
 * The Position panel of the endless map (blockMap.ts), the same in the Map
 * Generator and the World: the centre (x, y), the pixel size, the − 1:1 +
 * zoom buttons, Centre 0, 0, and a hint of what one pixel shows. The app adds
 * its own fields (the Map Generator's Map size), buttons (its move pad, the
 * World's Saved area) and a line of the hint.
 *
 *   const pos = mountMapPosition(byId("mapPosition"), map, {
 *     buttons: `<button type="button" data-act="saved">Saved area</button>`,
 *     onAction: (act) => { if (act === "saved") showSaved(); },
 *   });
 *   // in the map's onView hook:
 *   pos.sync();
 *
 * The page puts it in the left side menu, above the Filters:
 *   <details class="insp-sec disclose" data-open="position" open>
 *     <summary><h2>Position</h2><span class="hint">not saved</span></summary>
 *     <div class="inspector-body" id="mapPosition"></div>
 *   </details>
 * The + and − keys stay in the app's key handler: `map.zoom(1)`, `map.zoom(-1)`.
 * Styles: css/mapView.css (.map-pos, .map-zoom).
 */
import { typedNum } from "@iso-engine/core/num.ts";
import { clampPixel, pixelStep } from "@iso-engine/generator/map/viewer/view.ts";
import type { BlockMap } from "./blockMap.ts";
import { writeIdle } from "../dom.ts";

export interface MapPositionOptions {
  /** HTML of the app's own fields, in a .field-row after x, y and pixel size. Inputs with `data-p` go to onField. */
  fields?: string;
  /** HTML of the app's own buttons, after Centre 0, 0. Buttons with `data-act` go to onAction. */
  buttons?: string;
  /** The app's line of the hint, after the shared one. */
  // deno-lint-ignore no-explicit-any
  hint?(map: BlockMap<any>): string;
  /** One of the app's fields (`data-p`) changed. */
  onField?(key: string, el: HTMLInputElement | HTMLSelectElement): void;
  /** One of the app's buttons (`data-act`) was clicked. */
  onAction?(act: string, el: HTMLElement): void;
}

export interface MapPosition {
  /** Puts the view in the fields (not the one being typed in) and the hint: call it from the map's onView. */
  sync(): void;
}

// deno-lint-ignore no-explicit-any
export function mountMapPosition(
  root: HTMLElement,
  map: BlockMap<any>,
  opts: MapPositionOptions = {},
): MapPosition {
  root.classList.add("map-pos");
  root.innerHTML = `
    <div class="field-row">
      <label class="field" title="World tile at the centre of the map">x <input type="number" data-p="x" step="1"></label>
      <label class="field" title="World tile at the centre of the map">y <input type="number" data-p="y" step="1"></label>
      <label class="field" title="n &gt; 0: one tile is n pixels. n &lt; 0: one pixel is |n| tiles (one sample every |n| tiles: overview, levels not smoothed). The wheel, − / + and the + − keys change it.">Pixel
        <input type="number" data-p="pixel" step="1" min="-256" max="64"></label>
    </div>
    ${opts.fields ? `<div class="field-row">${opts.fields}</div>` : ""}
    <div class="btn-row">
      <div class="map-zoom">
        <button type="button" data-zoom="out" title="Zoom out: smaller pixel size (− key)">−</button>
        <button type="button" data-zoom="one" title="Pixel size 1: one tile per pixel">1:1</button>
        <button type="button" data-zoom="in" title="Zoom in: bigger pixel size (+ key)">+</button>
      </div>
      <button type="button" data-act="centre" title="Centre the map on world tile (0, 0)">Centre 0, 0</button>
    </div>
    ${opts.buttons ? `<div class="btn-row">${opts.buttons}</div>` : ""}
    <p class="hint" data-hint></p>`;

  const q = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  map.bindZoomButtons(
    q("[data-zoom=out]"),
    q("[data-zoom=one]"),
    q("[data-zoom=in]"),
  );

  const sync = () => {
    const c = map.centre, pixel = map.pixel, step = pixelStep(pixel);
    writeIdle(q<HTMLInputElement>("[data-p=x]"), Math.round(c.x));
    writeIdle(q<HTMLInputElement>("[data-p=y]"), Math.round(c.y));
    writeIdle(q<HTMLInputElement>("[data-p=pixel]"), pixel);
    q("[data-hint]").textContent = [
      pixel >= 1 ? `1 tile = ${pixel} px.` : `1 px = ${step} tiles.`,
      step > 1
        ? `Overview: one sample every ${step} tiles, levels not smoothed.`
        : "Click a tile to select it.",
      opts.hint?.(map) ?? "",
    ].filter(Boolean).join(" ");
  };

  root.addEventListener("input", (ev) => {
    const el = ev.target as HTMLInputElement | HTMLSelectElement;
    const key = el.dataset.p;
    if (!key) return;
    if (key !== "x" && key !== "y" && key !== "pixel") {
      return opts.onField?.(key, el);
    }
    const value = typedNum(
      el.value,
      { min: -1e7, max: 1e7, integer: true },
      NaN,
    );
    if (!Number.isFinite(value)) return;
    if (key === "pixel") return map.setPixel(clampPixel(value));
    const c = map.centre;
    map.setView(key === "x" ? value : c.x, key === "y" ? value : c.y);
  });
  // A typed pixel size of 0 or -1 shows as 1 once the field is left.
  root.addEventListener("change", sync);
  root.addEventListener("click", (ev) => {
    const btn = (ev.target as Element).closest<HTMLElement>("[data-act]");
    const act = btn?.dataset.act;
    if (!act) return;
    if (act === "centre") map.setView(0, 0);
    else opts.onAction?.(act, btn!);
  });

  sync();
  return { sync };
}

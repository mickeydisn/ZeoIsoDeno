/// <reference lib="dom" />
/**
 * The Cell section (right column): the selected cell as the engine sees it
 * (`cellDetail`), and the fields that edit it. A change is not saved here: it
 * calls back into app.ts, which sends `editTile` / `resetTiles` to the engine;
 * the engine answers with a new `cellDetail` and the panel is drawn again.
 */
import { esc } from "../../../../libs/web/dom.ts";
import type { ToScreen } from "@iso-game/protocol/toScreen.ts";
import type { TileEdit } from "../engine.ts";
import { hexToRgb, rgbToHex } from "../tools.ts";

type Cell = ToScreen["cellDetail"];
type Item = Cell["tile"]["items"][number];

export interface CellHooks {
  /** A field changed: the fields to write on cell (x, y). */
  onEdit(x: number, y: number, edit: TileEdit): void;
  /** "Reset this cell". */
  onReset(x: number, y: number): void;
  /** "Add item": open the asset picker next to `anchor`; the app edits the items. */
  onAddItem(anchor: Element, x: number, y: number): void;
  /** The map should show the cell (the position link). */
  onGoto(x: number, y: number): void;
}

/** The items without the one at `index` (an empty array clears the tile's items). */
export const withoutItem = (items: readonly Item[], index: number): Item[] =>
  items.filter((_, i) => i !== index).map((i) => ({ ...i }));

/** The items with a new asset on top (level 0, like the game's item action). */
export const withItem = (items: readonly Item[], key: string): Item[] => [...items.map((i) => ({ ...i })), { t: "Asset", key, lvl: 0 }];

/** The level typed by the user as a whole number, or null when it is not one. */
export function parseLevel(text: string): number | null {
  const s = text.trim();
  return /^-?\d{1,6}$/.test(s) ? Number(s) : null;
}

const itemName = (i: Item) => String(i.key ?? i.t ?? "?");

function itemRow(i: Item, idx: number): string {
  const extra = [i.t ? String(i.t) : "", typeof i.lvl === "number" ? `lvl ${i.lvl}` : ""].filter(Boolean).join(" · ");
  return `<li class="cell-item"><span class="name" title="${esc(itemName(i))}">${esc(itemName(i))}</span>${
    extra ? `<span class="muted">${esc(extra)}</span>` : ""
  }<button type="button" class="ico-btn danger" data-act="del-item" data-i="${idx}" title="Remove this item" aria-label="Remove item ${esc(itemName(i))}">Remove</button></li>`;
}

/** The HTML of the panel for a cell, or the hint when there is none. */
export function cellHtml(cell: Cell | null, engineState: string): string {
  if (!cell) {
    return engineState === "ready"
      ? `<p class="hint">Click a tile on the map to select it.</p>`
      : `<p class="hint">Engine: ${esc(engineState)}.</p>`;
  }
  const t = cell.tile;
  const color = rgbToHex(t.currentColor);
  const b = cell.building;
  const ents = cell.entities.length
    ? cell.entities.map((e) => esc(e.name || e.kind)).join(", ")
    : "none";
  const gen = t.genItems.length ? t.genItems.map((i) => esc(itemName(i))).join(", ") : "none";
  return `
    <dl class="stats cell-stats">
      <dt>Position</dt><dd><button type="button" class="ico-btn" data-act="goto" title="Centre the map on this cell">(${cell.x}, ${cell.y})</button>${
    cell.changed ? ` <span class="badge used" title="Differs from the generated map: it is saved">changed</span>` : ""
  }</dd>
      <dt><label for="cellZ">Height</label></dt><dd><input type="number" id="cellZ" data-f="z" step="1" value="${t.currentLvl}"></dd>
      <dt><label for="cellColor">Colour</label></dt><dd><input type="color" id="cellColor" data-f="color" value="${color}"> <span class="mono">${color}</span></dd>
      <dt>Flags</dt><dd><label class="check"><input type="checkbox" data-f="block"${t.isBlock ? " checked" : ""}> Block</label> <label class="check"><input type="checkbox" data-f="frise"${t.isFrise ? " checked" : ""}> Frise</label></dd>
      <dt>Biome</dt><dd>${esc(t.biome)}</dd>
      <dt>Peak</dt><dd>${esc(t.peakType)} <span class="muted">${esc(Number(t.peakValue).toFixed(2))}</span></dd>
      <dt>Item box</dt><dd>${t.itemsBox ? "yes" : "no"}</dd>
      <dt>Building</dt><dd>${
    b
      ? `${esc(b.config)} <span class="muted">#${b.id} · ${b.tiles} tiles · from (${b.x}, ${b.y})</span>`
      : "none"
  }</dd>
      <dt>Entities</dt><dd>${ents}</dd>
    </dl>
    ${t.isFrise ? `<p class="hint">A Frise cell ignores height and colour edits: editing them clears Frise.</p>` : ""}
    <h3 class="sec">Items <span class="count">${t.items.length}</span></h3>
    ${t.items.length ? `<ul class="cell-items">${t.items.map(itemRow).join("")}</ul>` : `<p class="hint">No item on this cell.</p>`}
    <p class="hint">Generated here: ${gen}</p>
    <div class="btn-row">
      <button type="button" data-act="add-item">Add item…</button>
      <button type="button" class="danger" data-act="reset" title="Put this cell back to the generated map">Reset this cell</button>
    </div>`;
}

export interface CellPanel {
  /** Draws the cell (null: none selected, or the engine is not ready). */
  render(cell: Cell | null, engineState: string): void;
}

/** Binds the panel in `root`; the fields call `hooks`. */
export function mountCellPanel(root: HTMLElement, hooks: CellHooks): CellPanel {
  let cell: Cell | null = null;

  root.addEventListener("change", (ev) => {
    const el = ev.target as HTMLInputElement;
    const f = el.dataset.f;
    if (!cell || !f) return;
    const { x, y } = cell;
    if (f === "color") hooks.onEdit(x, y, { color: hexToRgb(el.value) });
    else if (f === "block") hooks.onEdit(x, y, { block: el.checked });
    else if (f === "frise") hooks.onEdit(x, y, { frise: el.checked });
    else if (f === "z") {
      const z = parseLevel(el.value);
      if (z === null) el.value = String(cell.tile.currentLvl); // not a number: put the old one back
      else hooks.onEdit(x, y, { z });
    }
  });

  root.addEventListener("click", (ev) => {
    const btn = (ev.target as Element).closest<HTMLElement>("[data-act]");
    if (!btn || !cell) return;
    const { x, y } = cell;
    switch (btn.dataset.act) {
      case "goto":
        return hooks.onGoto(x, y);
      case "reset":
        return hooks.onReset(x, y);
      case "add-item":
        return hooks.onAddItem(btn, x, y);
      case "del-item":
        return hooks.onEdit(x, y, { items: withoutItem(cell.tile.items, Number(btn.dataset.i)) });
    }
  });

  return {
    render(next, engineState) {
      cell = next;
      // Keep the focus (by its field) when the engine's answer redraws the panel.
      const focus = (document.activeElement as HTMLElement | null)?.dataset?.f;
      root.innerHTML = cellHtml(next, engineState);
      if (focus && root.contains(document.activeElement) === false) {
        root.querySelector<HTMLElement>(`[data-f="${focus}"]`)?.focus();
      }
    },
  };
}

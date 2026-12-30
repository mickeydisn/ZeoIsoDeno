/// <reference lib="dom" />
/** The view settings kept in localStorage. */
import { readLocal, writeLocal } from "../../../libs/web/dom.ts";
import { clampNum } from "@iso-engine/core/num.ts";
import type { SheetEditorApp } from "./app.ts";

export const SCALE = { min: 0.1, max: 4 };
const STORE_KEY = "sheet-editor";

export function saveUi(app: SheetEditorApp): void {
  const { selected, scale, filter, guides } = app.state;
  writeLocal(STORE_KEY, { selected, scale, filter, guides });
}

export function restoreUi(app: SheetEditorApp): void {
  const saved = readLocal(STORE_KEY);
  const sel = saved.selected as
    | { dir?: unknown; file?: unknown }
    | null
    | undefined;
  if (sel && typeof sel.dir === "string" && typeof sel.file === "string") {
    app.state.selected = { dir: sel.dir, file: sel.file };
  }
  if (typeof saved.scale === "number") {
    app.state.scale = clampNum(saved.scale, SCALE, 1);
  }
  if (typeof saved.filter === "string") {
    app.state.filter = saved.filter as typeof app.state.filter;
  }
  const g = saved.guides as Record<string, unknown> | undefined;
  if (g && typeof g === "object") {
    for (const key of ["grid", "tiles", "form"] as const) {
      if (typeof g[key] === "boolean") app.state.guides[key] = g[key];
    }
  }
}

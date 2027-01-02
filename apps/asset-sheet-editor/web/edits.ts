/// <reference lib="dom" />
/** Changes to the modifiers of the current sheet, and its file name. */
import { errorText } from "@iso-engine/core/path.ts";
import { renameSheet as renameOnServer } from "./api.ts";
import { sheetFileName, sheetNameError } from "@iso-engine/asset/sheet/rename.ts";
import {
  copyCell,
  emptyCell,
  mergeCell,
  restoreCell,
  scopeCells,
  sheetGrid,
  swapCells,
} from "@iso-engine/asset/sheet/cells.ts";
import { defaultMods, emptySheetMods, normalizeMods } from "@iso-engine/asset/sheet/mods.ts";
import { scopeMods, setScopeMods, sheetModsEmpty } from "@iso-engine/asset/sheet/model.ts";
import { normalizeSheetMods, sheetSignature } from "@iso-engine/asset/sheet/format.ts";
import type { CellPos, Mods } from "./types.ts";
import { reloadDir } from "./load.ts";
import { save } from "./save.ts";
import type { SheetEditorApp } from "./app.ts";

export function editMods(app: SheetEditorApp, change: (m: Mods) => Mods): void {
  const cur = app.current();
  if (!cur || app.state.original) return;
  const { scope, cell } = app.state;
  if (scope !== "sheet" && !cell) return;
  const row = cell?.row ?? 0, col = cell?.col ?? 0;
  const before = scopeMods(cur.mods, scope, row, col);
  const after = normalizeMods(change(structuredClone(before)));
  if (JSON.stringify(after) === JSON.stringify(before)) return;
  const sheets = cur.entry.config.sheets;
  const mods = sheets[cur.file.name] ?? emptySheetMods();
  setScopeMods(mods, scope, row, col, after);
  sheets[cur.file.name] = mods;
  app.afterEdit(
    scopeCells(scope, row, col, sheetGrid(cur.file.width, cur.file.height)),
  );
}

export function resetScope(app: SheetEditorApp): void {
  app.editMods(() => defaultMods());
}

export function moveCell(
  app: SheetEditorApp,
  op: "drop" | "merge" | "empty" | "restore",
  src: CellPos,
  dst?: CellPos,
): void {
  const cur = app.current();
  if (!cur || app.state.original) return;
  const name = (p: CellPos) => `${p.row}:${p.col}`;
  const sheets = cur.entry.config.sheets;
  const mods = sheets[cur.file.name] ?? emptySheetMods();
  const before = sheetSignature(mods);
  let message = "";
  if (op === "empty") {
    emptyCell(mods, src);
    message = `Cell ${name(src)} emptied.`;
  } else if (op === "restore") {
    restoreCell(mods, src);
    message = `Cell ${name(src)} shows its own source cell again.`;
  } else if (dst && op === "merge") {
    mergeCell(mods, src, dst);
    message = `Cell ${name(src)} drawn over ${name(dst)}.`;
  } else if (dst) {
    const srcBlank = app.stage.isBlank(src.row, src.col),
      dstBlank = app.stage.isBlank(dst.row, dst.col);
    if (srcBlank && dstBlank) return;
    if (!srcBlank && dstBlank) {
      copyCell(mods, src, dst);
      message = `Cell ${name(src)} copied to ${name(dst)}.`;
    } else {
      swapCells(mods, src, dst);
      message = `Cells ${name(src)} and ${name(dst)} swapped.`;
    }
  }
  sheets[cur.file.name] = mods;
  if (sheetSignature(mods) === before) return;
  const cells: [number, number][] = [[src.row, src.col]];
  if (dst) {
    cells.push([dst.row, dst.col]);
    app.state.cell = dst;
    if (app.state.scope === "sheet") app.state.scope = "cell";
  }
  app.afterEdit(cells);
  app.stage.drawGuides();
  app.setStatus(message + " Save to apply.");
}

export function clearSheet(app: SheetEditorApp): void {
  const cur = app.current();
  if (!cur || sheetModsEmpty(cur.mods)) return;
  if (!confirm(`Remove every modifier of ${cur.file.name}?`)) return;
  // The tile iso of the rows (form, mask) is kept: the Tile iso section resets it.
  cur.entry.config.sheets[cur.file.name] = {
    ...emptySheetMods(),
    tiles: cur.mods?.tiles ?? {},
  };
  app.afterEdit();
  app.setStatus(`${cur.file.name}: modifiers cleared. Save to apply.`);
}

export function revert(app: SheetEditorApp): void {
  const cur = app.current();
  if (!cur) return;
  const saved = cur.entry.saved[cur.file.name];
  if (saved) {
    cur.entry.config.sheets[cur.file.name] = normalizeSheetMods(structuredClone(saved));
  } else cur.entry.config.sheets[cur.file.name] = emptySheetMods();
  app.afterEdit();
  app.setStatus(`${cur.file.name}: back to its last save.`);
}

export async function renameSheet(app: SheetEditorApp, name: string): Promise<void> {
  const cur = app.current();
  if (!cur || app.saving) return;
  const { entry, file } = cur;
  const to = sheetFileName(name);
  if (to === file.name) return;
  const invalid = sheetNameError(to);
  if (invalid) return app.setStatus(invalid, "error");
  // The server renames the sheet in the saved config: unsaved changes of the folder go first.
  if (app.isDirDirty(entry)) {
    if (
      !confirm(
        `${entry.dir} has changes not saved. Save them, then rename ${file.name} to ${to}?`,
      )
    ) return;
    await save(app, [entry]);
    if (app.isDirDirty(entry)) return;
  }
  try {
    const done = await renameOnServer(entry.dir, file.name, to);
    await reloadDir(app, entry.dir, done.to);
    const configs = done.configs.length ? ` Updated ${done.configs.join(", ")}.` : "";
    app.setStatus(
      `Renamed ${file.name} to ${done.to} (${done.files.length} PNG).${configs}`,
    );
  } catch (error) {
    app.setStatus(
      `Could not rename ${file.name}: ${errorText(error)}`,
      "error",
    );
  }
}

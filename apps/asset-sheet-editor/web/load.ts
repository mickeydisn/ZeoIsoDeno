/// <reference lib="dom" />
/** Reading the folders of sheets and their configs from the server. */
import { byId } from "../../../libs/web/dom.ts";
import { errorText } from "@iso-engine/core/path.ts";
import { fetchState } from "./api.ts";
import { sheetGrid } from "@iso-engine/asset/sheet/cells.ts";
import { parseConfig } from "@iso-engine/asset/sheet/format.ts";
import type { SheetEditorApp } from "./app.ts";
import { derivedRows } from "@iso-engine/asset/sheet/model.ts";
import { CELL_H } from "@iso-engine/asset/sheet/cells.ts";
import type { DirConfig, SheetFile } from "./types.ts";

/**
 * A sheet read from its _fixed file (onlyFixed) has the generated rows of
 * its config under its source rows: they are not part of the source.
 */
function withoutDerived(files: SheetFile[], config: DirConfig): SheetFile[] {
  for (const f of files) {
    const n = f.onlyFixed ? derivedRows(config.sheets[f.name], Infinity).length : 0;
    if (n && f.height - n * CELL_H >= CELL_H) f.height -= n * CELL_H;
  }
  return files;
}

/** Reads the folders and configs from the server (drops unsaved changes). */
export async function load(app: SheetEditorApp): Promise<void> {
  app.setStatus("Loading…");
  try {
    const server = await fetchState();
    app.images.clear();
    app.state.root = server.root;
    app.state.confDir = server.confDir;
    app.state.dirs = server.dirs.map((d) => {
      const config = parseConfig(d.config, d.dir);
      return {
        dir: d.dir,
        files: withoutDerived(d.files, config),
        config,
        saved: structuredClone(config.sheets),
      };
    });
    const sel = app.state.selected;
    if (sel && !app.findFile(sel.dir, sel.file)) app.state.selected = null;
    openLinkedRow(app);
    const added = server.dirs.flatMap((d) => d.added.map((f) => `${d.dir}/${f}`));
    const missing = server.dirs.flatMap((d) => d.missing.map((f) => `${d.dir}/${f}`));
    const errors = server.dirs.flatMap((d) => (d.error ? [d.error] : []));
    byId("brandHint").textContent =
      `Modifiers on the sheets of ${server.root}/, by sheet, row or cell. Saves ${server.confDir}/<dir>.json; the server renders <name>_fixed.png.`;
    byId("configDir").textContent = `${server.confDir}/`;
    app.render();
    void app.stage.show().then(() => app.stage.reveal());
    const sheets = app.state.dirs.reduce((n, d) => n + d.files.length, 0);
    const list = (names: string[]) =>
      names.slice(0, 4).join(", ") +
      (names.length > 4 ? ` and ${names.length - 4} more` : "");
    const parts = [`${app.state.dirs.length} folders, ${sheets} sheets.`];
    if (added.length) {
      parts.push(
        `New in ${server.root}: ${list(added)} (added to ${server.confDir}).`,
      );
    }
    if (missing.length) {
      parts.push(`PNG gone, kept in the config: ${list(missing)}.`);
    }
    if (errors.length) parts.push(`Not read: ${errors.join("; ")}.`);
    app.setStatus(parts.join(" "), errors.length ? "error" : undefined);
  } catch (error) {
    app.setStatus(`Could not load: ${errorText(error)}`, "error");
  }
}

/** Selects the deep-linked row (first cell, Row scope), then drops the row from the hash. */
export function openLinkedRow(app: SheetEditorApp): void {
  const row = app.linkedRow;
  app.linkedRow = null;
  const cur = app.current();
  if (row === null || !cur) return;
  if (row < sheetGrid(cur.file.width, cur.file.height).rows) {
    app.state.cell = { row, col: 0 };
    app.state.scope = "row";
  }
  history.replaceState(
    null,
    "",
    `#${encodeURIComponent(cur.entry.dir)}/${encodeURIComponent(cur.file.name)}`,
  );
}

/** Reads one folder from the server again (the others keep their unsaved changes), and shows sheet `file`. */
export async function reloadDir(app: SheetEditorApp, dir: string, file: string): Promise<void> {
  const server = await fetchState();
  const d = server.dirs.find((x) => x.dir === dir);
  const i = app.state.dirs.findIndex((x) => x.dir === dir);
  if (!d || i < 0) return void load(app);
  const config = parseConfig(d.config, d.dir);
  app.state.dirs[i] = {
    dir: d.dir,
    files: withoutDerived(d.files, config),
    config,
    saved: structuredClone(config.sheets),
  };
  app.state.selected = null;
  (document.activeElement as HTMLElement | null)?.blur();
  app.select(dir, file);
}

/** Reads the files of folder `dir` again (sizes, _fixed flags), keeping its config. */
export async function refreshFiles(app: SheetEditorApp, dir: string): Promise<void> {
  const server = await fetchState().catch(() => null);
  const d = server?.dirs.find((x) => x.dir === dir);
  const entry = app.state.dirs.find((x) => x.dir === dir);
  if (!d || !entry) return;
  app.images.clear();
  entry.files = withoutDerived(d.files, entry.config);
  app.render();
  if (app.state.selected?.dir === dir) void app.stage.show();
}

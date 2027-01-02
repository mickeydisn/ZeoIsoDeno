/// <reference lib="dom" />
/** Saving folder configs, and what the server's config pipeline answers. */
import { errorText } from "@iso-engine/core/path.ts";
import { putConfig } from "./api.ts";
import { configClient, describeReports } from "../../../libs/web/configClient.ts";
import { configKey } from "@iso-engine/config/relations.ts";
import { sheetGrid } from "@iso-engine/asset/sheet/cells.ts";
import { rebalanceSheetMods } from "@iso-engine/asset/sheet/model.ts";
import type { DirEntry } from "./ui/context.ts";
import { load, refreshFiles, reloadDir } from "./load.ts";
import type { SheetEditorApp } from "./app.ts";
import { changedElsewhere } from "../../../libs/web/editorPage.ts";

/**
 * Rebalances the sheets of `entry` that changed (all of them when `force`)
 * and saves its config. The server's config pipeline renders the _fixed
 * files and what reads them (listenToPipeline() shows how it went); `force`
 * asks it to render every _fixed file of the folder again.
 */
export async function saveDir(app: SheetEditorApp, entry: DirEntry, force = false): Promise<boolean> {
  const changed = entry.files.filter((f) => force || app.isSheetDirty(entry, f.name));
  // Each changed sheet: what its cells share moves up to their row, then to the sheet (same result).
  for (const file of changed) {
    const mods = entry.config.sheets[file.name];
    if (mods) {
      entry.config.sheets[file.name] = rebalanceSheetMods(
        mods,
        sheetGrid(file.width, file.height),
      );
    }
  }
  try {
    const done = await putConfig(entry.config);
    entry.saved = structuredClone(entry.config.sheets);
    if (force) {
      app.setStatus(`Saved ${done.saved}; rendering ${entry.dir} again…`);
      const reports = await configClient.build(
        configKey("asset-sheet-editor", entry.dir),
        { force: true },
      );
      app.setStatus(`${entry.dir}: ${describeReports(reports)}.`);
    } else {
      app.setStatus(
        done.changed ? `Saved ${done.saved}; the pipeline renders what changed.` : `${done.saved}: no change.`,
      );
    }
    return true;
  } catch (error) {
    app.setStatus(`${entry.dir}: ${errorText(error)}`, "error");
    return false;
  }
}

export async function save(app: SheetEditorApp, entries: DirEntry[], force = false): Promise<void> {
  if (app.saving || !entries.length) return;
  app.saving = true;
  app.render();
  let ok = 0;
  for (const entry of entries) if (await saveDir(app, entry, force)) ok++;
  app.saving = false;
  app.render();
  if (entries.length > 1 && ok === entries.length) {
    app.setStatus(`Saved ${ok} folders.`);
  }
}

export function saveCurrent(app: SheetEditorApp): void {
  const cur = app.current();
  if (cur && app.isDirDirty(cur.entry)) void save(app, [cur.entry]);
}

/**
 * What the server did after a change: a folder's _fixed files built (its
 * sheets are read again), a problem, or another page's edit of a config
 * (read again when app page has no unsaved change in that folder).
 */
export function listenToPipeline(app: SheetEditorApp): void {
  configClient.on({ domain: "asset-sheet-editor" }, (c) => {
    if (c.kind === "build") {
      const parts = [];
      if (c.files?.length) {
        parts.push(`${c.files.length} file(s) written or removed`);
      }
      if (c.issues?.length) parts.push(c.issues.join("; "));
      if (parts.length) {
        app.setStatus(
          `${c.name}: ${parts.join(" · ")}`,
          c.issues?.length ? "error" : undefined,
        );
      }
      void refreshFiles(app, c.name);
    } else if (c.kind === "error") {
      app.setStatus(`${c.name}: ${c.error}`, "error");
    }
  });
  configClient.onSettled({ domain: "asset-sheet-editor" }, (changes) => {
    if (changes.some((c) => c.kind === "resync")) {
      if (!app.state.dirs.some((d) => app.isDirDirty(d))) void load(app);
      return;
    }
    const dirs = new Set(
      changes.filter((c) => c.kind === "put" || c.kind === "delete").map((
        c,
      ) => c.name),
    );
    for (const dir of dirs) {
      const entry = app.state.dirs.find((d) => d.dir === dir);
      if (entry && app.isDirDirty(entry)) {
        app.setStatus(changedElsewhere(changes.filter((c) => c.name === dir)), "error");
      } else void reloadDir(app, dir, app.state.selected?.dir === dir ? app.state.selected.file : "");
    }
  }, { others: true });
}

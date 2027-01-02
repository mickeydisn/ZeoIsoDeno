/// <reference lib="dom" />
/** The model and sheet configs: reading, saving, reverting, copying and deleting. */
import { setStatusLine } from "../../../libs/web/dom.ts";
import { configClient } from "../../../libs/web/configClient.ts";
import { errorText } from "@iso-engine/core/path.ts";
import { checkModel, checkSheet } from "@iso-engine/asset/voxelEnv/conf.ts";
import { deleteConfig, exportSheets, fetchState, saveConfig } from "./api.ts";
import { fetchJson } from "../../../libs/web/http.ts";
import type { GameUse } from "@iso-engine/registry/gameUse.ts";
import { firstSel, fromHash, gameChanged, shownItems, validSel, same } from "./selection.ts";
import type { ModelEntry, SheetEntry } from "./types.ts";
import type { VoxelEnvApp } from "./app.ts";

const NAME_RE = /^[A-Za-z0-9_-]{1,64}$/;

function parseModel(text: string): ModelEntry {
  try {
    const { conf, problems } = checkModel(JSON.parse(text));
    return { saved: text, conf, problems };
  } catch (e) {
    return { saved: text, conf: checkModel({}).conf, problems: [errorText(e)] };
  }
}

function parseSheet(text: string): SheetEntry {
  try {
    const { conf, problems } = checkSheet(JSON.parse(text));
    return { saved: text, conf, problems };
  } catch (e) {
    return { saved: text, conf: checkSheet({}).conf, problems: [errorText(e)] };
  }
}

/** Reads every config; `keepEdits`: configs with unsaved changes are kept as they are. */
export async function reload(app: VoxelEnvApp, keepEdits = false): Promise<void> {
  try {
    const [state, use] = await Promise.all([
      fetchState(),
      // the editor works without it
      fetchJson<GameUse>("./api/games", { cache: "no-store" }).catch(() => app.use),
    ]);
    app.use = use;
    const kept: string[] = [];
    const models = new Map<string, ModelEntry>(),
      sheets = new Map<string, SheetEntry>();
    for (const [name, text] of Object.entries(state.models)) {
      const cur = app.models.get(name);
      if (keepEdits && cur && app.modelDirty(name)) {
        (models.set(name, cur), kept.push(name));
      } else models.set(name, parseModel(text));
    }
    for (const [name, text] of Object.entries(state.sheets)) {
      const cur = app.sheets.get(name);
      if (keepEdits && cur && app.sheetDirty(name)) {
        (sheets.set(name, cur), kept.push(name));
      } else sheets.set(name, parseSheet(text));
    }
    app.models = models, app.sheets = sheets, app.old = state.old;
    const bad = [...models].filter(([, e]) => e.problems.length).map((
      [n, e],
    ) => `${n}: ${e.problems[0]}`)
      .concat(
        [...sheets].filter(([, e]) => e.problems.length).map(([n, e]) => `${n}: ${e.problems[0]}`),
      );
    const sel = validSel(app, app.sel) ?? validSel(app, fromHash(app)) ??
      validSel(app, app.prefs.sel ?? null) ?? firstSel(app);
    app.select(sel, true);
    if (!shownItems(app).some((s) => same(s, sel))) gameChanged(app);
    void app.exports.refreshMarks().then(() => app.sidebar.render()).catch(() => {});
    if (bad.length) {
      setStatusLine(
        app.status,
        `Invalid configs: ${bad.join(" | ")}`,
        "error",
      );
    } else if (kept.length) {
      setStatusLine(
        app.status,
        `Changed elsewhere, kept your unsaved edits: ${kept.join(", ")}`,
        "error",
      );
    } else {setStatusLine(
        app.status,
        `${models.size} models, ${sheets.size} sheets.`,
      );}
  } catch (e) {
    setStatusLine(app.status, `Load failed: ${errorText(e)}`, "error");
  }
}

export async function save(app: VoxelEnvApp): Promise<void> {
  await write(app, app.currentKeys());
}

export async function saveAll(app: VoxelEnvApp): Promise<void> {
  await write(app, {
    models: [...app.models.keys()].filter((n) => app.modelDirty(n)),
    sheets: [...app.sheets.keys()].filter((n) => app.sheetDirty(n)),
  });
}

/** Writes models first (a sheet reads them), then sheets; each answer is the text on disk. */
export async function write(app: VoxelEnvApp, keys: { models: string[]; sheets: string[] }): Promise<void> {
  if (!keys.models.length && !keys.sheets.length) {
    return setStatusLine(app.status, "Nothing to save.");
  }
  const done: string[] = [];
  try {
    for (const n of keys.models) {
      const e = app.models.get(n)!;
      e.saved = await saveConfig("models", n, e.conf);
      e.conf = checkModel(JSON.parse(e.saved)).conf;
      done.push(`models/${n}`);
    }
    for (const n of keys.sheets) {
      const e = app.sheets.get(n)!;
      e.saved = await saveConfig("sheets", n, e.conf);
      e.conf = checkSheet(JSON.parse(e.saved)).conf;
      done.push(`sheets/${n}`);
    }
    if (keys.sheets.length) await exportSheets();
    void app.exports.refreshMarks().then(() => app.sidebar.render()).catch(() => {});
    setStatusLine(app.status, `Saved ${done.join(", ")}.`);
  } catch (e) {
    setStatusLine(
      app.status,
      `Save failed${done.length ? ` after ${done.join(", ")}` : ""}: ${errorText(e)}`,
      "error",
    );
  }
  app.sidebar.render();
  app.inspector.render();
  app.refreshView();
}

export function revert(app: VoxelEnvApp): void {
  const k = app.currentKeys();
  if (!confirm("Throw away the unsaved changes of the selection?")) return;
  for (const n of k.models) {
    app.models.set(n, parseModel(app.models.get(n)!.saved));
  }
  for (const n of k.sheets) {
    app.sheets.set(n, parseSheet(app.sheets.get(n)!.saved));
  }
  app.select(validSel(app, app.sel) ?? firstSel(app), true);
  setStatusLine(app.status, "Back to the saved files.");
}

export async function duplicateModel(app: VoxelEnvApp): Promise<void> {
  const from = app.modelName();
  if (!from) return;
  const name = prompt(`New model, a copy of "${from}":`, `${from}_2`)?.trim();
  if (!name) return;
  if (!NAME_RE.test(name)) {
    return setStatusLine(
      app.status,
      "A model name: letters, digits, _ and -.",
      "error",
    );
  }
  try {
    const conf = structuredClone(app.models.get(from)!.conf);
    const text = await saveConfig("models", name, conf, true);
    app.models.set(name, parseModel(text));
    app.models = new Map(
      [...app.models].sort(([a], [b]) => a.localeCompare(b)),
    );
    app.select({ kind: "model", model: name });
    setStatusLine(app.status, `Created models/${name}.`);
  } catch (e) {
    setStatusLine(app.status, `Duplicate failed: ${errorText(e)}`, "error");
  }
}

export async function deleteModel(app: VoxelEnvApp): Promise<void> {
  const name = app.modelName();
  if (!name) return;
  const users = [...app.sheets].filter(([, e]) => e.conf.rows.some((r) => r.model === name)).map(([n]) => n);
  if (users.length) {
    return setStatusLine(
      app.status,
      `"${name}" is used by ${users.join(", ")}: not deleted.`,
      "error",
    );
  }
  if (!confirm(`Delete the model "${name}"?`)) return;
  try {
    await deleteConfig("models", name);
    app.models.delete(name);
    app.select(firstSel(app), true);
    setStatusLine(app.status, `Deleted models/${name}.`);
  } catch (e) {
    setStatusLine(app.status, `Delete failed: ${errorText(e)}`, "error");
  }
}

export function listenToPipeline(app: VoxelEnvApp): void {
  // A model or sheet changed elsewhere (another page, a hand edit): read it again, unless it has unsaved changes here.
  configClient.onSettled({ affecting: "asset-voxel-env" }, (changes) => {
    if (changes.some((c) => c.kind === "resync")) return app.reload(true);
    const touched = changes.filter((c) =>
      (c.kind === "put" || c.kind === "delete") &&
      (c.domain === "asset-voxel-model" || c.domain === "asset-voxel-env")
    );
    if (touched.length) app.reload(true);
  }, { others: true });
}

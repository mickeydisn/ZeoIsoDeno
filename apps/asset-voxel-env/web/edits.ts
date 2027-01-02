/// <reference lib="dom" />
/** Changes to the model or sheet selected. */
import { writeLocal } from "../../../libs/web/dom.ts";
import { checkModel } from "@iso-engine/asset/voxelEnv/conf.ts";
import { kindOf, type ModelConf, type ParamTree, PREFS_KEY, type SheetRow } from "./types.ts";
import type { VoxelEnvApp } from "./app.ts";

export function editModel(app: VoxelEnvApp, fn: (c: ModelConf) => ModelConf): void {
  const n = app.modelName(), e = n ? app.models.get(n) : null;
  if (!n || !e) return;
  const before = e.conf.archetype;
  e.conf = fn(structuredClone(e.conf));
  if (e.conf.archetype !== before) {
    // Keep only the parameters the new archetype knows.
    e.conf.params = checkModel({ ...e.conf, params: e.conf.params }).conf.params;
    app.inspector.render();
  }
  app.afterEdit();
}

export function editRow(app: VoxelEnvApp, fn: (r: SheetRow) => SheetRow): void {
  const s = app.sel;
  if (s?.kind !== "row") return;
  const e = app.sheets.get(s.sheet)!;
  const before = e.conf.rows[s.row].model;
  e.conf = {
    ...e.conf,
    rows: e.conf.rows.map((
      r,
      i,
    ) => (i === s.row ? fn(structuredClone(r)) : r)),
  };
  if (e.conf.rows[s.row].model !== before) app.inspector.render();
  app.afterEdit();
}

export function editParams(app: VoxelEnvApp, fn: (p: ParamTree) => ParamTree): void {
  if (!app.row()) {
    return app.editModel((c) => ({ ...c, params: fn(c.params) }));
  }
  app.editRow(({ overrides, ...r }) => {
    const p = fn(overrides ?? {});
    return Object.keys(p).length ? { ...r, overrides: p } : r;
  });
}

/** Switches a sheet on or off in the game (saved with the sheet). */
export function setOn(app: VoxelEnvApp, sheet: string, index: number, on: boolean): void {
  const e = app.sheets.get(sheet)!;
  e.conf = {
    ...e.conf,
    rows: e.conf.rows.map((r, i) => {
      if (i !== index) return r;
      const { off: _, ...rest } = r;
      return on ? rest : { ...rest, off: true };
    }),
  };
  app.inspector.render();
  app.afterEdit();
}

/** A new sheet of the model shown, in the file of its other sheets (else the file of its kind). */
export function addSheet(app: VoxelEnvApp): void {
  const name = app.modelName();
  if (!name) return;
  const kind = kindOf(app.models.get(name)!.conf.archetype);
  const file = app.rowsOf(name)[0]?.sheet ??
    [...app.sheets].map(([sheet, e]) => ({
      sheet,
      n: e.conf.rows.filter((r) => kindOf(app.models.get(r.model)?.conf.archetype ?? "") === kind).length,
    })).sort((a, b) => b.n - a.n)[0]?.sheet;
  if (!file) return;
  const used = new Set(
    [...app.sheets.values()].flatMap((e) => e.conf.rows.map((r) => r.label)),
  );
  let i = 1;
  while (used.has(`vox_${name}_${i}`)) i++;
  const e = app.sheets.get(file)!;
  e.conf = {
    ...e.conf,
    rows: [...e.conf.rows, {
      label: `vox_${name}_${i}`,
      model: name,
      seed: app.seed(),
    }],
  };
  app.select({ kind: "row", sheet: file, row: e.conf.rows.length - 1 });
}

/** A variant was clicked (or paged): a row takes its seed, a model alone remembers it. */
export function setSeed(app: VoxelEnvApp, seed: number): void {
  if (app.sel?.kind === "row") return app.editRow((r) => ({ ...r, seed }));
  const n = app.modelName();
  if (!n) return;
  app.prefs.seeds[n] = seed;
  writeLocal(PREFS_KEY, app.prefs);
  app.inspector.render();
  app.refreshView();
}

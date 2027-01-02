/// <reference lib="dom" />
/** What can be selected, in the order of the side menu and from the address. */
import type { Selection } from "./types.ts";
import type { VoxelEnvApp } from "./app.ts";

export const same = (a: Selection | null, b: Selection | null) => JSON.stringify(a) === JSON.stringify(b);

export function validSel(app: VoxelEnvApp, s: Selection | null): Selection | null {
  if (!s) return null;
  if (s.kind === "model") return app.models.has(s.model) ? s : null;
  if (s.kind === "code") return app.use.nature.includes(s.group) ? s : null;
  const sh = app.sheets.get(s.sheet);
  return sh && s.row >= 0 && s.row < sh.conf.rows.length ? s : null;
}

export function firstSel(app: VoxelEnvApp): Selection | null {
  const [sheet, e] = [...app.sheets][0] ?? [];
  if (sheet && e.conf.rows.length) return { kind: "row", sheet, row: 0 };
  const model = [...app.models.keys()][0];
  return model ? { kind: "model", model } : null;
}

export function fromHash(app: VoxelEnvApp): Selection | null {
  const [kind, a, b] = decodeURIComponent(location.hash.slice(1)).split("/");
  if (kind === "model" && a) return { kind: "model", model: a };
  if (kind === "code" && a) return validSel(app, { kind: "code", group: a });
  if (kind === "sheet" && a) {
    const sh = app.sheets.get(a);
    const i = sh ? Math.max(0, sh.conf.rows.findIndex((r) => r.label === b)) : 0;
    return { kind: "row", sheet: a, row: i };
  }
  return null;
}

/** The items of the side menu, in order (a model, then its sheets; then what is code). */
export function shownItems(app: VoxelEnvApp): Selection[] {
  return [
    ...app.tree().flatMap((k) => k.archetypes).flatMap((a) => a.models)
      .flatMap((model): Selection[] => [
        { kind: "model", model },
        ...app.shownRows(model).map(({ sheet, index }): Selection => ({
          kind: "row",
          sheet,
          row: index,
        })),
      ]),
    ...app.codeKinds().flatMap((k) => k.sheets).map(({ group }): Selection => ({ kind: "code", group })),
  ];
}

/** Arrow keys: the next or previous item of the side menu. */
export function stepSelection(app: VoxelEnvApp, d: number): void {
  const items = shownItems(app), i = items.findIndex((s) => same(s, app.sel));
  const next = items[Math.max(0, Math.min(items.length - 1, i + d))];
  if (next) app.select(next);
}

export function gameChanged(app: VoxelEnvApp): void {
  const items = shownItems(app);
  if (app.filter.choice !== "all" && !items.some((s) => same(s, app.sel))) {
    const first = items.find((s) => s.kind !== "model");
    if (first) return app.select(first);
  }
  app.sidebar.render();
}

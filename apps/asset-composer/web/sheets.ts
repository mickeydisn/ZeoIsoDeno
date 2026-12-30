/// <reference lib="dom" />
/** The sheets of the open config: loading them and cutting them with their layout. */
import { ASSET_CONFIG_URL } from "@iso-engine/config/paths.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { fetchJson } from "../../../libs/web/http.ts";
import {
  normalizeCell,
  reconcile,
  sheetOf,
} from "@iso-engine/asset/composer/config.ts";
import {
  inferLayout,
  type Layout,
  layoutGeometry,
  layoutLabel,
  layoutOf,
  relayoutSheet,
  unitCount,
} from "@iso-engine/asset/composer/layout.ts";
import { assetSrc } from "./paths.ts";
import type { ComposerApp } from "./app.ts";

export function setGroupLayout(
  app: ComposerApp,
  group: string,
  layout: Layout,
): void {
  const { state } = app;
  const rows = state.groups.find((g) => g.name === group)?.rows ?? [];
  const files = [...new Set(rows.map((r) => r.file))].filter((f) =>
    layoutOf(state, f) !== layout
  );
  if (!files.length) return;
  // Other groups holding rows of these sheets: their rows are cut again too.
  const others = state.groups
    .filter((g) =>
      g.name !== group && g.rows.some((r) => files.includes(r.file))
    )
    .map((g) => g.name);
  relayout(app, files, layout);
  app.status(
    `${group}: ${layoutLabel(layout)}. Cut again: ${files.join(", ")}` +
      (others.length ? `; their rows in ${others.join(", ")} follow.` : "."),
  );
}

/** Cuts `files` again with `layout` (rows keep their groups and places). */
export function relayout(
  app: ComposerApp,
  files: string[],
  layout: Layout,
): void {
  const { state, library } = app;
  app.edit(() => {
    for (const file of files) {
      const sheet = library.sheets.get(file);
      if (sheet) {
        relayoutSheet(
          state,
          file,
          layout,
          unitCount(sheet.height, layout),
          () => normalizeCell(null),
        );
      }
    }
    library.cut((f) => layoutOf(state, f));
    app.clearSelection();
    return true;
  });
}

/** The Asset Manager configs: the layout of each sheet of img/asset-opti. */
export async function loadAssetTypes(app: ComposerApp): Promise<void> {
  try {
    const configs = await fetchJson<TypeAssetGroupConfig[]>(ASSET_CONFIG_URL);
    app.assetTypes = new Map(
      configs.map((
        c,
      ) => [c.src.replace(/^\.?\//, ""), c.imgType ?? "default"]),
    );
  } catch {
    app.assetTypes = new Map(); // no server API: layouts are guessed from the width
  }
}

/**
 * Loads the PNGs of the input path, gives a layout to the sheets with none
 * yet, cuts them into rows and matches the rows to the groups. Returns the
 * sheets given a layout other than default.
 *
 * A sheet with no layout was cut in 224px rows of 4 cells (configs saved
 * before layouts): its rows are moved to the new layout, groups and cells kept.
 */
export async function scan(app: ComposerApp): Promise<string[]> {
  const { state, library } = app;
  const entries = await app.workspace.listSheets(state.inputPath);
  const failures = await library.load(entries);
  const relaid: string[] = [];
  for (const sheet of library.sheets.values()) {
    if (state.sheets[sheet.file]?.layout) continue;
    const layout = inferLayout(
      sheet.width,
      app.assetTypes.get(assetSrc(app, sheet.file)),
    );
    state.sheets[sheet.file] = {
      ...sheetOf(state, sheet.file),
      layout: "default",
    };
    const units = unitCount(sheet.height, layout);
    if (
      relayoutSheet(
        state,
        sheet.file,
        layout,
        units,
        () => normalizeCell(null),
      )
    ) {
      relaid.push(`${sheet.file} (${layout})`);
    }
  }
  const rows = library.cut((file) => layoutOf(state, file));
  reconcile(state, rows);
  const base = `${entries.length} PNG · ${rows.length} row${
    rows.length === 1 ? "" : "s"
  }`;
  if (failures.length) {
    app.status(`${base}. ${failures[0]}`, "error");
    return relaid;
  }
  // A wider sheet loses its right part, a partial last row is dropped.
  const odd = [...library.sheets.values()].filter((s) => {
    const unit = layoutGeometry(layoutOf(state, s.file));
    return s.width !== unit.width || s.height % unit.height !== 0;
  });
  app.status(
    odd.length
      ? `${base}. Not the size of their layout's rows, cut on export: ${
        odd.map((s) =>
          `${s.file} ${s.width}×${s.height} (${layoutOf(state, s.file)})`
        ).join(", ")
      }`
      : base,
  );
  return relaid;
}

/// <reference lib="dom" />
/** Where the open config's sheets come from and where its PNG go. */
import {
  ASSET_DIRECTORY_PATH,
  ASSET_GEN_DIRECTORY_PATH,
} from "@iso-engine/config/paths.ts";
import { safeFileName } from "../../../libs/web/fsAccess.ts";
import { CELL_H } from "@iso-engine/asset/composer/constants.ts";
import {
  normalizeTileIso,
  type TileIsoConf,
} from "@iso-engine/asset/tileIso/model.ts";
import { layoutTile } from "@iso-engine/asset/composer/config.ts";
import {
  isLayout,
  type Layout,
  layoutOf,
} from "@iso-engine/asset/composer/layout.ts";
import { exportNames, isAnimGroup as isAnimGroupOf } from "./io/exporter.ts";
import type { ComposerApp } from "./app.ts";

export function sourceDir(app: ComposerApp): string | null {
  if (!app.workspace.server) return null;
  const path = [app.state.folder, app.state.inputPath].filter(Boolean).join(
    "/",
  ).replace(/\/+$/, "");
  const prefix = ASSET_GEN_DIRECTORY_PATH.replace(/\/+$/, "") + "/";
  const dir = path.startsWith(prefix) ? path.slice(prefix.length) : "";
  return dir && !dir.includes("/") ? dir : null;
}

export function isFixed(app: ComposerApp, file: string): boolean {
  const dir = app.sourceDir();
  return !!dir &&
    !!app.menuData.sources.find((d) => d.dir === dir)?.fixed.includes(file);
}

export function tileFor(
  app: ComposerApp,
  file: string,
  index: number,
): { conf: TileIsoConf; own: boolean } {
  const dir = app.sourceDir();
  const row = app.library.row(file, index);
  const band = row ? Math.floor((index * row.height) / CELL_H) : index;
  const stored = dir === null
    ? undefined
    : app.menuData.sources.find((d) => d.dir === dir)?.tiles?.[file]
      ?.[String(band)];
  const fallback = layoutTile(layoutOf(app.state, file));
  return stored
    ? { conf: normalizeTileIso(stored, fallback), own: true }
    : { conf: fallback, own: false };
}

/** The output folder, relative to the repository root when known. */
export function outputDir(app: ComposerApp): string {
  const root = app.workspace.server ? app.state.folder : app.workspace.name;
  return [root, app.state.outputPath].filter(Boolean).join("/");
}

export function exportPath(app: ComposerApp, group: string): string {
  const name = exportNames(app.state).get(group) ??
    safeFileName(group, "group") + ".png";
  return [outputDir(app), name].filter(Boolean).join("/");
}

export function isAnimGroup(app: ComposerApp, group: string): boolean {
  return isAnimGroupOf(app.state, group);
}

/** The export of `group` relative to img/asset-opti (the Asset Manager's src); "" when outside it. */
export function assetSrc(app: ComposerApp, group: string): string {
  const prefix = ASSET_DIRECTORY_PATH.replace(/\/+$/, "") + "/";
  const path = app.exportPath(group);
  return path.startsWith(prefix) ? path.slice(prefix.length) : "";
}

export function assetLayout(app: ComposerApp, group: string): Layout | null {
  const type = app.assetTypes.get(assetSrc(app, group));
  return isLayout(type) ? type : null;
}

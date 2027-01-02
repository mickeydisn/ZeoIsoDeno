/// <reference lib="dom" />
/** Opening configs: menu, switching, reading and leaving the open one. */
import { ASSET_GEN_DIRECTORY_PATH } from "@iso-engine/config/paths.ts";
import { errorText } from "../../../libs/web/fsAccess.ts";
import { showGroup } from "@iso-engine/asset/composer/groups.ts";
import { listServerConfigs, listSourceDirs } from "./io/workspace.ts";
import { scan } from "./sheets.ts";
import { saveAll } from "./io/build.ts";
import type { ComposerApp } from "./app.ts";

/**
 * Before leaving the open config: saves the view settings, and asks to
 * save unsaved changes. False: stay.
 */
export async function leave(app: ComposerApp, to: string): Promise<boolean> {
  if (app.dirty) {
    if (
      !confirm(
        `${app.workspace.configName} has unsaved changes. Save them (and their PNG) before opening ${to}?`,
      )
    ) {
      return false;
    }
    return await saveAll(app);
  }
  await app.flushSave();
  return true;
}

/** Reads the config, then the sheets, of the current workspace. */
export async function boot(app: ComposerApp): Promise<void> {
  app.clearSelection();
  app.status(`Reading ${app.workspace.configName}…`);
  try {
    app.applyConfig(await app.workspace.readConfig());
  } catch (error) {
    app.status(
      `Could not read ${app.workspace.configName}: ${errorText(error)}`,
      "error",
    );
    app.applyConfig(null);
  }
  let relaid: string[] = [];
  try {
    relaid = await scan(app);
  } catch (error) {
    app.status(
      `Cannot read the sheets of "${app.state.inputPath || "."}": ${
        errorText(error)
      }`,
      "error",
    );
  }
  app.markSaved();
  app.setDirty(false);
  app.render({ resetScroll: true });
  // The state before the first edit.
  if (app.workspace.server) {
    app.histories.of(app.workspace.server, app.configText());
  }
  app.refreshUndo();
  if (relaid.length && app.workspace.writable) {
    // Write the layouts now: the rows on disk were 224px bands, not assets.
    await app.workspace.writeConfig(app.configText());
    app.status(
      `${app.workspace.configName}: rows of ${
        relaid.join(", ")
      } are now whole assets (their layout). Saved.`,
    );
  }
}

/** Reads the configs and the folders of img/asset-gen again for the menu. */
export async function refreshMenu(app: ComposerApp): Promise<void> {
  const [configs, sources] = await Promise.all([
    listServerConfigs(),
    listSourceDirs(),
  ]);
  app.menuData = { configs, sources };
  app.els.btnForceAll.disabled = app.forcing || !configs.length;
  app.groups.render();
  app.inspector.sync();
  // The Sheet Editor's tile iso came with the sources.
  app.stage.repaint();
  app.tileIso.sync();
}

/**
 * Shows `group` (null: the config's own active group) of config `config`;
 * another config is saved, then opened.
 */
export async function switchTo(
  app: ComposerApp,
  config: string,
  group: string | null,
): Promise<void> {
  if (!config || config === app.workspace.server) {
    if (group) {
      app.edit(() => showGroup(app.state, group), { resetScroll: true });
    }
    return;
  }
  if (!(await leave(app, `${config}.json`))) return;
  await app.workspace.useServer(config);
  await boot(app);
  if (group && showGroup(app.state, group)) {
    app.render({ resetScroll: true });
    app.save();
  }
  await refreshMenu(app);
  app.els.groupList.querySelector(".menu-item.is-active")?.scrollIntoView({
    block: "nearest",
  });
}

/**
 * Opens the deep-linked config (#<config>/<group>), else the one opened
 * last time, else the first one.
 */
export async function restore(app: ComposerApp, hash: string): Promise<void> {
  const names = app.menuData.configs.map((c) => c.name);
  const slash = hash.indexOf("/");
  const linked = decodeURIComponent(slash < 0 ? hash : hash.slice(0, slash));
  if (linked && names.includes(linked)) {
    return await switchTo(
      app,
      linked,
      slash < 0 ? null : decodeURIComponent(hash.slice(slash + 1)) || null,
    );
  }
  const remembered = await app.workspace.remembered();
  const config = remembered && names.includes(remembered)
    ? remembered
    : names[0];
  if (config) return await switchTo(app, config, null);
  app.status(
    `No config in iso-config/asset-composer/. Create one from a folder of ${ASSET_GEN_DIRECTORY_PATH} in the menu.`,
  );
}

/** Reads the open config, its sheets and the menu again (asks first to drop unsaved changes). */
export async function reload(app: ComposerApp): Promise<void> {
  if (
    app.dirty &&
    !confirm(
      `${app.workspace.configName} has unsaved changes. Drop them and read it again?`,
    )
  ) return;
  // Only a quiet save of the view settings can be pending here: keep it.
  await app.flushSave();
  if (app.workspace.writable) await boot(app);
  await refreshMenu(app);
}

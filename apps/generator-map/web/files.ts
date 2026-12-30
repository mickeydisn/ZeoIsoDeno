/// <reference lib="dom" />
/** Map Generator: reading the configs, and what changed elsewhere. */
import { setStatusLine } from "../../../libs/web/dom.ts";
import { loadMap, MAP_TEMPLATE, isDirty } from "@iso-engine/generator/map/model.ts";
import { assetIndex } from "@iso-engine/generator/map/items.ts";
import { type ConfigChange } from "../../../libs/web/configClient.ts";
import { pickName, readMessage } from "../../../libs/web/configEditor.ts";
import { fetchState } from "./api.ts";
import { type MapApp } from "./app.ts";

/**
 * Changes made elsewhere (another app or tab, a hand edit): the assets are
 * read again at once; the map configs too, unless one has unsaved changes.
 */
export async function onConfigChanges(app: MapApp, changes: ConfigChange[]): Promise<void> {
  const maps = changes.filter((c) =>
    c.domain === "generator-map" || c.kind === "resync"
  );
  if (maps.length) {
    if ([...app.configs.values()].some(isDirty)) {
      const names = [...new Set(maps.map((c) => c.name).filter(Boolean))]
        .join(", ");
      setStatusLine(
        app.status,
        `Map configs changed elsewhere${
          names ? ` (${names})` : ""
        }: Reload to see them (unsaved changes here)`,
        "error",
      );
    } else await app.load();
    return;
  }
  try {
    app.assets = assetIndex((await fetchState()).assets ?? []);
    app.thumbs.reset(app.assets);
    app.renderInspector();
    setStatusLine(
      app.status,
      `Assets updated (${
        [...new Set(changes.map((c) => `${c.domain}/${c.name}`))].join(", ")
      })`,
    );
  } catch (e) {
    setStatusLine(
      app.status,
      `Could not read the assets again: ${(e as Error).message}`,
      "error",
    );
  }
}

export async function loadConfigs(app: MapApp): Promise<void> {
  setStatusLine(app.status, "Loading iso-config/generator-map/…");
  try {
    const state = await fetchState();
    app.histories.clear();
    app.configs = new Map(
      Object.entries(state.configs).map((
        [name, files],
      ) => [name, loadMap(files)]),
    );
    app.assets = assetIndex(state.assets ?? []);
    app.thumbs.reset(app.assets);
    const name = pickName(app.configs, app.prefs.current, MAP_TEMPLATE);
    setStatusLine(app.status, readMessage(app.configs));
    if (name) app.open(name);
  } catch (e) {
    setStatusLine(
      app.status,
      `Could not read the configs: ${(e as Error).message}`,
      "error",
    );
  }
}

/// <reference lib="dom" />
/** Map Generator: reading the configs, and what changed elsewhere. */
import { setStatusLine } from "../../../libs/web/dom.ts";
import { loadMap, MAP_TEMPLATE } from "@iso-engine/generator/map/viewer/model.ts";
import { assetIndex } from "@iso-engine/generator/map/plants/items.ts";
import { type ConfigChange } from "../../../libs/web/configClient.ts";
import { pickName, readMessage } from "../../../libs/web/configEditor.ts";
import { fetchState } from "./api.ts";
import { type MapApp } from "./app.ts";

export const isMapChange = (c: ConfigChange) => c.domain === "generator-map" || c.kind === "resync";

/** Changes made elsewhere (another app or tab, a hand edit): the map configs are read again, or only the assets. */
export async function onConfigChanges(app: MapApp, changes: ConfigChange[]): Promise<void> {
  if (changes.some(isMapChange)) return app.load();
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

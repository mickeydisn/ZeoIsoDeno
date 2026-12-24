/// <reference lib="dom" />
/** Map Generator: the file actions (save, revert, reload, new, duplicate, rename, delete). */
import { setStatusLine } from "../../../libs/web/dom.ts";
import {
  defaultMapConf,
  formatMapFiles,
} from "@iso-engine/generator/map/conf.ts";
import {
  isDirty,
  isValidName,
  loadMap,
  MAP_TEMPLATE,
  uniqueName,
} from "@iso-engine/generator/map/model.ts";
import { deleteConfig, saveConfig } from "./api.ts";
import { type MapConf } from "./types.ts";
import { type MapApp } from "./app.ts";

export async function save(
  app: MapApp,
  name = app.prefs.current,
): Promise<boolean> {
  const c = app.configs.get(name);
  if (!c) return false;
  try {
    const out = await saveConfig(name, formatMapFiles(c.conf));
    c.saved = out.files;
    c.problems = [];
    setStatusLine(
      app.status,
      out.written.length
        ? `Saved iso-config/generator-map/${name}/: ${
          out.written.map((k) => `${k}.json`).join(", ")
        }`
        : `${name}: nothing changed`,
    );
    if (name === app.prefs.current) app.renderInspector();
    app.afterEdit();
    return true;
  } catch (e) {
    setStatusLine(
      app.status,
      `${name} not saved: ${(e as Error).message}`,
      "error",
    );
    return false;
  }
}

export async function saveAll(app: MapApp): Promise<void> {
  const dirty = [...app.configs.entries()].filter(([, c]) => isDirty(c)).map(
    ([n]) => n,
  );
  let ok = 0;
  for (const name of dirty) if (await save(app, name)) ok++;
  if (ok === dirty.length) {
    setStatusLine(
      app.status,
      `Saved ${ok} config${ok === 1 ? "" : "s"}: ${dirty.join(", ")}`,
    );
  }
}

export function revert(app: MapApp): void {
  const c = app.current;
  if (!c) return;
  const fresh = loadMap(c.saved);
  c.conf = fresh.conf;
  c.problems = fresh.problems;
  app.renderInspector();
  app.afterEdit();
  setStatusLine(
    app.status,
    `${app.prefs.current}: back to the saved files`,
  );
}

export async function reload(app: MapApp): Promise<void> {
  if (
    [...app.configs.values()].some(isDirty) &&
    !confirm("Drop the unsaved changes and read the files again?")
  ) return;
  await app.load();
}

export function askName(
  app: MapApp,
  question: string,
  suggestion: string,
): string | null {
  const raw = prompt(question, uniqueName(suggestion, app.configs.keys()));
  if (raw === null) return null;
  const name = raw.trim();
  if (!isValidName(name)) {
    setStatusLine(
      app.status,
      `"${name}": letters, digits, _ and - only (64 at most)`,
      "error",
    );
    return null;
  }
  if (app.configs.has(name)) {
    setStatusLine(app.status, `${name}/ already exists`, "error");
    return null;
  }
  return name;
}

/** Writes a new folder with `conf` and opens it. */
export async function create(
  app: MapApp,
  name: string,
  conf: MapConf,
  what: string,
): Promise<boolean> {
  try {
    const out = await saveConfig(name, formatMapFiles(conf), true);
    app.configs.set(name, loadMap(out.files));
    app.configs = new Map(
      [...app.configs.entries()].sort((
        [a],
        [b],
      ) => (a === MAP_TEMPLATE
        ? -1
        : b === MAP_TEMPLATE
        ? 1
        : a.localeCompare(b))
      ),
    );
    app.openConfig(name);
    setStatusLine(app.status, `${what} iso-config/generator-map/${name}/`);
    return true;
  } catch (e) {
    setStatusLine(
      app.status,
      `${name}/ not created: ${(e as Error).message}`,
      "error",
    );
    return false;
  }
}

export async function newConfig(app: MapApp): Promise<void> {
  const name = askName(
    app,
    "Name of the new map config (from the game's values):",
    "map",
  );
  if (!name) return;
  const conf = defaultMapConf();
  conf.world.description = "";
  await create(app, name, conf, "Created");
}

export async function duplicate(app: MapApp): Promise<void> {
  const c = app.current;
  if (!c) return;
  const name = askName(
    app,
    `Copy ${app.prefs.current} (with its unsaved changes) as:`,
    `${app.prefs.current}-copy`,
  );
  if (name) await create(app, name, structuredClone(c.conf), "Copied to");
}

export async function rename(app: MapApp): Promise<void> {
  const old = app.prefs.current;
  const c = app.current;
  if (!c || old === MAP_TEMPLATE) return;
  const name = askName(app, `New name for ${old}/:`, old);
  if (!name) return;
  if (!(await create(app, name, c.conf, `Renamed ${old} to`))) return;
  try {
    await deleteConfig(old);
    app.configs.delete(old);
    app.afterEdit();
  } catch (e) {
    setStatusLine(
      app.status,
      `${name}/ written, but ${old}/ not deleted: ${(e as Error).message}`,
      "error",
    );
  }
}

export async function remove(app: MapApp): Promise<void> {
  const name = app.prefs.current;
  if (
    name === MAP_TEMPLATE ||
    !confirm(`Delete iso-config/generator-map/${name}/?`)
  ) return;
  try {
    await deleteConfig(name);
    app.configs.delete(name);
    app.openConfig(MAP_TEMPLATE);
    setStatusLine(app.status, `Deleted ${name}/`);
  } catch (e) {
    setStatusLine(
      app.status,
      `${name}/ not deleted: ${(e as Error).message}`,
      "error",
    );
  }
}

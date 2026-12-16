/// <reference lib="dom" />
/**
 * The open config. Two modes:
 *  - "server": a config of IsoConf/asset-composer/ (server API, configFiles.ts).
 *              The config names the folder; the server reads the sheets and
 *              writes the export into <folder>/<output path>/.
 *  - "files":  in-memory sheets (debug API), read-only.
 * The last server config is remembered (IndexedDB) to open it next time.
 */
import { createKvStore } from "../../../lib/web/idb.ts";
import { fetchJson, okOrThrow } from "../../../lib/web/http.ts";
import { filesIn, naturalCompare } from "../../../lib/web/fsAccess.ts";
import { CONF_API, CONF_FILE, IDB_NAME, SOURCES_API } from "../../../lib/engine/asset/composer/constants.ts";
import type { SheetEntry } from "./library.ts";

const isPng = (name: string) => name.toLowerCase().endsWith(".png");
const store = createKvStore(IDB_NAME);
const SERVER_KEY = "server";

/** A config of IsoConf/asset-composer/ (configFiles.ts ConfigSummary). */
export interface ServerConfig {
  name: string;
  /** Working folder, relative to the repository root. */
  folder: string;
  /** Folder of the source sheets, relative to the repository root. */
  source: string;
  /** Folder of the export, relative to the repository root. */
  target: string;
  /** Layout: the first row's (null: empty group); "anim" exports a folder of animations. */
  groups: { name: string; rows: number; layout: string | null }[];
}

/** A folder of img/asset-gen and the config that reads it. */
export interface SourceDir {
  dir: string;
  sheets: number;
  /** PNG names, sorted (never a _fixed one: it is read in place of its original). */
  files: string[];
  /** The files read from their _fixed.png (Sheet Editor). */
  fixed: string[];
  config: string | null;
  /** The tile iso the Sheet Editor sets: by file, then by its row of 224px (stored form). */
  tiles?: Record<string, Record<string, unknown>>;
}

/** The configs of IsoConf/asset-composer/ ([] when the server has no API). */
export async function listServerConfigs(): Promise<ServerConfig[]> {
  return await fetchJson<ServerConfig[]>(CONF_API).catch(() => []);
}

/** The folders of img/asset-gen ([] when the server has no API). */
export async function listSourceDirs(): Promise<SourceDir[]> {
  return await fetchJson<{ dirs: SourceDir[] }>(SOURCES_API).then((r) => r.dirs ?? [], () => []);
}

/** Creates IsoConf/asset-composer/<dir>.json for img/asset-gen/<dir> (one group per sheet). */
export async function createSourceConfig(dir: string): Promise<void> {
  await okOrThrow(await fetch(`${SOURCES_API}/${encodeURIComponent(dir)}`, { method: "POST" }));
}

const api = async (path: string, init?: RequestInit): Promise<Response> =>
  okOrThrow(await fetch(`${CONF_API}/${path}`, init));

export class Workspace {
  /** Server config name (mode "server"). */
  server: string | null = null;
  /** Read-only files by relative path (debug API). */
  files: Map<string, File> | null = null;
  name = "No config";

  get mode(): "server" | "files" | "none" {
    return this.server ? "server" : this.files ? "files" : "none";
  }

  get writable(): boolean {
    return !!this.server;
  }

  /** The config file name, for messages. */
  get configName(): string {
    return this.server ? `${this.server}.json` : CONF_FILE;
  }

  /** Uses a config of IsoConf/asset-composer/, remembered for next time. */
  async useServer(name: string): Promise<void> {
    this.files = null;
    this.server = name;
    this.name = `IsoConf/asset-composer/${name}.json`;
    await store.set(SERVER_KEY, name).catch(() => {/* private mode */});
  }

  /** Uses in-memory files (debug API). */
  useFileMap(files: Map<string, File>, name: string): void {
    this.server = null;
    this.files = files;
    this.name = name;
  }

  /** The config opened last time, if any. */
  async remembered(): Promise<string | null> {
    try {
      return (await store.get<string>(SERVER_KEY)) ?? null;
    } catch {
      return null; // private mode
    }
  }

  /** The URL path of a file of the server config's folder. */
  private serverFile(rel: string, verb: "file" | "list" = "file"): string {
    return `${encodeURIComponent(this.server!)}/${verb}?path=${encodeURIComponent(rel)}`;
  }

  /** The PNG sheets directly inside `inputPath`. */
  async listSheets(inputPath: string): Promise<SheetEntry[]> {
    if (this.server) {
      const names: string[] = await (await api(this.serverFile(inputPath, "list"))).json();
      names.sort(naturalCompare);
      return await Promise.all(names.map(async (name) => {
        const blob = await (await api(this.serverFile(inputPath ? `${inputPath}/${name}` : name))).blob();
        return { name, file: new File([blob], name, { type: "image/png" }) };
      }));
    }
    if (this.files) return filesIn(this.files, inputPath, isPng);
    return [];
  }

  /** The text of the config, or null when there is none. */
  async readConfig(): Promise<string | null> {
    if (this.server) return await (await api(encodeURIComponent(this.server))).text();
    const file = this.files?.get(CONF_FILE);
    return file ? await file.text() : null;
  }

  /** Saves the config on the server. */
  async writeConfig(text: string): Promise<void> {
    if (!this.server) throw new Error("No config is open");
    await api(encodeURIComponent(this.server), { method: "PUT", body: text });
  }

  /** Writes files into <folder>/<outputPath>/ on the server. */
  async writeOutput(outputPath: string, files: { name: string; data: Blob }[]): Promise<void> {
    if (!this.server) throw new Error("No config is open");
    for (const file of files) {
      await api(this.serverFile(outputPath ? `${outputPath}/${file.name}` : file.name), {
        method: "PUT",
        body: file.data,
      });
    }
  }

  /** Deletes the file <folder>/<outputPath>/<name> on the server (gone already: fine). */
  async deleteOutput(outputPath: string, name: string): Promise<void> {
    if (!this.server) throw new Error("No config is open");
    const res = await fetch(`${CONF_API}/${this.serverFile(outputPath ? `${outputPath}/${name}` : name)}`, {
      method: "DELETE",
    });
    if (res.status !== 404) await okOrThrow(res);
  }
}

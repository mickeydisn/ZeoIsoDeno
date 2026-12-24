/**
 * ConfigStore: the one place that reads and writes the configs of iso-config/,
 * and tells everyone when one changes.
 *
 *   store.list("asset-manager")                     -> ["Fences", "NatureTree", ...]
 *   store.read("asset-manager", "NatureTree")       -> { domain, name, rev, value } | null
 *   store.readAll("generator-map")                  -> { entries, errors }
 *   store.write("asset-manager", "NatureTree", value, { create?, expect?, by? })
 *   store.remove("asset-manager", "NatureTree", { expect?, by? })
 *   store.bus.on({ affecting: "generator-map" }, (change) => ...)
 *   store.watch()                                   -> also emit the changes made on disk
 *
 * Writes go through the domain's handler (../<domain>/configHandler.ts): checked, normalized
 * and formatted by the same code the tool uses, then written atomically
 * (temporary file, then rename). Nothing is written when the text does not
 * change, and no change is sent then.
 *
 * Optimistic concurrency: `expect` is the rev the writer read. When the
 * config changed since (another tab, a hand edit), the write fails with 409
 * and nothing is lost.
 *
 * The watcher sees every change in iso-config/, whoever made it (an old route
 * that writes its file itself, an editor, git checkout): the store compares
 * revs, so its own writes are sent once, as "store".
 */
import { ConfigBus } from "@iso-engine/config/bus.ts";
import {
  CONFIG_NAME,
  type ConfigDomainId,
} from "@iso-engine/config/pipeline.ts";
import { CONFIG_DOMAIN_IDS, domainInfo, affecting } from "@iso-engine/registry/domains.ts";
import {
  type ConfigChange,
  type ConfigEntry,
  type ConfigRev,
  configRev,
  folderRev,
} from "@iso-engine/config/types.ts";

/** The text of a config as written on disk: one file, or one text per part for a folder config. */
export type ConfigText = string | Record<string, string>;

/** How the store checks and formats the configs of one domain. */
export interface DomainHandler {
  /**
   * Checks (and normalizes) `value`, about to be saved as `name`, and gives
   * the text to write (a folder config: one text per part); or why not.
   */
  prepare(
    name: string,
    value: unknown,
  ): { text: ConfigText } | { error: string };
  /** Configs written when missing (the tool's template, from the game's values). */
  seeds?: Record<string, () => ConfigText>;
  /** Names that cannot be deleted. */
  locked?: readonly string[];
}

export type DomainHandlers = Record<ConfigDomainId, DomainHandler>;

/** A refused read or write: `status` is the HTTP status to answer. */
export class ConfigError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export interface WriteOptions {
  /** Fail (409) if the config exists. */
  create?: boolean;
  /** The rev the writer read (null: it read no config). Fail (409) if the config has another one now. */
  expect?: ConfigRev | null;
  /** Who writes (a web client id): copied into the change. */
  by?: string;
}

export interface WriteResult<T = unknown> {
  entry: ConfigEntry<T>;
  /** False: the text on disk was already this one (nothing written, no change sent). */
  changed: boolean;
  /** The text as written. */
  text: ConfigText;
  /** Folder configs: the parts whose file was written. */
  parts: string[];
}

const key = (domain: ConfigDomainId, name: string) => `${domain}/${name}`;

function parseText(text: ConfigText): unknown {
  if (typeof text === "string") return JSON.parse(text);
  return Object.fromEntries(
    Object.entries(text).map(([part, t]) => [part, JSON.parse(t)]),
  );
}

export class ConfigStore {
  readonly bus = new ConfigBus(affecting);
  private seq = 0;
  /** Last rev known of each config (written by the store, or seen by the watcher). */
  private readonly revs = new Map<string, ConfigRev>();
  /** Configs being written: the watcher waits for the write to finish. */
  private readonly busy = new Map<string, Promise<unknown>>();
  private readonly pending = new Map<string, ReturnType<typeof setTimeout>>();
  private watcher: Deno.FsWatcher | null = null;
  /** The root with its links resolved: the watcher reports those paths (macOS: /var -> /private/var). */
  private realRoot = "";

  /**
   * @param root     the repository root (absolute): the domains' `dir` are relative to it
   * @param handlers how each domain is checked and formatted
   */
  constructor(
    readonly root: string,
    private readonly handlers: DomainHandlers,
  ) {}

  // ---------- paths ----------

  dirOf(domain: ConfigDomainId): string {
    return `${this.root}/${domainInfo(domain).dir}`;
  }

  private pathOf(domain: ConfigDomainId, name: string, part?: string): string {
    return part === undefined
      ? `${this.dirOf(domain)}/${name}.json`
      : `${this.dirOf(domain)}/${name}/${part}.json`;
  }

  private checkName(domain: ConfigDomainId, name: string): void {
    if (!CONFIG_NAME.test(name)) {
      throw new ConfigError(
        400,
        `${domain}: "${name}": letters, digits, _ and - only (64 at most)`,
      );
    }
  }

  // ---------- read ----------

  /** The text on disk, or null when there is no such config. A folder config with no part file is missing. */
  private async readText(
    domain: ConfigDomainId,
    name: string,
  ): Promise<ConfigText | null> {
    const parts = domainInfo(domain).parts;
    if (!parts) {
      return await Deno.readTextFile(this.pathOf(domain, name)).catch(notFound);
    }
    const texts: Record<string, string> = {};
    for (const part of parts) {
      const text = await Deno.readTextFile(this.pathOf(domain, name, part))
        .catch(notFound);
      if (text !== null) texts[part] = text;
    }
    return Object.keys(texts).length ? texts : null;
  }

  private revOf(
    domain: ConfigDomainId,
    text: ConfigText | null,
  ): ConfigRev | null {
    if (text === null) return null;
    return typeof text === "string"
      ? configRev(text)
      : folderRev(domainInfo(domain).parts ?? [], text);
  }

  /** Writes the missing seeds of `domain` (its template configs). */
  private async seed(domain: ConfigDomainId): Promise<void> {
    for (
      const [name, make] of Object.entries(this.handlers[domain].seeds ?? {})
    ) {
      if ((await this.readText(domain, name)) !== null) continue;
      await this.writeText(domain, name, make());
    }
  }

  /** Names of the configs of `domain`: the seeds first, then by name. Writes the missing seeds. */
  async list(domain: ConfigDomainId): Promise<string[]> {
    await this.seed(domain);
    const folders = !!domainInfo(domain).parts;
    const names: string[] = [];
    try {
      for await (const e of Deno.readDir(this.dirOf(domain))) {
        const name = folders ? e.name : e.name.replace(/\.json$/, "");
        if (
          (folders ? e.isDirectory : e.isFile && e.name.endsWith(".json")) &&
          CONFIG_NAME.test(name)
        ) names.push(name);
      }
    } catch (error) {
      if (!(error instanceof Deno.errors.NotFound)) throw error;
    }
    const first = Object.keys(this.handlers[domain].seeds ?? {});
    const rank = (
      n: string,
    ) => (first.includes(n) ? first.indexOf(n) : first.length);
    return names.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  }

  /** The current rev of a config, null if there is none. */
  async rev(domain: ConfigDomainId, name: string): Promise<ConfigRev | null> {
    return this.revOf(domain, await this.readText(domain, name));
  }

  /** A config, parsed; null if there is none. Throws a ConfigError (422) if it is not valid JSON. */
  async read<T = unknown>(
    domain: ConfigDomainId,
    name: string,
  ): Promise<ConfigEntry<T> | null> {
    this.checkName(domain, name);
    const text = await this.readText(domain, name);
    if (text === null) return null;
    try {
      return {
        domain,
        name,
        rev: this.revOf(domain, text)!,
        value: parseText(text) as T,
      };
    } catch (error) {
      throw new ConfigError(
        422,
        `${domainInfo(domain).dir}/${name}: ${(error as Error).message}`,
      );
    }
  }

  /** Every config of `domain`, parsed. One that cannot be parsed is left out, with its error. */
  async readAll<T = unknown>(
    domain: ConfigDomainId,
  ): Promise<{ entries: ConfigEntry<T>[]; errors: string[] }> {
    const entries: ConfigEntry<T>[] = [];
    const errors: string[] = [];
    for (const name of await this.list(domain)) {
      try {
        const entry = await this.read<T>(domain, name);
        if (entry) entries.push(entry);
      } catch (error) {
        errors.push((error as Error).message);
      }
    }
    return { entries, errors };
  }

  // ---------- write ----------

  /** Runs `fn` once the other writes of the config are done. */
  private async serial<T>(k: string, fn: () => Promise<T>): Promise<T> {
    const before = this.busy.get(k) ?? Promise.resolve();
    const run = before.catch(() => {}).then(fn);
    this.busy.set(k, run);
    try {
      return await run;
    } finally {
      if (this.busy.get(k) === run) this.busy.delete(k);
    }
  }

  /** Writes the text (the changed files only), each file atomically. Returns the parts written (folder configs). */
  private async writeText(
    domain: ConfigDomainId,
    name: string,
    text: ConfigText,
  ): Promise<string[]> {
    if (typeof text === "string") {
      await atomicWrite(this.pathOf(domain, name), text);
      return [];
    }
    await Deno.mkdir(`${this.dirOf(domain)}/${name}`, { recursive: true });
    const written: string[] = [];
    for (const [part, t] of Object.entries(text)) {
      const path = this.pathOf(domain, name, part);
      if ((await Deno.readTextFile(path).catch(notFound)) === t) continue;
      await atomicWrite(path, t);
      written.push(part);
    }
    return written;
  }

  private checkExpect(
    domain: ConfigDomainId,
    name: string,
    current: ConfigRev | null,
    opts: WriteOptions,
  ) {
    if (opts.create && current !== null) {
      throw new ConfigError(
        409,
        `${domainInfo(domain).dir}/${name} already exists`,
      );
    }
    if (opts.expect !== undefined && opts.expect !== current) {
      throw new ConfigError(
        409,
        `${
          domainInfo(domain).dir
        }/${name} changed since it was read: read it again`,
      );
    }
  }

  /**
   * Checks, formats and saves `value` as `name`. Returns the saved entry,
   * whether the text changed (a change is sent only then), the text as
   * written, and the parts written (folder configs).
   */
  write<T = unknown>(
    domain: ConfigDomainId,
    name: string,
    value: unknown,
    opts: WriteOptions = {},
  ): Promise<WriteResult<T>> {
    try {
      this.checkName(domain, name);
    } catch (error) {
      return Promise.reject(error);
    }
    return this.serial(key(domain, name), async () => {
      const ready = this.handlers[domain].prepare(name, value);
      if ("error" in ready) throw new ConfigError(400, ready.error);
      const old = await this.readText(domain, name);
      const oldRev = this.revOf(domain, old);
      this.checkExpect(domain, name, oldRev, opts);
      const rev = this.revOf(domain, ready.text)!;
      const entry: ConfigEntry<T> = {
        domain,
        name,
        rev,
        value: parseText(ready.text) as T,
      };
      if (rev === oldRev) {
        return { entry, changed: false, text: ready.text, parts: [] };
      }
      const parts = await this.writeText(domain, name, ready.text);
      this.changed(domain, name, rev, "store", opts.by);
      return { entry, changed: true, text: ready.text, parts };
    });
  }

  /** Deletes a config (a folder config: its part files, then the folder if empty). */
  remove(
    domain: ConfigDomainId,
    name: string,
    opts: Omit<WriteOptions, "create"> = {},
  ): Promise<void> {
    try {
      this.checkName(domain, name);
    } catch (error) {
      return Promise.reject(error);
    }
    return this.serial(key(domain, name), async () => {
      const dir = domainInfo(domain).dir;
      if (this.handlers[domain].locked?.includes(name)) {
        throw new ConfigError(
          400,
          `${dir}/${name} is the template: it cannot be deleted`,
        );
      }
      const current = await this.rev(domain, name);
      if (current === null) {
        throw new ConfigError(404, `${dir}/${name} not found`);
      }
      this.checkExpect(domain, name, current, opts);
      const parts = domainInfo(domain).parts;
      if (!parts) await Deno.remove(this.pathOf(domain, name));
      else {
        for (const part of parts) {
          await Deno.remove(this.pathOf(domain, name, part)).catch(() => {});
        }
        // The folder goes only when empty: a file the store does not know is kept.
        await Deno.remove(`${this.dirOf(domain)}/${name}`).catch(() => {});
      }
      this.changed(domain, name, null, "store", opts.by);
    });
  }

  /** Sends an event that is not a config write (the pipeline's build, impact, error, run). */
  notify(
    event: Omit<ConfigChange, "seq" | "source" | "rev"> & {
      rev?: ConfigRev | null;
    },
  ): void {
    this.bus.emit({ rev: null, ...event, seq: ++this.seq, source: "pipeline" });
  }

  /** Records the new rev and sends the change. */
  private changed(
    domain: ConfigDomainId,
    name: string,
    rev: ConfigRev | null,
    source: ConfigChange["source"],
    by?: string,
  ) {
    const k = key(domain, name);
    if (rev === null) this.revs.delete(k);
    else this.revs.set(k, rev);
    const change: ConfigChange = {
      seq: ++this.seq,
      kind: rev === null ? "delete" : "put",
      domain,
      name,
      rev,
      source,
    };
    if (by) change.by = by;
    this.bus.emit(change);
  }

  // ---------- disk watcher ----------

  /** The config a path of iso-config/ belongs to, if any (the path may go through the root's real path). */
  configAt(path: string): { domain: ConfigDomainId; name: string } | null {
    // Windows reports "D:\repo\iso-config\…" (and the root may be written either way): compare with "/"
    path = slash(path);
    const root = [this.root, this.realRoot].map(slash).find((r) =>
      r && path.startsWith(r + "/")
    );
    if (!root) return null;
    const rel = path.slice(root.length + 1);
    for (const domain of CONFIG_DOMAIN_IDS) {
      const { dir, parts } = domainInfo(domain);
      if (!rel.startsWith(dir + "/")) continue;
      const rest = rel.slice(dir.length + 1);
      const m = parts
        ? /^([^/]+)(?:\/([^/]+)\.json)?$/.exec(rest)
        : /^([^/]+)\.json$/.exec(rest);
      if (!m || !CONFIG_NAME.test(m[1])) return null;
      if (parts && m[2] !== undefined && !parts.includes(m[2])) return null;
      return { domain, name: m[1] };
    }
    return null;
  }

  /** Compares the config on disk with the last rev known; sends a change if it differs. */
  async refresh(domain: ConfigDomainId, name: string): Promise<void> {
    const k = key(domain, name);
    const busy = this.busy.get(k);
    if (busy) await busy.catch(() => {});
    const rev = await this.rev(domain, name);
    if (rev !== (this.revs.get(k) ?? null)) {
      this.changed(domain, name, rev, "disk");
    }
  }

  /** Learns the rev of every config (no change sent). */
  private async scan(): Promise<void> {
    for (const domain of CONFIG_DOMAIN_IDS) {
      for (const name of await this.list(domain)) {
        const rev = await this.rev(domain, name);
        if (rev !== null) this.revs.set(key(domain, name), rev);
      }
    }
  }

  /**
   * Starts watching iso-config/ (once; later calls do nothing): changes made
   * outside the store are sent as "disk" changes. `delay`: how long a config
   * must stay still before it is read (an editor writes in several steps).
   */
  watch(delay = 80): Promise<void> {
    if (this.watcher) return Promise.resolve();
    const dirs = [...new Set(CONFIG_DOMAIN_IDS.map((d) => this.dirOf(d)))];
    for (const dir of dirs) Deno.mkdirSync(dir, { recursive: true });
    this.realRoot = Deno.realPathSync(this.root);
    this.watcher = Deno.watchFs(dirs, { recursive: true });
    const watcher = this.watcher;
    const ready = this.scan();
    void (async () => {
      await ready.catch((e) => console.error("config store: scan failed:", e));
      for await (const event of watcher) {
        for (const path of event.paths) {
          const at = this.configAt(path);
          if (!at) continue;
          const k = key(at.domain, at.name);
          clearTimeout(this.pending.get(k));
          this.pending.set(
            k,
            setTimeout(() => {
              this.pending.delete(k);
              this.refresh(at.domain, at.name).catch((e) =>
                console.error(`config store: ${k}:`, e)
              );
            }, delay),
          );
        }
      }
    })();
    return ready;
  }

  /** Stops the watcher (tests, shutdown). */
  close(): void {
    this.watcher?.close();
    this.watcher = null;
    for (const t of this.pending.values()) clearTimeout(t);
    this.pending.clear();
  }
}

function notFound(error: unknown): null {
  if (error instanceof Deno.errors.NotFound) return null;
  throw error;
}

/** Writes through a temporary file then a rename: readers never see half a file. */
async function atomicWrite(path: string, text: string): Promise<void> {
  const cut = path.lastIndexOf("/");
  await Deno.mkdir(path.slice(0, cut), { recursive: true });
  const tmp = `${path.slice(0, cut)}/.${path.slice(cut + 1)}.${
    crypto.randomUUID().slice(0, 8)
  }.tmp`;
  await Deno.writeTextFile(tmp, text);
  try {
    await Deno.rename(tmp, path);
  } catch (error) {
    await Deno.remove(tmp).catch(() => {});
    throw error;
  }
}

/** A path with "/" between its parts, whatever the system wrote. */
function slash(path: string): string {
  return path.replaceAll("\\", "/");
}

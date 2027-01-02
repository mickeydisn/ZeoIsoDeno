/**
 * The one place that reads and writes iso-config/, and tells everyone when a config changes.
 * Writes are checked by the domain's handler and atomic; `expect` (the rev read) makes a stale write fail (409).
 * A domain whose configs only make sense together gives `checkSet`, run on every write and delete.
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
import { atomicWrite, jsonNames, readTextIfAny } from "../files.ts";
import { watchConfigs } from "./watch.ts";

export type ConfigText = string | Record<string, string>;

export interface DomainHandler {
  /** Checks `value` and gives the text to write (folder config: one text per part), or why not. */
  prepare(
    name: string,
    value: unknown,
  ): { text: ConfigText } | { error: string };
  /** Checks the domain's configs together, as after a save or delete; throws ConfigError. */
  checkSet?(configs: Record<string, unknown>): void;
  seeds?: Record<string, () => ConfigText>;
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
  create?: boolean;
  /** The rev the writer read (null: it read no config). Fail (409) if the config has another one now. */
  expect?: ConfigRev | null;
  /** Who writes (a web client id): copied into the change. */
  by?: string;
}

export interface WriteResult<T = unknown> {
  entry: ConfigEntry<T>;
  changed: boolean;
  text: ConfigText;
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
  private readonly revs = new Map<string, ConfigRev>();
  /** Configs being written: the watcher waits for the write to finish. */
  private readonly busy = new Map<string, Promise<unknown>>();
  private stopWatcher: (() => void) | null = null;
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


  private async readText(
    domain: ConfigDomainId,
    name: string,
  ): Promise<ConfigText | null> {
    const parts = domainInfo(domain).parts;
    if (!parts) return await readTextIfAny(this.pathOf(domain, name));
    const texts: Record<string, string> = {};
    for (const part of parts) {
      const text = await readTextIfAny(this.pathOf(domain, name, part));
      if (text !== null) texts[part] = text;
    }
    return Object.keys(texts).length ? texts : null;
  }

  async text(domain: ConfigDomainId, name: string): Promise<ConfigText | null> {
    this.checkName(domain, name);
    return await this.readText(domain, name);
  }

  /** By name; a folder config gives the parts that exist. */
  async texts<T extends ConfigText = string>(domain: ConfigDomainId): Promise<Record<string, T>> {
    const out: Record<string, ConfigText> = {};
    for (const name of await this.list(domain)) {
      const text = await this.readText(domain, name);
      if (text !== null) out[name] = text;
      else if (domainInfo(domain).parts) out[name] = {};
    }
    return out as Record<string, T>;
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

  /** Writes the missing seeds of `domain` (its template configs; of a folder config, its missing parts). */
  private async seed(domain: ConfigDomainId): Promise<void> {
    const parts = domainInfo(domain).parts;
    for (
      const [name, make] of Object.entries(this.handlers[domain].seeds ?? {})
    ) {
      const have = await this.readText(domain, name);
      if (have === null) await this.writeText(domain, name, make());
      else if (parts && typeof have !== "string" && parts.some((p) => !(p in have))) {
        const made = make() as Record<string, string>;
        await this.writeText(domain, name, Object.fromEntries(Object.entries(made).filter(([p]) => !(p in have))));
      }
    }
  }

  async list(domain: ConfigDomainId, { seed = true } = {}): Promise<string[]> {
    if (seed) await this.seed(domain);
    let names: string[] = [];
    if (!domainInfo(domain).parts) names = await jsonNames(this.dirOf(domain), CONFIG_NAME);
    else {
      try {
        for await (const e of Deno.readDir(this.dirOf(domain))) {
          if (e.isDirectory && CONFIG_NAME.test(e.name)) names.push(e.name);
        }
      } catch (error) {
        if (!(error instanceof Deno.errors.NotFound)) throw error;
      }
    }
    const first = Object.keys(this.handlers[domain].seeds ?? {});
    const rank = (
      n: string,
    ) => (first.includes(n) ? first.indexOf(n) : first.length);
    return names.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  }

  async rev(domain: ConfigDomainId, name: string): Promise<ConfigRev | null> {
    return this.revOf(domain, await this.readText(domain, name));
  }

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

  async readAll<T = unknown>(
    domain: ConfigDomainId,
    opts: { seed?: boolean } = {},
  ): Promise<{ entries: ConfigEntry<T>[]; errors: string[] }> {
    const entries: ConfigEntry<T>[] = [];
    const errors: string[] = [];
    for (const name of await this.list(domain, opts)) {
      try {
        const entry = await this.read<T>(domain, name);
        if (entry) entries.push(entry);
      } catch (error) {
        errors.push((error as Error).message);
      }
    }
    return { entries, errors };
  }


  private async values(domain: ConfigDomainId): Promise<Record<string, unknown>> {
    const { entries } = await this.readAll(domain, { seed: false });
    return Object.fromEntries(entries.map((e) => [e.name, e.value]));
  }

  /** Checks the configs on disk without writing; set errors are reported under the name "". */
  async validate(domain: ConfigDomainId): Promise<{ name: string; error: string }[]> {
    const problems: { name: string; error: string }[] = [];
    const values: Record<string, unknown> = {};
    for (const name of await this.list(domain, { seed: false })) {
      try {
        const entry = await this.read(domain, name);
        if (!entry) {
          problems.push({ name, error: "no file" });
          continue;
        }
        values[name] = entry.value;
        const ready = this.handlers[domain].prepare(name, entry.value);
        if ("error" in ready) problems.push({ name, error: ready.error });
      } catch (error) {
        problems.push({ name, error: (error as Error).message });
      }
    }
    try {
      if (Object.keys(values).length) this.handlers[domain].checkSet?.(values);
    } catch (error) {
      problems.push({ name: "", error: (error as Error).message });
    }
    return problems;
  }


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

  /** `serial`, and one write of the domain at a time when its configs are checked together. */
  private guarded<T>(domain: ConfigDomainId, name: string, fn: () => Promise<T>): Promise<T> {
    const run = () => this.serial(key(domain, name), fn);
    return this.handlers[domain].checkSet ? this.serial(domain, run) : run();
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
      if ((await readTextIfAny(path)) === t) continue;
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

  /** `changed` false: same text, nothing sent. */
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
    return this.guarded(domain, name, async () => {
      if (this.handlers[domain].checkSet) {
        this.handlers[domain].checkSet!({ ...await this.values(domain), [name]: value });
      }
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
    return this.guarded(domain, name, async () => {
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
      if (this.handlers[domain].checkSet) {
        const { [name]: _gone, ...rest } = await this.values(domain);
        if (Object.keys(rest).length) this.handlers[domain].checkSet!(rest);
      }
      const parts = domainInfo(domain).parts;
      if (!parts) await Deno.remove(this.pathOf(domain, name));
      else {
        for (const part of parts) {
          await Deno.remove(this.pathOf(domain, name, part)).catch(() => {});
        }
        await Deno.remove(`${this.dirOf(domain)}/${name}`).catch(() => {});
      }
      this.changed(domain, name, null, "store", opts.by);
    });
  }

  notify(
    event: Omit<ConfigChange, "seq" | "source" | "rev"> & {
      rev?: ConfigRev | null;
    },
  ): void {
    this.bus.emit({ rev: null, ...event, seq: ++this.seq, source: "pipeline" });
  }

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
      // not one of this domain: another one may own a sub folder
      if (!m || !CONFIG_NAME.test(m[1])) continue;
      if (parts && m[2] !== undefined && !parts.includes(m[2])) continue;
      return { domain, name: m[1] };
    }
    return null;
  }

  async refresh(domain: ConfigDomainId, name: string): Promise<void> {
    const k = key(domain, name);
    const busy = this.busy.get(k);
    if (busy) await busy.catch(() => {});
    const rev = await this.rev(domain, name);
    if (rev !== (this.revs.get(k) ?? null)) {
      this.changed(domain, name, rev, "disk");
    }
  }

  private async scan(): Promise<void> {
    for (const domain of CONFIG_DOMAIN_IDS) {
      for (const name of await this.list(domain)) {
        const rev = await this.rev(domain, name);
        if (rev !== null) this.revs.set(key(domain, name), rev);
      }
    }
  }

  /** Outside changes are sent as "disk" changes, once a file has stayed still for `delay` ms. */
  watch(delay = 80): Promise<void> {
    if (this.stopWatcher) return Promise.resolve();
    const dirs = [...new Set(CONFIG_DOMAIN_IDS.map((d) => this.dirOf(d)))];
    for (const dir of dirs) Deno.mkdirSync(dir, { recursive: true });
    this.realRoot = Deno.realPathSync(this.root);
    const ready = this.scan();
    this.stopWatcher = watchConfigs({
      dirs,
      delay,
      ready,
      at: (path) => {
        const config = this.configAt(path);
        return config && { key: key(config.domain, config.name), config };
      },
      changed: (c) => this.refresh(c.domain, c.name),
    });
    return ready;
  }

  close(): void {
    this.stopWatcher?.();
    this.stopWatcher = null;
  }
}

function slash(path: string): string {
  return path.replaceAll("\\", "/");
}

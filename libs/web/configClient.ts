/// <reference lib="dom" />
/**
 * Browser side of the config store (lib/server/config): read, write, and
 * hear every change of iso-config/, wherever it came from (another app, another
 * tab, a hand edit).
 *
 *   import { configClient } from "./configClient.ts";
 *
 *   // React to what feeds this app (its own domain and everything upstream):
 *   configClient.onSettled({ affecting: "generator-map" }, (changes) => reloadAssets(), { others: true });
 *
 *   const { entries } = await configClient.list("asset-manager");
 *   const { entry } = await configClient.put("asset-manager", name, value, { expect: entry.rev });
 *
 * One EventSource per page, opened by the first listener. When the server is
 * lost then found again, every listener gets a "resync" change: read again.
 */
import {
  ConfigBus,
  type ConfigFilter,
  type ConfigListener,
} from "@iso-engine/config/bus.ts";
import { affecting } from "@iso-engine/registry/domains.ts";
import type { ConfigDomainId } from "@iso-engine/config/pipeline.ts";
import {
  CONFIG_API,
  CONFIG_CLIENT_HEADER,
  type ConfigChange,
  type ConfigEntry,
  type ConfigRev,
  type RunReport,
} from "@iso-engine/config/types.ts";
import { fetchJson, jsonBody } from "./http.ts";

export type { ConfigChange, ConfigEntry, ConfigFilter, RunReport };

export interface ListenOptions {
  /** Skip the changes this page wrote itself. */
  others?: boolean;
}

const url = (domain: ConfigDomainId, name?: string) =>
  `${CONFIG_API}/${domain}${
    name === undefined ? "" : `/${encodeURIComponent(name)}`
  }`;

export class ConfigClient {
  /** Sent with every write: the changes this page made carry it as `by`. */
  readonly id = crypto.randomUUID().slice(0, 8);
  private readonly bus = new ConfigBus(affecting);
  private source: EventSource | null = null;
  private lost = false;

  /** Headers to add to a write made with another API, so its change is known as this page's. */
  get headers(): Record<string, string> {
    return { [CONFIG_CLIENT_HEADER]: this.id };
  }

  /** `init` with headers() added: for a write made with an app's own API. */
  sign(init: RequestInit): RequestInit {
    return {
      ...init,
      headers: {
        ...init.headers as Record<string, string> | undefined,
        ...this.headers,
      },
    };
  }

  // ---------- listen ----------

  /** Calls `fn` for each change matching `filter`. Returns the function that stops it. */
  on(
    filter: ConfigFilter,
    fn: ConfigListener,
    opts: ListenOptions = {},
  ): () => void {
    this.connect();
    return this.bus.on(filter, (c) => {
      if (!(opts.others && c.by === this.id)) fn(c);
    });
  }

  /**
   * Like on(), but waits until no change came for `delay` ms, then calls
   * `fn` once with all of them: a save that touches ten files reloads once.
   */
  onSettled(
    filter: ConfigFilter,
    fn: (changes: ConfigChange[]) => void,
    opts: ListenOptions & { delay?: number } = {},
  ): () => void {
    let batch: ConfigChange[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = this.on(filter, (c) => {
      batch.push(c);
      clearTimeout(timer);
      timer = setTimeout(() => {
        const changes = batch;
        batch = [];
        fn(changes);
      }, opts.delay ?? 150);
    }, opts);
    return () => {
      clearTimeout(timer);
      off();
    };
  }

  private connect(): void {
    if (this.source || typeof EventSource === "undefined") return;
    const source = new EventSource(`${CONFIG_API}/events`);
    source.onmessage = (e) => {
      try {
        this.bus.emit(JSON.parse(e.data) as ConfigChange);
      } catch (error) {
        console.error("config events:", error);
      }
    };
    // EventSource reconnects by itself; changes made meanwhile are lost: tell everyone to read again.
    source.onerror = () => {
      this.lost = true;
    };
    source.onopen = () => {
      if (!this.lost) return;
      this.lost = false;
      this.bus.emit({
        seq: 0,
        kind: "resync",
        domain: "",
        name: "",
        rev: null,
        source: "client",
      });
    };
    this.source = source;
  }

  /** Closes the event stream (the next on() opens it again). */
  close(): void {
    this.source?.close();
    this.source = null;
  }

  // ---------- read / write ----------

  list<T = unknown>(
    domain: ConfigDomainId,
  ): Promise<{ entries: ConfigEntry<T>[]; errors: string[] }> {
    return fetchJson(url(domain), { cache: "no-store" });
  }

  get<T = unknown>(
    domain: ConfigDomainId,
    name: string,
  ): Promise<ConfigEntry<T>> {
    return fetchJson(url(domain, name), { cache: "no-store" });
  }

  /**
   * Saves `value` as `name` (checked and formatted by the server).
   * `create`: fail if it exists. `expect`: the rev read; fail if it changed since.
   */
  put<T = unknown>(
    domain: ConfigDomainId,
    name: string,
    value: unknown,
    opts: { create?: boolean; expect?: ConfigRev } = {},
  ): Promise<{ entry: ConfigEntry<T>; changed: boolean }> {
    const init = jsonBody("PUT", value);
    init.headers = {
      ...init.headers as Record<string, string>,
      ...this.headers,
      ...(opts.expect ? { "If-Match": `"${opts.expect}"` } : {}),
    };
    return fetchJson(url(domain, name) + (opts.create ? "?new=1" : ""), init);
  }

  async remove(
    domain: ConfigDomainId,
    name: string,
    opts: { expect?: ConfigRev } = {},
  ): Promise<void> {
    await fetchJson(url(domain, name), {
      method: "DELETE",
      headers: {
        ...this.headers,
        ...(opts.expect ? { "If-Match": `"${opts.expect}"` } : {}),
      },
    });
  }

  // ---------- pipeline ----------

  /**
   * Has the server bring `key` ("domain/name", or several) and what reads it up to date
   * (no key: every config); `force` renders every output of `key` again.
   * Answers once done, with what the runs did.
   */
  async build(
    key?: string | readonly string[],
    opts: { force?: boolean } = {},
  ): Promise<RunReport[]> {
    const done = await fetchJson<{ reports: RunReport[] }>(
      `${CONFIG_API}/build`,
      jsonBody("POST", { ...(typeof key === "string" ? { key } : { keys: key }), force: opts.force }),
    );
    return done.reports;
  }
}

/** Sums up reports for a status line: "3 file(s) built, 1 issue". */
export function describeReports(reports: RunReport[]): string {
  const files = reports.reduce(
    (n, r) => n + Object.values(r.built).flat().length,
    0,
  );
  const issues = reports.reduce(
    (n, r) => n + Object.values(r.issues).flat().length,
    0,
  );
  const errors = reports.reduce((n, r) => n + Object.keys(r.errors).length, 0);
  const parts = [files ? `${files} file(s) built` : "nothing to build"];
  if (issues) parts.push(`${issues} issue(s)`);
  if (errors) parts.push(`${errors} error(s)`);
  return parts.join(", ");
}

/** The page's client. */
export const configClient = new ConfigClient();

/**
 * The calls the editors' own APIs share (`<base>/state`, `<base>/<kind>/<name>`):
 * read the state, save and delete one config, signed as this page's writes.
 */
export function configApi<State>(base: string, stateInit: RequestInit = { cache: "no-store" }) {
  const url = (kind: string, name: string) => `${base}/${kind}/${encodeURIComponent(name)}`;
  return {
    state: (): Promise<State> => fetchJson<State>(`${base}/state`, stateInit),
    /** `create`: fail if it exists. A string `body` is sent as is. */
    save: <T = unknown>(kind: string, name: string, body: unknown, create = false): Promise<T> =>
      fetchJson<T>(url(kind, name) + (create ? "?new=1" : ""), configClient.sign(jsonBody("PUT", body))),
    remove: <T = unknown>(kind: string, name: string): Promise<T> =>
      fetchJson<T>(url(kind, name), configClient.sign({ method: "DELETE" })),
  };
}

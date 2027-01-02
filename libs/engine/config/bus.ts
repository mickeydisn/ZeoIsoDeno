/**
 * ConfigBus: the publish/subscribe of config changes. The server's store
 * emits on one, and the web client re-emits the server's changes on another.
 *
 *   const off = bus.on({ affecting: "generator-map" }, (change) => reload());
 *   const off = bus.on({ domain: "asset-manager", name: "NatureTree" }, ...);
 *   off();
 *
 * A listener that throws is logged; the others still run. A resync reaches
 * every listener whatever its filter.
 *
 * Browser-safe.
 */
import type { ConfigDomainId } from "./pipeline.ts";
import type { ConfigChange } from "./types.ts";

/** Which changes a listener wants. Empty: every change. The fields add up (AND). */
export interface ConfigFilter {
  /** Only these domains. */
  domain?: ConfigDomainId | readonly ConfigDomainId[];
  /** Only this config (with `domain`). */
  name?: string;
  /** Only changes that can change what this domain means: its own and upstream ones (pipeline.ts). */
  affecting?: ConfigDomainId;
}

export type ConfigListener = (change: ConfigChange) => void;

/** The domains that can change what `id` means (registry/domains.ts `affecting`). */
export type Affecting = (id: ConfigDomainId) => readonly ConfigDomainId[];

export function matches(filter: ConfigFilter, change: ConfigChange, affecting: Affecting): boolean {
  if (change.kind === "resync") return true;
  const domain = change.domain as ConfigDomainId;
  if (filter.domain !== undefined) {
    const list = typeof filter.domain === "string" ? [filter.domain] : filter.domain;
    if (!list.includes(domain)) return false;
  }
  if (filter.name !== undefined && filter.name !== change.name) return false;
  if (filter.affecting !== undefined && !affecting(filter.affecting).includes(domain)) return false;
  return true;
}

export class ConfigBus {
  private readonly listeners = new Set<{ filter: ConfigFilter; fn: ConfigListener }>();

  constructor(private readonly affecting: Affecting) {}

  /** Calls `fn` for each change that matches `filter`. Returns the function that stops it. */
  on(filter: ConfigFilter, fn: ConfigListener): () => void {
    const entry = { filter, fn };
    this.listeners.add(entry);
    return () => this.listeners.delete(entry);
  }

  /** The next matching change (for scripts and tests). */
  once(filter: ConfigFilter = {}): Promise<ConfigChange> {
    return new Promise((resolve) => {
      const off = this.on(filter, (c) => {
        off();
        resolve(c);
      });
    });
  }

  emit(change: ConfigChange): void {
    for (const { filter, fn } of [...this.listeners]) {
      if (!matches(filter, change, this.affecting)) continue;
      try {
        fn(change);
      } catch (error) {
        console.error(`config listener (${change.domain}/${change.name}):`, error);
      }
    }
  }

  get size(): number {
    return this.listeners.size;
  }
}

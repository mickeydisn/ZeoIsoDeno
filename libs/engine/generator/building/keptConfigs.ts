/**
 * The building configs a thread keeps: of the whole list the server sends (all the buildings, tens of MB once parsed),
 * the growing ones and those asked for. One parsed copy, shared by its readers: normalized once, never to be changed.
 */
import { normalizeConfig } from "./config/normalize.ts";
import type { BuildingConfig } from "./types.ts";

/** Kept from the start (the quarters); any other is kept once asked. */
const GROWING = /^grow_/;

/** `read`: the whole list. The answer holds every id asked for that the list has; it is read again for a new one. */
export function keptConfigs(read: () => Promise<BuildingConfig[]>): (...ids: string[]) => Promise<ReadonlyMap<string, BuildingConfig>> {
  const kept = new Map<string, BuildingConfig>(), wanted = new Set<string>(), absent = new Set<string>();
  let reading: Promise<void> | null = null;
  const fill = async () => {
    for (const c of await read()) if (!kept.has(c.id) && (GROWING.test(c.id) || wanted.has(c.id))) kept.set(c.id, normalizeConfig(c));
    for (const id of wanted) {
      if (kept.has(id) || absent.has(id)) continue;
      absent.add(id);
      console.warn(`No building config "${id}"`);
    }
  };
  return async (...ids) => {
    for (const id of ids) wanted.add(id);
    while (ids.some((id) => !kept.has(id) && !absent.has(id))) await (reading ??= fill().finally(() => reading = null));
    return kept;
  };
}

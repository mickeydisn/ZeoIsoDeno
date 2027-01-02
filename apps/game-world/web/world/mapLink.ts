/** The map a save was made with, as the map generator opens it: #<config>, and ?land=<code> of a game. */
import { readCode } from "@iso-engine/generator/map/lands/lands.ts";

export interface SaveMap {
  /** A config of iso-config/generator-map; null: the world carries a map of its own. */
  config: string | null;
  /** The land of the game, when its code changes the config. */
  code?: string;
  /** The seed the map is made with, when there is no land code. */
  seed?: string;
}

/** The address, or null when no config of the generator is this map. */
export function mapHref(map: SaveMap, configs: Record<string, unknown>): string | null {
  if (!map.config || !(map.config in configs)) return null;
  const code = map.code ? readCode(map.code) : null;
  return `/generator-map/${code ? `?land=${encodeURIComponent(code)}` : ""}#${encodeURIComponent(map.config)}`;
}

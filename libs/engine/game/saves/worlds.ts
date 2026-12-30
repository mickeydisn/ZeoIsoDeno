/** Several worlds in one text (`{ worlds: { earth: state, ... } }`), for planets later. */

import { isObject } from "../../core/json.ts";
import { parse } from "./save.ts";
import type { GameState } from "../types.ts";

export const serializeWorlds = (worlds: Record<string, GameState>): string => JSON.stringify({ worlds });

/** Each world is loaded like a save of its own; a world that cannot be read is left out. */
export function parseWorlds(text: string): { worlds: Record<string, GameState>; problems: string[] } {
  const worlds: Record<string, GameState> = {}, problems: string[] = [];
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { worlds, problems: ["not JSON"] };
  }
  const all = isObject(raw) && isObject(raw.worlds) ? raw.worlds : {};
  for (const [name, w] of Object.entries(all)) {
    const got = parse(JSON.stringify(w));
    if (got.state) worlds[name] = got.state;
    problems.push(...got.problems.map((p) => `${name}: ${p}`));
  }
  return { worlds, problems };
}

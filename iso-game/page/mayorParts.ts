/** The game sent to the thread of the mayor piece by piece, and put together again there. Pure. */
import type { GameState } from "@iso-engine/game/types.ts";

const PIECE = 200, PATHS = 1500;

export interface Part {
  key: string;
  how: "set" | "add";
  value: unknown;
}

/** The state in pieces small enough to be sent one by one. */
export function* partsOf(s: GameState): Generator<Part> {
  for (const [key, value] of Object.entries(s)) {
    // he does not read it, and it is long to send
    if (key === "history") continue;
    const list = Array.isArray(value), size = list ? PIECE : PATHS;
    const all = list ? value : value && typeof value === "object" ? Object.entries(value) : [];
    if (all.length <= size) {
      yield { key, how: "set", value };
      continue;
    }
    yield { key, how: "set", value: list ? [] : {} };
    for (let i = 0; i < all.length; i += size) yield { key, how: "add", value: list ? all.slice(i, i + size) : Object.fromEntries(all.slice(i, i + size) as [string, unknown][]) };
  }
}

export function joinPart(into: Record<string, unknown>, { key, how, value }: Part): void {
  if (how === "set") into[key] = value;
  else if (Array.isArray(value)) (into[key] as unknown[]).push(...value);
  else Object.assign(into[key] as object, value);
}

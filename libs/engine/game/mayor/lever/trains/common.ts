/** The lines of the monorail: their kinds, what a train takes, what it empties. */
import { SLOTS } from "../../../mono/types.ts";
import type { GameState, Placed } from "../../../types.ts";
import type { LineKind } from "../../act/option.ts";

/** The name of the lines between the quarters of the city. */
export const SHUTTLE = "navette";

/** The kind of a line of the game, which keeps only its name: read here and nowhere else. */
export const kindOf = (name: string): LineKind | undefined => name.startsWith(SHUTTLE) ? "shuttle" : name.startsWith("train ") ? "train" : undefined;

export interface Way {
  kind: LineKind;
  name: string;
  quarters: Placed[];
  items: string[];
  /** What it takes back at each stop after the first. */
  backs?: string[][];
  /** What it spares: pieces by tiles, or carriers. */
  worth: number;
}

/** The quarters whose posts a train empties, with what it takes there. */
export function served(s: GameState): Map<number, Set<string>> {
  const out = new Map<number, Set<string>>(), { mono } = s;
  for (const line of mono?.lines ?? []) {
    if (!mono!.trains.some((t) => t.line === line.id)) continue;
    for (const o of line.orders) {
      const st = Array.isArray(o.take) && mono!.stations.find((x) => x.id === o.station);
      if (st) out.set(st.of, new Set([...out.get(st.of) ?? [], ...o.take as string[]]));
    }
  }
  return out;
}

/**
 * What a train of four wagons takes of these goods, by what each weighs: the four heaviest, a wagon each, and the wagons
 * left to the heaviest for what it has already. One alone is named once: it has the whole train.
 */
export function share(goods: Iterable<[string, number]>): string[] {
  const list = [...goods].filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, SLOTS), has = new Map(list.map(([id]) => [id, 1]));
  if (list.length < 2) return list.map((x) => x[0]);
  for (let left = SLOTS - list.length; left > 0; left--) {
    const [id] = list.reduce((a, b) => b[1] / (has.get(b[0])! + 1) > a[1] / (has.get(a[0])! + 1) ? b : a);
    has.set(id, has.get(id)! + 1);
  }
  return list.flatMap(([id]) => Array<string>(has.get(id)!).fill(id));
}

/** The part of this flow that these goods make. */
export const partOf = (flow: Map<string, number>, items: Iterable<string>): number => {
  const all = [...flow.values()].reduce((n, x) => n + x, 0);
  return all ? [...new Set(items)].reduce((n, id) => n + (flow.get(id) ?? 0), 0) / all : 0;
};

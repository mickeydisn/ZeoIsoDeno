/// <reference lib="dom" />
/** A game apart is put over the page, and taken away; its best scores are kept here, by track. */
import { h, readLocal, writeLocal } from "../../../../../libs/web/dom.ts";
import { mountBigmap } from "../bigmap/mod.ts";
import { mountFoundry } from "../foundry/mod.ts";
import { mountFoyers } from "../foyers/mod.ts";
import { mountRempart } from "../rempart/mod.ts";
import { mountHorde } from "../horde/mod.ts";
import { mountMetro } from "../metro/mod.ts";
import type { Track } from "../meta/progress.ts";
import type { Mount, SideHost, SideId, SideRun } from "./types.ts";

const MOUNTS: Record<SideId, Mount> = { foundry: mountFoundry, horde: mountHorde, metro: mountMetro, bigmap: mountBigmap, rempart: mountRempart, foyers: mountFoyers };
const keyOf = (id: SideId) => `demo-dungeon:side:${id}`;
export function bestOf(id: SideId, track: Track): number {
  const n = readLocal(keyOf(id))[track];
  return typeof n === "number" ? n : 0;
}
/** The best of an arena in a game apart, over all its worlds and levels; 0: none. */
export function arenaBest(id: SideId, arena: string): number {
  const n = readLocal(ARENA_BEST)[`${id} ${arena}`];
  return typeof n === "number" ? n : 0;
}
const ARENA_BEST = "demo-dungeon:side-arena";
/** The best games of each arena in each of its worlds, for the page of the game: `id arena|site`. */
const RUNS = "demo-dungeon:side-runs";
export interface SideBest { score: number; name: string; site: string; says: string }
export const bestRuns = (id: SideId): SideBest[] =>
  Object.entries(readLocal(RUNS)).filter(([key]) => key.startsWith(`${id} `)).map(([, run]) => run as SideBest).sort((a, b) => b.score - a.score);
export function playSide(id: SideId, lent: Omit<SideHost, "root" | "best" | "keep" | "url">): SideRun {
  const root = h("div", { class: `side ${id}` });
  document.body.append(root);
  const run = MOUNTS[id]({
    ...lent,
    root,
    best: bestOf(id, lent.track),
    keep: (score, says = "") => {
      const arena = lent.arena?.id.split("~")[0], run = `${id} ${arena}|${lent.arena?.site ?? ""}`;
      if (arena && score > ((readLocal(RUNS)[run] as SideBest | undefined)?.score ?? 0)) writeLocal(RUNS, { ...readLocal(RUNS), [run]: { score, name: lent.arena!.name, site: lent.arena!.site ?? "", says } });
      if (arena && score > arenaBest(id, arena)) writeLocal(ARENA_BEST, { ...readLocal(ARENA_BEST), [`${id} ${arena}`]: score });
      return score > bestOf(id, lent.track) && (writeLocal(keyOf(id), { ...readLocal(keyOf(id)), [lent.track]: score }), true);
    },
    url: (path) => new URL(path, document.baseURI).href,
  });
  return { seen: (on) => run.seen(on), close: () => (run.close(), root.remove()) };
}

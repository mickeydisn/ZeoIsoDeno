/**
 * The score of a « Fonderie » map: not the gold, but the orders linked, the lines that run and how exciting they are.
 * The best one of each map is kept, and shown where an arena is chosen.
 */
import { readLocal, writeLocal } from "../../../../../libs/web/dom.ts";
import { rated } from "./ride.ts";
import { isLoose, type Plant } from "./types.ts";

/** Where « La Fonderie » keeps its games; here under `scores`, by map. */
export const KEY = "demo-dungeon:foundry:5";
export interface Score {
  score: number;
  orders: number;
  of: number;
  lines: number;
  /** The thrill of all the lines, added. */
  thrill: number;
  stars: number;
}
export interface Kept extends Score { arena: string; site: string; name: string }

export function scoreOf(p: Plant): Score {
  const lines = p.tracks.filter((t) => t.to && !isLoose(t) && !rated(p, t).stops), done = p.orders.filter((o) => o.state === "done");
  const thrill = Math.round(lines.reduce((n, t) => n + rated(p, t).thrill, 0) * 10) / 10;
  const stars = done.length + done.filter((o) => o.wild).length;
  const pep = done.reduce((n, o) => n + o.pep, 0);
  return { score: stars * 100 + lines.length * 20 + Math.round(thrill * 30 + pep), orders: done.length, of: p.orders.length, lines: lines.length, thrill, stars };
}
/** "6 voies · frisson 12,5 · 3/6 commandes" */
export const said = (s: Score): string => `${s.lines} voie${s.lines > 1 ? "s" : ""} · frisson ${String(s.thrill).replace(".", ",")} · ${s.orders}/${s.of} commandes`;

export function kept(): Record<string, Kept> {
  const got = readLocal(KEY).scores;
  return got && typeof got === "object" ? got as Record<string, Kept> : {};
}
/** The best of a map stays; true if this is it. `map`: the arena, its site and its seed. */
export function keepScore(map: string, name: string, s: Score): boolean {
  const all = kept(), [arena, site] = map.split("|");
  if (!s.lines || (all[map]?.score ?? 0) >= s.score) return false;
  writeLocal(KEY, { ...readLocal(KEY), scores: { ...all, [map]: { ...s, arena: arena.replace(/~w\d+$/, ""), site, name } } });
  return true;
}

/**
 * « La Fonderie », how the tracks of an arena stand (running, in trouble, to link), and for each line still to lay a way one
 * could lay it. Pure. The lines of an order are in chain.ts.
 */
import { cellOf, type Link, startOf } from "./chain.ts";
import { rated } from "./ride.ts";
import { begin, route } from "./track.ts";
import type { Piece, Plant, Track } from "./types.ts";

export type State = "ok" | "error" | "todo";
export const STATE_NAMES: Record<State, string> = { ok: "Marche", error: "En erreur", todo: "À relier" };

/** What the map shows of the order chosen: the marks by state, and the ways proposed. */
export interface Filters { ok: boolean; error: boolean; todo: boolean; paths: boolean }
export const FILTERS: Filters = { ok: true, error: true, todo: true, paths: false };

export function trackState(p: Plant, t: Track): State {
  if (!t.to) return "todo";
  // (a full shop or store only makes the source wait: all is well)
  return rated(p, t).stops || (t.stuck && !/plein/.test(t.stuck)) ? "error" : "ok";
}
export interface Guide { hex: number; path: Pick<Piece, "cell" | "h">[] }
/** A way that could be laid, for each of these lines that can be. Nothing is changed. */
export function guides(p: Plant, links: readonly Link[]): Guide[] {
  return links.flatMap((l): Guide[] => {
    const aim = cellOf(p, l.to), from = startOf(l);
    if (l.state === "locked" || l.track?.to || aim === undefined || !from) return [];
    // (a track begun on a copy, to look for its way)
    const copy = l.track ? p : { ...p, tracks: [...p.tracks] }, t = l.track ?? begin(copy, from);
    if (typeof t === "string") return [];
    const got = route(copy, t, aim);
    return typeof got === "string" ? [] : [{ hex: l.hex, path: [t.path.at(-1)!, ...got] }];
  });
}

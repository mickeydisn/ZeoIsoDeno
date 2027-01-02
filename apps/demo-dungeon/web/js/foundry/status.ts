/**
 * « La Fonderie », how the tracks of an arena stand (running, in trouble, to link), and for each line still to lay a way one
 * could lay it. Pure. The lines of an order are in chain.ts.
 */
import { cellOf, type Link, startOf } from "./chain.ts";
import { rated } from "./ride.ts";
import { DIRS, openCell, stepOf } from "./ground.ts";
import { trace, type Way, wayOf } from "./trace.ts";
import { begin, heading } from "./track.ts";
import type { Plant, Track } from "./types.ts";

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
export interface Guide { hex: number; path: Way }
/** The short way on the ground for each of these lines that is still to lay, from the end of its track if it is begun. Nothing is changed. */
export function guides(p: Plant, links: readonly Link[]): Guide[] {
  return links.flatMap((l): Guide[] => {
    const aim = cellOf(p, l.to), from = startOf(l);
    if (l.state === "locked" || l.track?.to || aim === undefined || !from) return [];
    // (a track begun on a copy, to know how it leaves)
    const copy = l.track ? p : { ...p, tracks: [...p.tracks] }, t = l.track ?? begin(copy, from);
    if (typeof t === "string") return [];
    const port = p.portAt.get(aim), goals = port !== undefined ? [{ cell: aim, on: p.ports[port].toward }] : DIRS.map((d) => stepOf(p.grid, aim, d)).filter((c) => openCell(p, c) && !p.grid.solid[c] && !p.portAt.has(c)).map((cell) => ({ cell }));
    const got = trace(copy, t.path.at(-1)!.cell, heading(copy, t), goals);
    return got ? [{ hex: l.hex, path: wayOf(p, got) }] : [];
  });
}

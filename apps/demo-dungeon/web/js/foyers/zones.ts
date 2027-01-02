/**
 * « Les Foyers », how far things reach, to be shown on the ground: round a building, where the track must pass; round a platform,
 * what it serves, and the buildings it gets to. Of what is not asked for yet, nothing. Pure.
 */
import { inYard } from "../foundry/ground.ts";
import { REACHES } from "./loop.ts";
import { near, type Town } from "./town.ts";
import type { Met } from "./wishes.ts";

/** A building: a stop, a roof to light, or both. */
export interface Place { stop?: number; roof?: number }
/** stop, roof: where a plain track serves it; quay, quayRoof: the same from a platform; lit: a building the platform gets to; wish: where a building asks something of the train (got: Ok, missed: No). */
export type ZoneKind = "stop" | "roof" | "quay" | "quayRoof" | "lit" | "wish" | "wishOk" | "wishNo";
export interface Zone { kind: ZoneKind; cells: number[] }

export function placeAt(t: Town, cell: number): Place | undefined {
  const at = (list: readonly { cells: readonly number[] }[]) => { const i = list.findIndex((o) => o.cells.includes(cell)); return i < 0 ? undefined : i; };
  const stop = at(t.stops), roof = at(t.roofs);
  return stop === undefined && roof === undefined ? undefined : { stop, roof };
}
/** The ground at most so many steps from any of these tiles. */
function around(t: Town, cells: readonly number[], r: number): number[] {
  const { grid } = t.plant, out = new Set<number>();
  for (const c of cells) {
    const x = c % grid.w, y = Math.floor(c / grid.w);
    for (let j = Math.max(0, y - r); j <= Math.min(grid.h - 1, y + r); j++) for (let i = Math.max(0, x - r); i <= Math.min(grid.w - 1, x + r); i++) out.add(j * grid.w + i);
  }
  return [...out].filter((c) => grid.level[c] >= 0 && inYard(t.plant, c));
}
/** `asked`: what the buildings one builds toward ask for; `at`: the building looked at; `quays`: the tiles of the platforms looked at; `open`: whether a stop is asked for already. */
export function zonesOf(t: Town, at: Place | undefined, quays: readonly number[], open: (stop: number) => boolean, asked: readonly Met[] = []): Zone[] {
  const list: Zone[] = asked.map(({ wish, ok }) => ({ kind: ok === undefined ? "wish" : ok ? "wishOk" : "wishNo", cells: around(t, t.stops[wish.stop].cells, wish.reach) })), stops = new Set<number>(), { grid } = t.plant;
  const reached = (cells: readonly number[], far: number) => quays.some((q) => cells.some((c) => near(grid, q, c) <= far));
  if (at?.roof !== undefined && (at.stop === undefined || open(at.stop))) list.push({ kind: "roof", cells: around(t, t.roofs[at.roof].cells, REACHES.roof) });
  if (at?.stop !== undefined && open(at.stop)) stops.add(at.stop);
  if (quays.length) {
    list.push({ kind: "quayRoof", cells: around(t, quays, REACHES.quayRoof) }, { kind: "quay", cells: around(t, quays, REACHES.quayStop) });
    t.stops.forEach((s, i) => { if (open(i) && reached(s.cells, REACHES.quayStop)) stops.add(i); });
    for (const r of t.roofs) {
      const stop = placeAt(t, r.cells[0])?.stop;
      if ((stop === undefined || open(stop)) && reached(r.cells, REACHES.quayRoof)) list.push({ kind: "lit", cells: r.cells });
    }
  }
  for (const i of stops) list.push({ kind: "stop", cells: around(t, t.stops[i].cells, REACHES.stop) });
  return list;
}

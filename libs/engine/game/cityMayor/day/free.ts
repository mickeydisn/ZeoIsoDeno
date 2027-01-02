/**
 * THE PRICE OF THE MAYOR. For now his works cost nothing, and give nothing back when they are taken down: no goods are
 * taken, none are made (`Placed.gift`, ../growing/gift.ts). All of it is here, so that costs may come back.
 */
import type { Ctx } from "../../ctx.ts";
import { noted } from "../../history/record.ts";
import { growRoom } from "../../growing/room.ts";
import { sizeOf } from "../../sites/levels.ts";
import { comfortUnit, plain, toward } from "../../quarters/pick.ts";
import { roomContext } from "../../quarters/room.ts";
import { buildOf } from "../../rules/lookup.ts";
import { placeOne } from "../../state/build.ts";
import type { PathKind, Placed, Point } from "../../types.ts";
import { growsOf, merged, unitsOf } from "../../growing/lookup.ts";

/** His streets are the path that is free in the rules. */
export const PAVING: PathKind = "earth";
/** Are his roads paid? Told to the road works. */
export const PAID = false;

/** The site of a quarter, with nothing to bring. The rules of placing stand. */
export function placeFree(c: Ctx, build: string, { x, y }: Point): Placed {
  const p = placeOne(c, { type: "place", build, x, y, r: 0, cells: [{ x, y }], plan: true }, false);
  delete p.due;
  p.gift = { site: true, units: [] };
  noted(c, "place", build);
  return p;
}

/**
 * The kinds that come next, `n` units at most, those the rules allow now. In a quarter with levels: what its people
 * lack or its bonus, then as many of each useful block, a court when there is no place left; he opens no branch.
 */
export function nextUnits(c: Ctx, p: Placed, n: number): string[] {
  const g = growsOf(c.rules, p)!, out: string[] = [], had = unitsOf(p.grow!.done), size = sizeOf(buildOf(c.rules, p.build), p);
  const at = roomContext(c.s, c.rules, p, c.view);
  // a quarter of mines digs first: one mine for each deposit in its reach
  for (const id of minesOf(c, p)) if (out.length < n && growRoom(g, p.grow!.done, merged(out), c.s.unlocks, size, at).next.includes(id)) out.push(id);
  while (out.length < n) {
    const room = growRoom(g, p.grow!.done, merged(out), c.s.unlocks, size, at), of = (id: string) => [...had, ...out].filter((k) => k === id).length;
    let next = room.next;
    if (room.quarter) {
      // the monument of an age is not his to give: it is the player's
      next = plain(g, room);
      const comfort = out.length ? null : comfortUnit(c.s, c.rules, p, g, room);
      if (comfort) next = [comfort];
      const blocked = !next.length && g.kinds.find((k) => !k.role && !k.way && room.kinds.find((x) => x.id === k.id)!.why === "places");
      const court = blocked ? toward(g, room, blocked.id) : null;
      if (court && "order" in court) next = [court.order];
    }
    const list = !had.length && !out.length && g.first && room.next.includes(g.first) ? [g.first] : next;
    if (!list.length) break;
    out.push(list.reduce((a, b) => of(b) < of(a) ? b : a));
  }
  return out;
}

/** The mines a quarter may open now and has not: their deposit is in its reach, their research is done. */
export function minesOf(c: Ctx, p: Placed): string[] {
  const g = growsOf(c.rules, p)!;
  if (!g.kinds.some((k) => k.near === "ore")) return [];
  const had = unitsOf(p.grow!.done), { next } = growRoom(g, p.grow!.done, [], c.s.unlocks, sizeOf(buildOf(c.rules, p.build), p), roomContext(c.s, c.rules, p, c.view));
  return g.kinds.filter((k) => k.near === "ore" && !had.includes(k.id) && next.includes(k.id)).map((k) => k.id);
}

/** Orders `n` more units, paid by nobody, or those of `list`. False: no more may come. An order the player began stays his. */
export function growFree(c: Ctx, p: Placed, n: number, list?: string[]): boolean {
  const g = growsOf(c.rules, p), o = p.grow?.order;
  if (!g || !p.grow?.grown.length || o?.paid?.length || o?.got.length) return false;
  const units = list ?? nextUnits(c, p, n);
  if (!units.length) return false;
  p.grow.order = { units: merged(units), got: [], paid: units.map(() => []) };
  noted(c, "growOrder", `${p.build} ${units.join("+")}`, units.length);
  return true;
}

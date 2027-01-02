/** The start of a new quarter: a sign at the gate and the core of the building's age. Pure. */
import { spots } from "./earth.ts";
import { key } from "../researchTiles.ts";
import { atStart, point, type Site } from "../site.ts";
import { raise, tilesOf } from "../standing/standing.ts";
import type { Stamp } from "../types.ts";

/** False: the start has no room. */
export function layStart(site: Site): boolean {
  const { at, u0, v0, startKind, front, cellsOf, ring, lane, free, earth, kept, encode, ups, stamps } = site;
  const c = at(u0, v0), s: Stamp = { kind: startKind, x: c.x, y: c.y, turn: front, look: "Lone", up: 0 };
  if ([...cellsOf(s), ...[...ring.keys(), ...lane].map(point)].some((p) => !free(p.x, p.y))) return false;
  const flat = earth.room(atStart(site.ask.reach)).best(spots([...cellsOf(s).map((p) => key(p.x, p.y)), ...ring.keys()]));
  if (!flat) return false;
  s.up = flat.up;
  kept.push(encode({ x: 0, y: 0, name: "HouseStart", turn: front })), ups.set("0,0", 0);
  stamps.push(s), kept.push(...tilesOf(site, s).map(encode)), raise(site, s);
  return true;
}

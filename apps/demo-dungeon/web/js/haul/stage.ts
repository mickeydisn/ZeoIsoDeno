/**
 * A map of « Livraison chrono » grown and made into a scene, as the research quarters of the fire (fire/stage.ts), but with
 * the drawings of two quarters of the game. Each workshop and each store is told with its tiles. Pure: the kits are given.
 */
import type { DungeonRelief, DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { type Drawings, drawingsOf, LIGHT, type Grown, growSite, inOrder, type Kits, laySite, mixedSteps, type Stand } from "../fire/stage.ts";
import { FLOOR_OF_WORKS } from "../decks/floors.ts";
import { AROUND, type OutpostStage } from "../outpost.ts";
import { stepsOf } from "../growths.ts";
import { HAUL_PLACES, haulFamily, lastOf, type HaulId } from "./places.ts";
import { key } from "@iso-engine/game/roads/tileKeys.ts";

/** Something one works with: all its tiles, how high it stands. */
export interface House { kind: string; cells: { x: number; y: number }[]; top: number }
export interface HaulStage extends OutpostStage {
  houses: House[];
  ways: { x: number; y: number }[];
  /** The two tiles of the way out, on the other side. */
  out: { x: number; y: number }[];
}

export const growHaul = (id: HaulId, seed: number, size: DungeonSize, relief: DungeonRelief): Grown[] =>
  growSite({ id, age: HAUL_PLACES[id].age, family: haulFamily(id), steps: mixedSteps(id, haulFamily(id), stepsOf(id, HAUL_PLACES[id].steps, seed, true), seed, false), last: lastOf(id, size) }, seed, relief);

/** What the workshops draw, and past it what the stores do. */
export function haulDrawings(id: HaulId, kits: Kits): Drawings {
  const a = drawingsOf(HAUL_PLACES[id].craft, kits, LIGHT), b = drawingsOf(HAUL_PLACES[id].store, kits, LIGHT);
  return { layer: (name) => a.layer(name) || b.layer(name), faces: (name, turn) => (a.layer(name) ? a : b).faces(name, turn) };
}

/** What hangs together of one kind. */
export function housesOf(stand: readonly Stand[]): House[] {
  const used = new Map(stand.map((s) => [key(s.x, s.y), s]));
  const houses: House[] = [], seen = new Set<string>();
  for (const [k, first] of used) {
    if (seen.has(k)) continue;
    const body = [first];
    seen.add(k);
    for (const c of body) for (const [dx, dy] of AROUND) {
      const to = key(c.x + dx, c.y + dy), n = used.get(to);
      if (n?.kind === first.kind && !seen.has(to)) seen.add(to), body.push(n);
    }
    houses.push({ kind: first.kind, cells: body.map(({ x, y }) => ({ x, y })), top: Math.max(...body.map((c) => c.top)) });
  }
  return houses;
}
export const spots = (keys: Iterable<string>) => [...keys].map((k) => { const [x, y] = k.split(",").map(Number); return { x, y }; });

export function haulStage(id: HaulId, seed: number, grown: Grown, draw: Drawings): HaulStage {
  const { works, stores, breaker } = HAUL_PLACES[id], { tiles, stand, ways } = laySite(FLOOR_OF_WORKS.site, haulFamily(id), seed, grown, draw, undefined, undefined, FLOOR_OF_WORKS);
  const houses = housesOf(stand.filter(({ kind }) => kind in works || kind in stores || kind === breaker));
  return { tiles: inOrder(tiles), entrances: gate(-1, tiles, stand, ways), out: gate(1, tiles, stand, ways), houses, ways: spots(ways) };
}

/** A way in or out: two tiles side by side past all that stands there, toward the player (-1) or on the other side, as near as may be to the end of a street; open ground beyond. */
export function gate(side: -1 | 1, tiles: ReturnType<typeof laySite>["tiles"], stand: Stand[], ways: ReadonlySet<string>): { x: number; y: number }[] {
  const far = stand.reduce((m, s) => s.kind === "grove" ? m : Math.max(m, s.y * side), -Infinity);
  const ends = [...ways].map((k) => k.split(",").map(Number)).sort((a, b) => b[1] * side - a[1] * side || Math.abs(a[0]) - Math.abs(b[0]));
  const free = (x: number, y: number) => { const t = tiles.get(key(x, y)); return !!t && !t.solid; };
  const [ex, ey] = ends[0], first = Math.max(far + 1, ey * side);
  // (a tree or a cliff may be in the way: a little farther, or with less room before it)
  for (const room of [[-1, 0, 1, 2], [0, 1, 2], [0, 1]]) for (let deep = first; deep < first + 3; deep++) for (let d = 0; d < 40; d++) for (const x of [ex + d, ex - d]) {
    const y = deep * side;
    if ([0, 1].every((i) => room.every((j) => free(x + i, y + j * side)))) return [{ x, y }, { x: x + 1, y }];
  }
  throw new Error("a map without a way out");
}

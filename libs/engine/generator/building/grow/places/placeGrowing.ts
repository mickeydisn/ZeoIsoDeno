/**
 * A place that grows step by step as a quarter does: the engine of the quarters (research.ts) grows it, unit after unit,
 * toward one flag after the other, as its file says (placeConfig.ts). Here: the family of its kinds, a step, and what
 * the engine laid told as houses, things and ways. What closes it is each one's own: dungeonGrowing.ts, outpostGraph.ts.
 * Pure.
 */
import { subRng } from "../../../../asset/voxelEnv/params.ts";
import type { GrowAnswer, GrowAsk } from "../../../../game/growTypes.ts";
import { type Family, familyWith, type SiteKind } from "../quarters/siteKinds.ts";
import type { Body } from "../research/bodies.ts";
import { cap } from "../research/researchTiles.ts";
import { researchGrow } from "../research.ts";
import { type Growth, growWords, type Place } from "./placeConfig.ts";

type Spot = [number, number];
/** Streets two wide and walks round the houses from the age the engine is asked at (streets.ts). */
export const STREETS: Family["manners"] = { trees: 0, around: true, network: 4, winding: true, everyDoor: true };

export type Made = Extract<GrowAnswer, { ok: true }>;
/** What a step keeps for the next, all about the middle. */
export interface Stood {
  seed: number;
  /** Tiles from the middle the engine never passes. */
  reach: number;
  land: number[];
  made: Made;
  done: { kind: string; n: number }[];
}

const hall = (more: Partial<SiteKind>): SiteKind => ({ age: 4, w: 3, d: 3, tall: 2, how: "hall", gives: "place", ...more });
const whole = (w: number, d: number, tall: number): SiteKind => ({ age: 4, w, d, tall, gives: "study" });

/** The family of a place (the engine is asked at its age 4 for all: only the drawings differ). */
export function familyOf({ halls, work, greats, pieces, open }: Place, manners: Family["manners"] = { trees: 0, around: true }): Family {
  const kinds: Record<string, SiteKind> = {
    [work.stamp]: whole(...work.size, 6),
    ...Object.fromEntries(greats.map((g) => [g.stamp, whole(...g.size, 6)])),
    dplace: whole(...open?.place ?? [9, 9], 0),
    dcour: whole(...open?.court ?? [7, 6], 0),
    ...Object.fromEntries(pieces.map((p) => [p.stamp, whole(...p.size ?? [3, 3], 1)])),
  };
  const bodies: Record<string, Body> = {};
  for (const [row, head, bend, fork] of Object.values(halls)) {
    kinds[row] = hall({});
    kinds[head] = hall({ roof: row, head: 3, tall: 3 });
    kinds[bend] = hall({ roof: row, tower: { [row]: { at: 0 } }, only: "Turn", tall: 3 });
    kinds[fork] = hall({ roof: row, tower: { [row]: { at: 0 } }, only: "Fork", tall: 4 });
    bodies[row] = { roof: row, plain: 0, cycle: true };
    bodies[head] = { roof: row, plain: 0, head: 3 };
    bodies[bend] = { roof: row, plain: 0, tower: [row], joint: "Turn" };
    bodies[fork] = { roof: row, plain: 0, tower: [row], joint: "Fork" };
  }
  return { ...familyWith(kinds, { 4: "dparvis" }, manners), bodies };
}

/** The units of a step, in their order: what finds no room is left out. Null: no start. */
export function growUnits(place: Place, family: Family, was: Stood, units: string[], flag: Spot | undefined, start: boolean): { stood: Stood; skipped: string[] } | null {
  const words = growWords(place), skipped: string[] = [];
  const ask: GrowAsk = { config: "", seed: was.seed, reach: was.reach, blocked: [], units: [], land: was.land };
  let { made, done } = was;
  if (start) {
    const first = researchGrow(4, ask, family);
    if (!first.ok) return null;
    made = first;
  }
  const stands = (stamp: string) => made.grown.some(([, , n]) => made.names[n].toLowerCase() === `${stamp}lone0`);
  /** Asks for these words at once; false: there is no room for all of them. */
  const lay = (asked: string[]): boolean => {
    const found: { word: string; unit: GrowAsk["units"][number] }[] = [];
    for (const word of asked) {
      const { way } = words[word], free = (stamp: string) => !stands(stamp) && !found.some((f) => f.unit.target === stamp);
      const target = word === "great" ? place.greats.find((g) => free(g.stamp))?.stamp : words[word].target;
      if (way || target) found.push({ word, unit: { target: target ?? "", bias: "reach", targetFirst: true, steps: 1, ...(way ? { way, group: way === "wide" ? 8 : 5 } : {}) } });
    }
    if (!found.length) return true;
    const from = { names: made.names, grown: made.grown, closed: made.closed, relief: made.relief, done };
    const next = researchGrow(4, { ...ask, units: found.map((f) => f.unit), from, ...(flag ? { flag } : {}) }, family);
    if (!next.ok) return false;
    made = next, done = [...done, ...found.map((f) => ({ kind: f.unit.target || f.word, n: 1 }))];
    return true;
  };
  // the ways one by one, each on those there are; the buildings that follow each other at once (the ways and the levels
  // are worked out anew at each call), or one by one when one of them finds no room
  const runs: string[][] = [];
  for (const word of units) {
    if (words[word].way || !runs.length || words[runs.at(-1)![0]].way) runs.push([word]);
    else runs.at(-1)!.push(word);
  }
  for (const run of runs) if (!lay(run)) for (const word of run) if (run.length === 1 || !lay([word])) skipped.push(word);
  return { stood: { ...was, made, done }, skipped };
}

/** Where the flag of a step stands, from the middle: as the file says, off by the seed. */
export function flagOf(growth: Growth, id: string, seed: number, step: number, n: number): Spot | undefined {
  const flag = growth.steps[step].flag;
  if (!flag) return undefined;
  const rng = subRng(seed, `grow ${id} ${step} ${n}`), off = (most: number) => (rng() * 2 - 1) * most;
  const angle = (flag.angle + off(flag.spread[0])) * Math.PI / 180, far = flag.distance + off(flag.spread[1]);
  return [Math.round(Math.cos(angle) * far), Math.round(Math.sin(angle) * far)];
}

export interface TownTile {
  x: number;
  y: number;
  name: string;
  turn: number;
}
export interface Town {
  /** The houses: their cut tiles, those that hang together. */
  houses: { kind: string; tiles: TownTile[] }[];
  /** What stands whole: its kind, its tile of lowest x and y, its size; `thing`: what is drawn there (a place: none). */
  stamps: { kind: string; thing?: string; x: number; y: number; w: number; d: number }[];
  /** The ways the engine laid to the doors. */
  ways: Spot[];
}

/** The houses, what stands whole and the ways, read from what the engine has grown. */
export function townOf(place: Place, made: Made): Town {
  const rows = new Set(Object.values(place.halls).flat().map(cap)), standing = [place.work, ...place.greats, ...place.pieces];
  const kinds = [...standing.map((s) => s.stamp), "dplace", "dcour"], at = (x: number, y: number) => `${x},${y}`;
  const tiles = new Map<string, TownTile>(), paved = new Map<string, Spot>(), stamps: Town["stamps"] = [];
  for (const [x, y, n, turn] of made.closed) {
    if (rows.has(/^([A-Z][a-z]+)(End|Line|Turn|Fork|Head)\d$/.exec(made.names[n])?.[1] ?? "")) tiles.set(at(x, y), { x, y, name: made.names[n], turn });
    else if (/^Ground/.test(made.names[n])) paved.set(at(x, y), [x, y]);
  }
  // what stands whole is told by its tiles in order, the first marked 0
  let last: { kind: string; cells: Spot[] } | undefined;
  const flush = () => {
    if (!last) return;
    const xs = last.cells.map((c) => c[0]), ys = last.cells.map((c) => c[1]), x = Math.min(...xs), y = Math.min(...ys);
    const thing = standing.find((s) => s.stamp === last!.kind)?.thing;
    stamps.push({ kind: last.kind, thing, x, y, w: Math.max(...xs) - x + 1, d: Math.max(...ys) - y + 1 });
  };
  for (const [x, y, n] of made.grown) {
    const m = made.names[n].match(/^([A-Z][a-z]+)Lone(\d+)$/), kind = m && kinds.find((k) => cap(k) === m[1]);
    if (!kind) continue;
    if (m[2] === "0") flush(), last = { kind, cells: [] };
    last!.cells.push([x, y]);
  }
  flush();

  const houses: Town["houses"] = [], seen = new Set<string>();
  for (const [k, first] of tiles) {
    if (seen.has(k)) continue;
    const house = [first];
    seen.add(k);
    for (const { x, y } of house) {
      for (const n of [at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)]) if (tiles.has(n) && !seen.has(n)) seen.add(n), house.push(tiles.get(n)!);
    }
    const kind = Object.keys(place.halls).find((k) => house.some((t) => place.halls[k].some((hall) => t.name.startsWith(cap(hall)))))!;
    houses.push({ kind, tiles: house });
  }
  return { houses, stamps, ways: [...paved.values()] };
}

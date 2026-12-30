/**
 * The short cuts of the city, looked for once at each review: two tiles of path near by the line and far by the paths
 * get a street two wide between them, along the land, over the water when that is worth its wood. Each one is judged
 * by the time it saves on the walks counted since the last review (daily.ts), for each tile it lays.
 */
import { builtTiles, ringKeys } from "../../sites/built.ts";
import { courtTiles, opensOn, pathLevels } from "../../people/courts.ts";
import { bridgeLimit } from "../../research/effects.ts";
import { type Field, type Grid, grow, newField, newGrid } from "../../roads/field.ts";
import { revealed } from "../../land/fog.ts";
import { bridgeCost } from "../../roads/paths.ts";
import { quarterOfPlaced } from "../../quarters/bonus.ts";
import { routeStreet, SQUARE, streetTiles } from "../../streets/route.ts";
import { Terrain } from "../../streets/terrain.ts";
import { AROUND, far, keyOf, type Tile, tileOf } from "../../streets/tiles.ts";
import { within } from "../../streets/plots.ts";
import { isBelt } from "../../roads/roads.ts";
import type { GameState, Placed } from "../../types.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { ROUND, WIDELY } from "../act/crossing.ts";
import type { Act } from "../act/option.ts";
import { chain } from "../place/gates.ts";
import type { Steps } from "../act/steps.ts";
import { HABITS } from "../know/habits.ts";
import { BIG, BOXES, HAMLET, CITY } from "../place/landConfig.ts";

/** One end of path is tried in each square of this side; the two ends of a short cut are this far apart. */
const CELL = 5, NEAREST = 5, FARTHEST = 45;
/** Streets drawn and tried at most, and short cuts kept, at one review. */
const TRIES = 30, KEPT = 3;
/**
 * A new street may cross the others, but runs beside one (CLEAR tiles of it, farther than FORK from its ends) for
 * BESIDE tiles at most: no street twice. It may take ROOM tiles from the edge of what a quarter keeps for its growth.
 */
const FORK = 9, CLEAR = 3, BESIDE = 10, ROOM = 3;

export interface Cut {
  what: string;
  /** New tiles, those on water among them, and the wood they take. */
  tiles: Tile[];
  wet: number;
  wood: number;
  /** Length of the new way, and of the one by the paths today. */
  long: number;
  was: number;
  /** Share of the time of all that it saves. */
  share: number;
}

interface Trip {
  a: Field;
  b: Field;
  doors: number[];
  to: number[];
  /** Length of the way today, and the time walked on it. */
  d: number;
  time: number;
}

const at = (f: Field, i: number) => f.rank[i] < 0 ? Infinity : f.len[i];
/** The length of the longest piece in one block among these tiles. */
function longest(tiles: Tile[]): number {
  const left = new Set(tiles.map((t) => keyOf(t.x, t.y)));
  let most = 0;
  for (const k of left) {
    left.delete(k);
    const block = [tileOf(k)];
    for (const t of block) for (const [x, y] of AROUND) if (left.delete(keyOf(t.x + x, t.y + y))) block.push({ x: t.x + x, y: t.y + y });
    const span = (c: "x" | "y") => Math.max(...block.map((t) => t[c])) - Math.min(...block.map((t) => t[c])) + 1;
    most = Math.max(most, span("x"), span("y"));
  }
  return most;
}

/** The way of a trip with a link of `long` tiles between `u` and `v`. */
const by = (t: Trip, u: number, v: number, long: number) => Math.min(t.d, at(t.a, u) + long + at(t.b, v), at(t.a, v) + long + at(t.b, u));
const saved = (trips: Trip[], u: number, v: number, long: number) => trips.reduce((n, t) => n + t.time * (t.d - by(t, u, v, long)) / t.d, 0);

/** The grid of the ways as they stand, `more` tiles added. */
function gridOf({ p }: Knowledge, courts: Map<string, number>, more: Tile[] = []): Grid {
  const { s, world } = p, paths = more.length ? { ...s.paths, ...Object.fromEntries(more.map((t) => [keyOf(t.x, t.y), true as const])) } : s.paths;
  const level = courts.size ? pathLevels(s, world.view) : undefined;
  return newGrid(paths, builtTiles(s.placed), p.rules.settings.pathKinds, world.view.water, { tiles: courts, level, opens: opensOn });
}

function fieldFrom(g: Grid, doors: number[]): Field {
  const f = newField(g, { x: g.x[doors[0]], y: g.y[doors[0]] }, doors);
  while (grow(g, f));
  return f;
}

/**
 * The walks that are not made: neighbours whose way goes so far round that a straight street would be a short cut. Each
 * person would walk as much as on average (since the last review), shared among the people within reach of his quarter.
 * And the quarters far round from the heart (the other bank of a river), however far: their people walk there.
 */
function roundabouts({ p, daily }: Knowledge, place: (id: number) => { doors: number[]; f: Field } | null): Trip[] {
  const { s } = p, people = new Map<number, number>();
  if (!s.citizens.length) return [];
  for (const z of s.citizens) {
    for (const id of [z.home, z.job]) {
      const q = quarterOfPlaced(s, s.placed.find((x) => x.id === id));
      if (q) people.set(q.id, (people.get(q.id) ?? 0) + 0.5);
    }
  }
  const town = s.placed.filter((q) => people.has(q.id) && !p.land.isOutpost(q)), line = (a: Placed, b: Placed) => Math.hypot(a.x - b.x, a.y - b.y);
  const reach = new Map(town.map((a) => [a.id, town.reduce((n, b) => n + (line(a, b) <= FARTHEST ? people.get(b.id)! : 0), 0)]));
  const walked = new Set(daily.note.trips.map(([i, j]) => `${Math.min(i, j)} ${Math.max(i, j)}`)), each = daily.note.doing.walk / s.citizens.length;
  const out: Trip[] = [];
  for (let n = 0; n < town.length; n++) {
    for (const b of town.slice(n + 1)) {
      const a = town[n], straight = line(a, b);
      if (straight < NEAREST || straight > FARTHEST || walked.has(`${Math.min(a.id, b.id)} ${Math.max(a.id, b.id)}`)) continue;
      const from = place(a.id), to = place(b.id), d = from && to ? Math.min(...to.doors.map((k) => at(from.f, k))) : Infinity;
      if (!from || !to || d === Infinity || straight > HABITS.lever.shorter * d) continue;
      const time = each * people.get(a.id)! * people.get(b.id)! * (1 / reach.get(a.id)! + 1 / reach.get(b.id)!) / 2;
      out.push({ a: from.f, b: to.f, doors: from.doors, to: to.doors, d, time });
    }
  }
  const camp = p.land.camp, off = (q: Placed) => Math.hypot(q.x - camp.x, q.y - camp.y);
  const [heart, ...rest] = s.placed.filter((q) => q.grow?.grown.length && !q.part && !p.land.isOutpost(q)).sort((a, b) => off(a) - off(b));
  const from = heart && place(heart.id);
  if (!from) return out;
  for (const q of rest) {
    const to = place(q.id), d = to ? Math.min(...to.doors.map((k) => at(from.f, k))) : Infinity, straight = line(heart, q);
    if (!to || d === Infinity || d < ROUND * straight || d - straight < WIDELY) continue;
    out.push({ a: from.f, b: to.f, doors: from.doors, to: to.doors, d, time: each * (people.get(q.id) ?? 1) });
  }
  return out;
}

/**
 * The short cuts worth laying, the best first; `bridge`: may they cross the water? `shut`: those the rules refused.
 */
export function shortcuts(brain: Knowledge, bridge: boolean, shut: ReadonlySet<string> = new Set()): Cut[] {
  const { p, daily } = brain, { s, rules, world } = p, note = daily.note;
  const all = Object.values(note.doing).reduce((a, b) => a + b, 0);
  if (!all) return [];
  const courts = courtTiles(s, () => pathLevels(s, world.view)), grid = gridOf(brain, courts);
  const placed = new Map(s.placed.map((q) => [q.id, q])), fields = new Map<number, { doors: number[]; f: Field } | null>();
  const place = (id: number) => {
    let got = fields.get(id);
    if (got === undefined) {
      const q = placed.get(id), doors = q ? [...ringKeys(q.cells), ...q.cells.map((c) => keyOf(c.x, c.y))].flatMap((k) => grid.id.get(k) ?? []) : [];
      fields.set(id, got = doors.length ? { doors, f: fieldFrom(grid, doors) } : null);
    }
    return got;
  };
  const trips = note.trips.flatMap(([i, j, time]): Trip[] => {
    const a = place(i), b = place(j), d = a && b ? Math.min(...b.doors.map((k) => at(a.f, k))) : Infinity;
    return a && b && d > 0 && d < Infinity ? [{ a: a.f, b: b.f, doors: a.doors, to: b.doors, d, time }] : [];
  });
  trips.push(...roundabouts(brain, place));
  if (!trips.length) return [];

  // one end of path in each small square
  const ends = new Map<string, number>(), camp = p.land.camp;
  for (const [k, i] of grid.id) {
    const x = grid.x[i], y = grid.y[i], cell = `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
    if (s.paths[k] && !s.bridges[k] && !ends.has(cell) && Math.hypot(x - camp.x, y - camp.y) <= CITY) ends.set(cell, i);
  }
  const list = [...ends.values()], tile = (i: number): Tile => ({ x: grid.x[i], y: grid.y[i] });
  const pairs: { u: number; v: number; line: number; value: number }[] = [];
  for (let n = 0; n < list.length; n++) {
    for (let m = n + 1; m < list.length; m++) {
      const u = list[n], v = list[m], line = Math.hypot(grid.x[u] - grid.x[v], grid.y[u] - grid.y[v]);
      if (line < NEAREST || line > FARTHEST) continue;
      const value = saved(trips, u, v, line);
      if (value / all >= HABITS.lever.shortcutLeast) pairs.push({ u, v, line, value: value / line });
    }
  }
  pairs.sort((a, b) => b.value - a.value);

  const ground = world.view.growLand!(s), built = builtTiles(s.placed), near = new Set<string>();
  for (const [k, kind] of Object.entries(s.paths)) {
    if (isBelt(kind)) continue;
    const t = tileOf(k);
    for (let dx = -CLEAR; dx <= CLEAR; dx++) for (let dy = -CLEAR; dy <= CLEAR; dy++) near.add(keyOf(t.x + dx, t.y + dy));
  }
  const free = (x: number, y: number) => !built.has(keyOf(x, y)) && revealed(s, rules, x, y) && world.view.amount?.(x, y) === undefined && !ground.kept?.(x, y);
  const land = new Terrain({ free, level: ground.level, water: world.water }, camp);
  // the boxes the quarters keep (land.ts), read once: they are asked about at each tile
  const boxes = s.placed.flatMap((q) => {
    if (!q.grow) return [];
    const b = p.land.isOutpost(q) ? HAMLET : BOXES[q.build] ?? BIG;
    return [{ x0: q.x + b.x0 + ROOM, x1: q.x + b.x1 - ROOM, y0: q.y + b.y0 + ROOM, y1: q.y + b.y1 - ROOM }];
  });
  const taking = p.land.reserved();
  const kept = (x: number, y: number) => taking.has(keyOf(x, y)) || boxes.some((b) => within(b, x, y));
  const from = new Map<number, Field>();
  const found: (Cut & { u: number; v: number; value: number })[] = [], tried: [Tile, Tile][] = [];
  const cost = rules.unlocks.find((x) => x.effects.bridge !== undefined)?.effects.bridge ?? 0, price = bridgeCost(s, rules) ?? cost;
  for (const { u, v, line } of pairs) {
    if (tried.length >= TRIES) break;
    const a = tile(u), b = tile(v);
    // the same two places again
    if (tried.some(([c, d]) => (far(a, c) < 2 * CELL && far(b, d) < 2 * CELL) || (far(a, d) < 2 * CELL && far(b, c) < 2 * CELL))) continue;
    const walk = from.get(u) ?? from.set(u, fieldFrom(grid, [u])).get(u)!, was = at(walk, v);
    if (line > HABITS.lever.shorter * was) continue;
    tried.push([a, b]);
    const open = (x: number, y: number) => {
      const k = keyOf(x, y);
      if (s.paths[k]) return !built.has(k);
      // the room a quarter keeps for its growth is crossed only to reach the path
      return land.free(x, y) && (!kept(x, y) || Math.min(Math.hypot(x - a.x, y - a.y), Math.hypot(x - b.x, y - b.y)) <= FORK);
    };
    const corner = (t: Tile) =>
      SQUARE.map(([dx, dy]) => ({ x: t.x - dx, y: t.y - dy })).filter((q) => SQUARE.every(([dx, dy]) => open(q.x + dx, q.y + dy)))
        .map((q) => ({ q, on: SQUARE.filter(([dx, dy]) => s.paths[keyOf(q.x + dx, q.y + dy)]).length })).sort((c, d) => d.on - c.on)[0]?.q;
    const start = corner(a), goal = corner(b), way = start && goal && routeStreet(start, goal, land, { open, bridge });
    if (!way) continue;
    const tiles = streetTiles(way).filter((t) => !s.paths[keyOf(t.x, t.y)] && !built.has(keyOf(t.x, t.y)));
    if (longest(tiles.filter((t) => near.has(keyOf(t.x, t.y)) && Math.min(far(t, a), far(t, b)) > FORK)) > BESIDE) continue;
    const wet = tiles.filter((t) => world.water(t.x, t.y)).length;
    if (!tiles.length || wet > bridgeLimit(s, rules)) continue;
    const next = gridOf(brain, courts, tiles), i = next.id.get(keyOf(a.x, a.y))!, j = next.id.get(keyOf(b.x, b.y))!;
    const long = at(fieldFrom(next, [i]), j);
    if (long > HABITS.lever.shorter * was) continue;
    const gain = saved(trips, u, v, long);
    if (gain / all < HABITS.lever.shortcutLeast) continue;
    const name = (t: Tile) => {
      const q = s.placed.filter((q) => !q.part).sort((c, d) => far(c, t) - far(d, t))[0];
      return `${q?.id} (${t.x},${t.y})`;
    };
    const what = `${wet ? "pont" : "raccourci"} ${name(a)} - ${name(b)}`;
    if (!shut.has(what)) found.push({ u, v, what, tiles, wet, wood: wet * price, long, was, share: gain / all, value: gain / (tiles.length + wet * price) });
  }

  // the best first; the next ones are worth what they add to it
  const out: Cut[] = [], taken = new Set<string>();
  while (out.length < KEPT && found.length) {
    for (const c of found) {
      const gain = saved(trips, c.u, c.v, c.long);
      c.share = gain / all, c.value = gain / (c.tiles.length + c.wood);
    }
    const best = found.sort((a, b) => b.value - a.value).shift()!;
    if (best.share < HABITS.lever.shortcutLeast) continue;
    if (best.tiles.some((t) => taken.has(keyOf(t.x, t.y)))) continue;
    for (const t of best.tiles) for (let dx = -CLEAR; dx <= CLEAR; dx++) for (let dy = -CLEAR; dy <= CLEAR; dy++) taken.add(keyOf(t.x + dx, t.y + dy));
    for (const t of trips) t.d = by(t, best.u, best.v, best.long);
    out.push(best);
  }
  return out;
}

export class Shortcuts {
  private turn = -1;
  private state?: GameState["paths"];
  private cuts: Cut[] = [];
  private study: Act | null = null;
  private refused = new Set<string>();

  constructor(private brain: Knowledge) {}

  /** What the short cuts of this review ask for: the research of the bridges when one is worth it, then the next to lay. */
  next(): { act: Act; share: number }[] {
    const { brain } = this, { p, daily } = brain;
    if (daily.note.turn !== this.turn) this.look();
    const out: { act: Act; share: number }[] = [];
    if (this.study) out.push({ act: this.study, share: this.cuts[0]?.share ?? HABITS.lever.shortcutLeast });
    const cut = this.cuts.find((c) => (!c.wet || bridgeCost(p.s, p.rules) !== undefined) && c.tiles.some((t) => !p.s.paths[keyOf(t.x, t.y)]));
    if (cut) out.push({ act: { do: "pay", sort: "street", what: cut.what, cost: cut.wood ? [{ id: "wood", n: cut.wood }] : [], run: () => this.lay(cut) }, share: cut.share });
    return out;
  }

  private look(): void {
    const { brain } = this, { p, daily } = brain;
    this.turn = daily.note.turn;
    this.study = null;
    const known = bridgeCost(p.s, p.rules) !== undefined, cuts = shortcuts(brain, true, this.refused);
    this.cuts = cuts;
    if (known || !cuts[0]?.wet) return;
    // the best one crosses the water: its research, and meanwhile the best that stays dry
    const id = p.rules.unlocks.find((u) => u.effects.bridge !== undefined)?.id, gates = id ? chain(p, id) : null;
    if (gates?.length) this.study = { do: "study", gates };
    this.cuts = shortcuts(brain, false, this.refused);
    // the share the research is worth
    if (this.study && !this.cuts.length) this.cuts = [cuts[0]];
  }

  private *lay(cut: Cut): Steps<boolean> {
    const { p } = this.brain;
    if (cut.wood && !(yield* p.fetch("wood", cut.wood))) return false;
    const ok = p.send({ type: "path", tiles: cut.tiles, on: true }).every((e) => e.type !== "refused");
    if (!ok) this.refused.add(cut.what);
    this.cuts = this.cuts.filter((c) => c !== cut);
    return ok;
  }
}

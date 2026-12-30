/**
 * The road to a place far from the streets (a field, a camp, a mine), traced as a street of the city: two tiles wide,
 * with the curves of the land and round the water, a node at the end of each section, from where the city can go on.
 * The same tools as the roads to the patches (../streets/roads.ts, which only the plan of the quarters reaches: it lays
 * them for a quarter of a patch, not for one building). Where the land has no way without a step too high, it is
 * traced on a smoothed relief, and the path rule digs and fills under it as under the streets (../grade.ts). Pure.
 */
import { sight } from "../../land/fog.ts";
import { sideSteps } from "../../roads/works.ts";
import { Field } from "../../streets/field.ts";
import { LENGTH, Network, WAY_LINKS } from "../../streets/network.ts";
import { type Box, within } from "../../streets/plots.ts";
import { SQUARE } from "../../streets/route.ts";
import { far, keyOf, type Tile } from "../../streets/tiles.ts";
import type { Hands } from "../act/hands.ts";
import { EWSN } from "../../../core/sides.ts";

/** A way shorter than this stays a small path. */
export const SHORT = 16;
/** Streets of the city the road is tried from, ends by the building, and more sections when one has no way. */
const ROOTS = 3, ENDS = 4, MORE = 2;
/** The relief the road is traced on: as it is, else smoothed this many tiles around, to be flattened under the road. */
const SMOOTH = [0, 4];

export interface CountryAsk {
  /** The free tiles beside the building: the road ends on one. */
  starts: Tile[];
  /** The streets it may leave. */
  goal: ReadonlySet<string>;
  /** The tiles under the buildings, and the land the quarters keep. */
  taken: ReadonlySet<string>;
  boxes: Box[];
  /** The tiles kept for the quarters that grow: round them first, as round their land. */
  saved: ReadonlySet<string>;
  centre: Tile;
  bridge: boolean;
}

/** The tiles of the road, its line first as the grading reads it; null: no way for a street. */
export function countryRoad(p: Hands, ask: CountryAsk): Tile[] | null {
  // round the land of the quarters when it can, across it when it must
  for (const smooth of SMOOTH) {
    for (const boxes of ask.boxes.length ? [ask.boxes, []] : [[]]) {
      const road = trace(p, boxes.length ? { ...ask, taken: new Set([...ask.taken, ...ask.saved]) } : ask, boxes, smooth);
      if (road) return road;
    }
  }
  return null;
}

function trace(p: Hands, { starts, goal, taken, centre, bridge }: CountryAsk, boxes: Box[], smooth: number): Tile[] | null {
  const { s, rules, world } = p, land = world.view.growLand!(s), seen = sight(s, rules);
  const net = new Network({
    hall: [centre],
    paths: new Set(Object.keys(s.paths)),
    ground: {
      level: smooth ? smoothed(land.level, world.water, smooth) : land.level,
      ...(bridge ? { water: (x: number, y: number) => seen(x, y) && world.water(x, y) } : {}),
      free: (x, y) => !taken.has(keyOf(x, y)) && !boxes.some((b) => within(b, x, y)) && seen(x, y) && !world.water(x, y) &&
        world.view.amount?.(x, y) === undefined,
    },
  });
  if (!starts.length) return null;
  const mid = { x: starts.reduce((n, t) => n + t.x, 0) / starts.length, y: starts.reduce((n, t) => n + t.y, 0) / starts.length };
  const ends = starts.flatMap((t) => SQUARE.map(([dx, dy]) => ({ x: t.x - dx, y: t.y - dy })))
    .filter((t) => SQUARE.every(([dx, dy]) => net.land.free(t.x + dx, t.y + dy)));
  if (!ends.length) return null;
  const { nodes } = net.graph, reach = Math.ceil(far(mid, centre)) + 40, shut = new Set<number>();
  const onStreet = (t: Tile) => SQUARE.some(([dx, dy]) => goal.has(keyOf(Math.round(t.x) - dx, Math.round(t.y) - dy)));
  const seeds = nodes.flatMap((n, i) => n.links.length < WAY_LINKS && onStreet(n) ? [i] : []);
  for (let tries = 0; tries < ROOTS; tries++) {
    const field = new Field(net, seeds.filter((i) => !shut.has(i)), reach), to = field.goal(mid, 0, 14);
    if (!to) return null;
    const { root, line } = field.way(to.at);
    for (const end of [...ends].sort((a, b) => far(a, to.at) - far(b, to.at)).slice(0, ENDS)) {
      if (!lay(net, root, [...line, end], bridge)) continue;
      const tiles = net.streets.flatMap((x) => x.tiles), fresh = new Map(tiles.map((t) => [keyOf(t.x, t.y), t]));
      for (const k of fresh.keys()) if (s.paths[k] || taken.has(k)) fresh.delete(k);
      if (joins(starts, fresh, goal)) {
        const road = ordered(p, net, fresh);
        // never a road the path rule would refuse as a whole, nor a hollow to bridge where no bridge may be
        const grade = world.view.grade?.("earth", road, s);
        if (!grade?.refused && (bridge || !grade?.bridges.some((t) => !s.paths[keyOf(t.x, t.y)]))) return road;
      }
      net.remove(new Set(nodes.flatMap((_, i) => i >= net.old ? [i] : [])));
    }
    shut.add(root);
  }
  return null;
}

/** The mean level of the dry land around each tile: a cliff becomes a slope. */
function smoothed(level: (x: number, y: number) => number, water: (x: number, y: number) => boolean, r: number) {
  const known = new Map<string, number>();
  return (x: number, y: number): number => {
    const k = keyOf(x, y);
    let v = known.get(k);
    if (v === undefined) {
      let sum = 0, n = 0;
      for (let dx = -r; dx <= r; dx += 2) for (let dy = -r; dy <= r; dy += 2) if (!water(x + dx, y + dy)) sum += level(x + dx, y + dy), n++;
      known.set(k, v = n ? sum / n : level(x, y));
    }
    return v;
  };
}

/** The line of the sections in one chain first, then what makes it wide: what the grading levels, and its sides. */
function ordered({ s }: Hands, net: Network, fresh: ReadonlyMap<string, Tile>): Tile[] {
  const chain: Tile[] = [], at = new Map<string, number>();
  const put = (t: Tile) => {
    const k = keyOf(t.x, t.y), was = at.get(k);
    // back on itself: the loop is cut off
    if (was !== undefined) for (const q of chain.splice(was + 1)) at.delete(keyOf(q.x, q.y));
    else at.set(k, chain.push(t) - 1);
  };
  for (const t of net.streets.flatMap((x) => x.line)) {
    for (let q = chain.at(-1); q && far(q, t) > 1.5; q = chain.at(-1)) put({ x: q.x + Math.sign(t.x - q.x), y: q.y + Math.sign(t.y - q.y) });
    put(t);
  }
  const line = sideSteps(chain).filter((t) => s.paths[keyOf(t.x, t.y)] || fresh.has(keyOf(t.x, t.y)));
  return [...new Map([...line, ...fresh.values()].map((t) => [keyOf(t.x, t.y), t])).values()];
}

/** Lays the sections from node `root` along `line`, each to a good place near it; false: no way, nothing is laid. */
function lay(net: Network, root: number, line: Tile[], bridge: boolean): boolean {
  const { nodes } = net.graph, all = [nodes[root], ...line], end = line[line.length - 1];
  const long = all.reduce((n, t, i) => n + (i ? far(t, all[i - 1]) : 0), 0), n = Math.max(1, Math.round(long / LENGTH));
  for (let more = 0; more <= MORE; more++) {
    const first = nodes.length, count = n + more;
    let from = root;
    for (let k = 1; k <= count && from >= 0; k++) {
      const want = k < count ? along(all, long * k / count) : end, here = nodes[from];
      const good = k < count ? net.land.spot(want, net.land.soft(Math.round(here.x), Math.round(here.y))) : null;
      from = [good, want].reduce((id, t) => id >= 0 || !t ? id : net.sprout(from, t, bridge), -1);
    }
    if (from >= 0) return true;
    net.remove(new Set(nodes.flatMap((_, i) => i >= first ? [i] : [])));
  }
  return false;
}

/** The place on a line `left` tiles from its start. */
function along(line: Tile[], left: number): Tile {
  for (let i = 1; i < line.length; i++) {
    const d = far(line[i], line[i - 1]);
    if (left <= d && d) return { x: Math.round(line[i - 1].x + (line[i].x - line[i - 1].x) * left / d), y: Math.round(line[i - 1].y + (line[i].y - line[i - 1].y) * left / d) };
    left -= d;
  }
  return line[line.length - 1];
}

/** Do the new tiles lead from the building to a street? */
function joins(starts: Tile[], fresh: ReadonlyMap<string, Tile>, goal: ReadonlySet<string>): boolean {
  const list = starts.filter((t) => fresh.has(keyOf(t.x, t.y))), seen = new Set(list.map((t) => keyOf(t.x, t.y)));
  for (const t of list) {
    for (const [dx, dy] of EWSN) {
      const x = t.x + dx, y = t.y + dy, k = keyOf(x, y);
      if (goal.has(k)) return true;
      if (fresh.has(k) && !seen.has(k)) seen.add(k), list.push({ x, y });
    }
  }
  return false;
}

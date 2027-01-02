/** The levels of the ground once the ways are laid; on uneven land a way that cannot be level is narrowed, or goes round. Pure. */
import { halves } from "../../../../../game/quarters/heights.ts";
import { Fixed, type Levels } from "./earth.ts";
import { around, hash, key, spot } from "../researchTiles.ts";
import type { Site } from "../site.ts";
import type { Ways } from "./ways.ts";

/** A draw of its own for this tile. */
export const pick = (site: Site, k: string, n: number) => hash(site.ask.seed, ...spot(k), n);

/** The ground of every tile: what is fixed, and between it as near the land as whole levels go. */
function levels({ ask, kept, roads, earth }: Site, { closed, way, fixed, out }: Ways): Levels {
  const tiles = new Set([...kept.map(([x, y]) => key(x, y)), ...closed.map((c) => key(c.x, c.y)), ...way.keys()]);
  const held = new Fixed(ask.reach);
  for (const [k, v] of fixed.all) if (tiles.has(k)) held.set(k, v);
  // the way in meets the road it comes to
  const road = tiles.has(out) && around(out).filter((k) => roads.has(k)).map((k) => earth.at(...spot(k))).find((v) => v !== undefined);
  if (typeof road === "number") {
    const want = [0, 1, -1, -2].map((d) => road + d).find((v) => earth.holds(held, out, v));
    if (want !== undefined && !held.all.has(out)) held.set(out, want);
  }
  return earth.lay(tiles, held.all, halves(new Set(way.keys())));
}
/** The tiles the walk from the gate comes to, over the ways, the covered walk, the ways through and the court crossed. */
function walked({ lane, big, stamps, cellsOf, side }: Site, { way, roofs, through }: Ways): () => Set<string> {
  const court0 = stamps.filter((s) => s === side && big).flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y)));
  return () => {
    const on = new Set([...lane].slice(0, 1)), walk = new Set([...way.keys(), ...roofs.keys(), ...through, ...court0]);
    for (const k of on) for (const n of around(k)) if (walk.has(n)) on.add(n);
    return on;
  };
}
/** How many of the goals the walk comes to. */
const reached = (ways: Ways, walk: () => Set<string>) => {
  const on = walk();
  return ways.goals.filter((g) => g.doors.some((d) => on.has(d))).length;
};

/** The eight tiles about one, one after the other round it. */
const ROUND = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
/** Do the walked tiles beside this one hang together about it: then nothing is cut off without it. */
function holdsWithout({ way, roofs, through }: Ways, k: string): boolean {
  const [x, y] = spot(k), on = ROUND.map(([a, b]) => { const n = key(x + a, y + b); return way.has(n) || roofs.has(n) || through.has(n); });
  const sides = [0, 2, 4, 6].filter((i) => on[i]), seen = new Set(sides.slice(0, 1));
  for (const i of seen) for (const j of [(i + 1) % 8, (i + 7) % 8]) if (on[j]) seen.add(j);
  return sides.every((i) => seen.has(i));
}
/** Where the two halves of a way cannot be level, it is one tile wide. */
function narrowWays(site: Site, ways: Ways, walk: () => Set<string>, ground: Levels): Levels {
  const { lane } = site, { way, fixed, out, inner, closed } = ways, doors = new Set(ways.goals.flatMap((g) => g.doors));
  /** Takes a tile of the way off, unless something needs it. */
  const narrow = (k: string): boolean => {
    if (fixed.all.has(k) || lane.has(k) || k === out) return false;
    if (site.big || doors.has(k) || !holdsWithout(ways, k)) {
      const was = way.get(k)!, all = reached(ways, walk);
      way.delete(k);
      if (reached(ways, walk) < all) return way.set(k, was), false;
    } else way.delete(k);
    return inner.delete(k), closed.push({ x: spot(k)[0], y: spot(k)[1], name: "Grass", turn: Math.floor(4 * pick(site, k, 33)) }), true;
  };
  // each tile that goes moves the ground about it: looked at again
  let gone = true;
  for (let again = 0; again < 4 && gone; again++) {
    if (again) ground = levels(site, ways);
    gone = false;
    for (const pair of halves(new Set(way.keys()))) {
      if (ground.get(pair[0]) === ground.get(pair[1]) || !pair.every((k) => way.has(k))) continue;
      // one of the two, else one of those beside them
      const beside = pair.flatMap((k) => around(k).filter((n) => way.has(n) && !pair.includes(n) && around(n).some((m) => way.has(m) && !pair.includes(m) && around(m).some((q) => q !== k && pair.includes(q)))));
      if ([...pair, ...beside].some(narrow)) gone = true;
    }
  }
  return gone ? levels(site, ways) : ground;
}
/** Lays the shortest way, never over `gone`, to each door the way from the gate no longer comes to. */
function mend(ways: Ways, walk: () => Set<string>, gone: string): void {
  const { goals, from, full, way } = ways;
  for (const g of goals) {
    const on = walk();
    if (!g.doors.length || g.doors.some((d) => on.has(d))) continue;
    const back = new Map([...on].map((k) => [k, ""]));
    for (const k of back.keys()) for (const n of around(k)) if (!back.has(n) && n !== gone && from.has(n) && !full.has(n)) back.set(n, k);
    const door = g.doors.find((d) => back.has(d));
    for (let k = door ?? ""; k && !on.has(k); k = back.get(k)!) if (!way.has(k)) way.set(k, g.age);
  }
}
/** Where neither half can go, the way goes round: a tile is given up, what it cuts off is reached another way. */
function goRound(site: Site, ways: Ways, walk: () => Set<string>, ground: Levels): Levels {
  const { lane } = site, { way, fixed, out, inner, closed } = ways;
  const uneven = () => halves(new Set(way.keys())).filter(([a, b]) => ground.get(a) !== ground.get(b));
  const all = reached(ways, walk);
  for (let again = 0, gone = true; again < 4 && gone; again++) {
    gone = false;
    const bad = uneven();
    for (const k of bad.flat()) {
      if (fixed.all.has(k) || lane.has(k) || k === out || !way.has(k)) continue;
      const was = new Map(way), before = ground;
      way.delete(k), mend(ways, walk, k);
      // the tile given up is grass, and has its level like the others
      closed.push({ x: spot(k)[0], y: spot(k)[1], name: "Grass", turn: Math.floor(4 * pick(site, k, 33)) });
      ground = levels(site, ways);
      if (reached(ways, walk) < all || uneven().length >= bad.length) {
        way.clear();
        for (const [t, a] of was) way.set(t, a);
        ground = before, closed.pop();
        continue;
      }
      // what was planted or grass gives way to the new tiles
      for (let i = closed.length - 2; i >= 0; i--) if (/^(Grass|Grove|Plants)/.test(closed[i].name) && way.has(key(closed[i].x, closed[i].y))) closed.splice(i, 1);
      for (const t of way.keys()) inner.add(t);
      inner.delete(k);
      gone = true;
      break;
    }
  }
  return ground;
}
/** The levels of the ground, the ways changed where they must. */
export function settle(site: Site, ways: Ways): Levels {
  const ground = levels(site, ways);
  if (site.earth.flat) return ground;
  const walk = walked(site, ways);
  return goRound(site, ways, walk, narrowWays(site, ways, walk, ground));
}

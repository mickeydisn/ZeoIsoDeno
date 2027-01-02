/**
 * The way that joins a quarter to the city: the dry one, or the one over the water when that costs less. Both are
 * counted in seconds at the prices of the game: the wood of the bridge and of the street (paved later, one plank path
 * a tile), gathered by hand, and one walk there and back of each person of the quarter. Laying takes no time.
 * A quarter joined already but far round (beside the road of a mine, over the river) gets its bridge all the same.
 */
import { builtTiles } from "../../sites/built.ts";
import { courtTiles, pathLevels } from "../../people/courts.ts";
import { bridgeLimit, speedOf } from "../../research/effects.ts";
import { revealed } from "../../land/fog.ts";
import type { Field, Grid } from "../../roads/field.ts";
import { bridgeCost } from "../../roads/paths.ts";
import { quarterOfPlaced } from "../../quarters/bonus.ts";
import { routeStreet, SQUARE, streetTiles } from "../../streets/route.ts";
import { Terrain } from "../../streets/terrain.ts";
import { keyOf } from "../../streets/tiles.ts";
import type { Placed, Point } from "../../types.ts";
import type { Hands } from "./hands.ts";
import type { Steps } from "./steps.ts";
import { SHORT } from "../place/countryRoad.ts";
import { doorsOf, fieldFrom, gridOf } from "../place/walkGrid.ts";

type Way = { tiles: Point[]; wet: number };
/** Tiles round the camp that are the heart of the city. */
const HEART = 8;
/** A way to the heart this many times the line, and this many tiles more, goes round. */
export const ROUND = 3, WIDELY = 100;
/** The bridge of a way that goes round: one end of street in each square of CELL, FARTHEST apart, TRIES drawn at most. */
const CELL = 5, FARTHEST = 45, TRIES = 30, FORK = 9, SHORTER = 0.6;

/** The grid of the ways once `tiles` are laid. */
function gridWith(p: Hands, tiles: Point[]): Grid {
  const paths = { ...p.s.paths, ...Object.fromEntries(tiles.map((t) => [keyOf(t.x, t.y), true as const])) };
  return gridOf(p, paths, courtTiles(p.s, () => pathLevels(p.s, p.world.view)));
}

/** The paths of the heart of the city. */
const heartOf = (p: Hands, g: Grid) => [...g.id].flatMap(([k, i]) => p.s.paths[k] && Math.hypot(g.x[i] - p.land.camp.x, g.y[i] - p.land.camp.y) <= HEART ? [i] : []);

/** Length of the walk from the camp to the quarter once `tiles` are laid. */
function walk(p: Hands, q: Placed, tiles: Point[]): number {
  const g = gridWith(p, tiles), doors = doorsOf(g, q);
  if (!doors.length) return Infinity;
  const f = fieldFrom(g, doors);
  return Math.min(Infinity, ...heartOf(p, g).filter((i) => f.rank[i] >= 0).map((i) => f.len[i]));
}

/**
 * For a quarter joined by a way far round: a street over the water from a path near it to a path near the heart, as
 * the short cuts are drawn (shortcuts.ts), but across the boxes of the quarters, and round the tiles taken for their
 * medium size; only when no street passes beside them, over some of them. Null: its way is fine, or no bridge the rules allow.
 */
function overRound(p: Hands, q: Placed): Way | null {
  const { s, rules, world } = p, camp = p.land.camp, straight = Math.hypot(q.x - camp.x, q.y - camp.y);
  const was = walk(p, q, []);
  if (was === Infinity || was < ROUND * straight || was - straight < WIDELY) return null;
  const g = gridWith(p, []), doors = doorsOf(g, q), heart = heartOf(p, g);
  const near = fieldFrom(g, doors), city = fieldFrom(g, heart);
  // the ends on each side, the closest first
  const ends = (f: Field) => {
    const best = new Map<string, number>();
    for (const [k, i] of g.id) {
      if (!s.paths[k] || s.bridges[k] || f.rank[i] < 0 || f.len[i] > SHORTER * was) continue;
      const cell = `${Math.floor(g.x[i] / CELL)},${Math.floor(g.y[i] / CELL)}`, other = best.get(cell);
      if (other === undefined || f.len[i] < f.len[other]) best.set(cell, i);
    }
    return [...best.values()];
  };
  const there = ends(city), pairs = ends(near).flatMap((u) => there.flatMap((v) => {
    const line = Math.hypot(g.x[u] - g.x[v], g.y[u] - g.y[v]), long = near.len[u] + line + city.len[v];
    return line <= FARTHEST && long <= SHORTER * was ? [{ u, v, long }] : [];
  })).sort((a, b) => a.long - b.long);
  const ground = world.view.growLand!(s), built = builtTiles(s.placed), taken = p.land.reserved();
  const free = (x: number, y: number) => !built.has(keyOf(x, y)) && revealed(s, rules, x, y) && world.view.amount?.(x, y) === undefined && !ground.kept?.(x, y);
  const land = new Terrain({ free, level: ground.level, water: world.water }, camp);
  // a quarter cut off from the city is worse than a corner of the land kept for another
  for (const over of [false, true]) {
    let tries = 0;
    for (const { u, v } of pairs) {
      const a = { x: g.x[u], y: g.y[u] }, b = { x: g.x[v], y: g.y[v] };
      // over the water only: a dry short cut is for the review
      if (!Array.from({ length: FARTHEST }, (_, i) => i / FARTHEST).some((t) => world.water(Math.round(a.x + (b.x - a.x) * t), Math.round(a.y + (b.y - a.y) * t)))) continue;
      if (tries++ >= TRIES) break;
      const open = (x: number, y: number) => {
        const k = keyOf(x, y);
        if (s.paths[k]) return !built.has(k);
        return land.free(x, y) && (over || !taken.has(k) || Math.min(Math.hypot(x - a.x, y - a.y), Math.hypot(x - b.x, y - b.y)) <= FORK);
      };
      const corner = (t: Point) =>
        SQUARE.map(([dx, dy]) => ({ x: t.x - dx, y: t.y - dy })).filter((c) => SQUARE.every(([dx, dy]) => open(c.x + dx, c.y + dy)))[0];
      const start = corner(a), goal = corner(b), line = start && goal && routeStreet(start, goal, land, { open, bridge: true });
      if (!line) continue;
      const tiles = streetTiles(line).filter((t) => !s.paths[keyOf(t.x, t.y)] && !built.has(keyOf(t.x, t.y)));
      const wet = p.land.spans(tiles);
      if (wet && wet <= bridgeLimit(s, rules) && walk(p, q, tiles) <= SHORTER * was) return { tiles, wet };
    }
  }
  return null;
}

/** What a way costs the city, in seconds of its people. */
function seconds(p: Hands, q: Placed, way: Way, plank: number): number {
  const { s, rules } = p, { settings } = rules, speed = speedOf(s, rules);
  // the quickest wood of the land, by hand
  const wood = Math.min(...rules.harvest.filter((h) => h.gives?.id === "wood").map((h) => h.hits * settings.gestureSeconds / h.gives!.n));
  const long = walk(p, q, way.tiles), over = way.wet * plank, street = (way.tiles.length - way.wet) * (settings.pathKinds.planks?.n ?? 0);
  const people = Math.max(1, s.citizens.filter((z) => [z.home, z.job].some((id) => id !== null && quarterOfPlaced(s, s.placed.find((x) => x.id === id))?.id === q.id)).length);
  return (over + street) * wood + people * 2 * long / speed;
}

/**
 * Lays the street of a quarter when it is longer than `least` tiles. Gives why nothing was laid though a street is
 * wanted, else null.
 */
export function* joinQuarter(p: Hands, q: Placed, least = 0): Steps<string | null> {
  const { s, rules } = p, round = p.land.linked(q) && bridgeCost(s, rules) !== undefined ? overRound(p, q) : null;
  // a long road is long to trace: the game goes on between the two ways and after them
  const fits = (way: Way | null) => !!way && way.wet <= bridgeLimit(s, rules), straight = p.land.link(q);
  // (a way over hollows too long to bridge is none: the rules refuse it each time)
  const dry = fits(straight) ? straight : null;
  if (straight && straight.tiles.length >= SHORT) yield 1;
  const over = p.land.link(q, true);
  if (over && over.tiles.length >= SHORT) yield 1;
  const plank = bridgeCost(s, rules) ?? rules.unlocks.find((u) => u.effects.bridge !== undefined)?.effects.bridge ?? 0;
  let way = round ?? dry;
  if (over?.wet && fits(over) && (!dry || seconds(p, q, over, plank) < seconds(p, q, dry, plank))) way = over;
  if (!way) return over ? `quartier ${q.id} : ${over.wet === Infinity ? "relief trop raide pour une rue" : `eau ou creux trop large pour un pont (${over.wet} cases)`}` : null;
  if (way.tiles.length <= least) return null;
  if (!p.startFits(q, way.tiles)) return `quartier ${q.id} : la rue prendrait la place de son départ, elle attend`;
  if (way.wet) {
    // no long way round meanwhile: the city waits for its bridge
    const round = dry && dry !== way ? ` au lieu de ${dry.tiles.length} cases de rue à sec` : "";
    if (bridgeCost(s, rules) === undefined) return `quartier ${q.id} : attend la recherche du pont${round}`;
    const wood = way.wet * plank;
    if (p.lacks([{ id: "wood", n: wood }]) || !(yield* p.fetch("wood", wood))) return `quartier ${q.id} : manque de bois pour son pont (${wood})${round}`;
  }
  const no = p.send({ type: "path", tiles: way.tiles, on: true }).find((e) => e.type === "refused");
  return no?.type === "refused" ? `quartier ${q.id} : rue refusée (${no.reason})` : null;
}

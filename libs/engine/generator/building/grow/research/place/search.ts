/**
 * What every search for a place uses: the ground a house goes on to, the ground still open, what a place costs by what is
 * about it and by its way, and the cheapest one that shuts nothing in. Pure.
 */
import { slimHouseEnds, slimHouses } from "../standing/slim.ts";
import { around, key, SIDES, type Spot, spot } from "../researchTiles.ts";
import { neededFor } from "../ground/streets.ts";
import type { Site } from "../site.ts";
import { allReached, reached, standIn, stepsFrom } from "../standing/stand.ts";
import { bodyDoors, slimCells } from "../standing/standing.ts";
import { FAR, type Found, HEART, type House, NEAR, PULL, type Shaped, type Stamp, TRIES } from "../types.ts";

/** Before each head, two tiles nothing is built on: it is seen, and a way comes to it. */
export const beforeHeads = (site: Site, { tiles, doors }: Shaped): string[] => doors.filter((d) => !d.slim).flatMap(({ front }) => around(front).flatMap((h, d) => /Head1$/.test(tiles.get(h)?.name ?? "") && tiles.get(h)!.turn === (d + 2) % 4 ? [front, ...(site.tight ? [] : [around(front)[(d + 2) % 4]])] : []));
/** Its length, but for the heads. */
export const sizeOfHouse = (house: House) => house.cells.size - house.heads.size;
/** The ground a house that is not finished goes on to: past its gables, and beside its middle for a wing. */
export function growthOf(house: House): Set<string> {
  const out = new Set<string>();
  if (sizeOfHouse(house) >= house.plan.cells) return out;
  const strip = (c: string, d: number, from: number) => {
    const [x, y] = spot(c), [i, j] = SIDES[d], [a, b] = SIDES[(d + 1) % 4];
    for (let n = from; n < from + 6; n++) for (let m = -2; m <= 2; m++) out.add(key(x + n * i + m * a, y + n * j + m * b));
  };
  for (const c of house.cells) {
    const on = around(c).flatMap((t, d) => house.cells.has(t) ? [d] : []);
    if (on.length === 1 && !house.heads.has(c)) strip(c, (on[0] + 2) % 4, 1);
  }
  if (house.shape === "I" && house.plan.by.includes("T")) {
    const row = [...house.cells].filter((c) => !house.heads.has(c)).map(spot).sort((a, b) => a[0] - b[0] || a[1] - b[1]), mid = row[Math.floor(row.length / 2)], d = spot([...house.cells][0])[0] === spot([...house.cells][1])[0] ? 1 : 0;
    for (const side of [d, d + 2]) strip(key(...mid), side, 2);
  }
  return out;
}
const growths = new WeakMap<House, ReadonlySet<string>>();
/** `growthOf` for a house of `standIn`, worked out once. */
export function groundOf(house: House): ReadonlySet<string> {
  const known = growths.get(house) ?? growthOf(house);
  return growths.set(house, known), known;
}
/** The ground the slim houses go on to, past their ends. */
export function slimGrowth(own: readonly Stamp[]): string[] {
  return slimHouses(slimCells(own)).flatMap((house) => slimHouseEnds(house).flatMap((e) => e.cells.flatMap((c) => {
    const [x, y] = spot(c), [i, j] = SIDES[e.side];
    return [1, 2, 3, 4].map((n) => key(x + n * i, y + n * j));
  })));
}
/** The rectangle of all that stands: what makes it larger costs. */
export function bounds(site: Site, full: ReadonlyMap<string, string>) {
  const { ring, ask } = site;
  const xs = [...full.keys(), ...ring.keys()].map(spot), box = [Math.min(...xs.map((c) => c[0])), Math.min(...xs.map((c) => c[1])), Math.max(...xs.map((c) => c[0])), Math.max(...xs.map((c) => c[1]))], area = (box[2] - box[0] + 1) * (box[3] - box[1] + 1);
  const larger = (cells: readonly Spot[]) => {
    // (about a heart of its own, what widens the whole is what is wanted)
    if (ask.heart) return 0;
    const w = [Math.min(box[0], ...cells.map((p) => p.x)), Math.min(box[1], ...cells.map((p) => p.y)), Math.max(box[2], ...cells.map((p) => p.x)), Math.max(box[3], ...cells.map((p) => p.y))];
    return ((w[2] - w[0] + 1) * (w[3] - w[1] + 1) - area) * 0.02;
  };
  return { box, larger };
}
/**
 * What stands beside a tile, corners too (but the small things); null: the tile itself is taken. `kept`: nothing is built
 * there; `v`: nor nearer to the gate than this.
 */
export function openGround(site: Site, full: ReadonlyMap<string, string>, things: ReadonlySet<string>, kept: ReadonlySet<string>, v: number, allow?: ReadonlySet<string>): (t: string) => readonly string[] | null {
  const { free, wide, ring, lane, reserved, local, before, inAvenue } = site;
  const known = new Map<string, string[] | null>();
  return (t) => {
    let by = known.get(t);
    if (by !== undefined) return by;
    const [x, y] = spot(t), p = { x, y };
    by = null;
    if ((free(x, y) || allow?.has(t)) && !full.has(t) && !wide.has(t) && !ring.has(t) && !lane.has(t) && !kept.has(t) && !reserved.has(t) && local(p).v >= v && !(before && inAvenue(p))) {
      by = [];
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const r = key(x + i, y + j); if (full.has(r) && !things.has(r)) by.push(r); }
    }
    return known.set(t, by), by;
  };
}
/** The ground looked at for a place: about what stands, farther is never worth it. */
export const search = ({ ask }: Site, box: readonly number[]) => (ask.heart ? [...ask.heart, ...ask.heart] : box).map((v, i) => Math.max(-ask.reach, Math.min(ask.reach, v + (i < 2 ? -1 : 1) * (ask.heart ? HEART : NEAR))));
/** What a building of this height whose middle is `c` costs by where it is: toward the flag, near the court, low toward the camera and tall behind. */
export function whereCost({ local, MID, court, flag }: Site, c: Spot, tall: number): number {
  const l = local(c), u = Math.abs(l.u - MID.x), v = Math.abs(l.v - MID.y);
  const pull = flag ? PULL * (Math.hypot(c.x - flag.x, c.y - flag.y) - Math.hypot(court.x - flag.x, court.y - flag.y)) : 0;
  return pull + Math.max(u, v) * 0.7 + (u + v) * 0.12 + tall * ((court.x - c.x) + (court.y - c.y)) * 0.075;
}
/** One way a place may lie from its first tile: where its middle is from there, give or take `off` tiles, and the least it costs besides `whereCost`. */
export interface Lie {
  x: number;
  y: number;
  off?: number;
  least: number;
}
/** Where a search has still to look, by the least a place there can cost: `rows[n]` from `low + n * ROW` on. `find` adds those there are to what was found. */
export interface Later {
  low: number;
  rows: number[][];
  find(n: number): void;
}
const ROW = 0.5;
/** The tiles from one corner to the other, each with every way to lie there; `find` is given the tile and which way. `half`: only the light (0) or the dark (1) tiles, as on a chessboard. */
export function laterOf(site: Site, [x0, y0, x1, y1]: readonly number[], tall: number, lies: readonly Lie[], find: (x: number, y: number, lie: number) => void, half?: number): Later {
  const slope = (site.flag ? PULL : 0) + 0.7 + (0.12 + tall * 0.075) * Math.SQRT2, w = x1 - x0 + 1, all = Math.max(0, w * (y1 - y0 + 1) * lies.length), least = new Float64Array(all);
  let low = Infinity;
  for (let n = 0; n < all; n++) {
    const { x, y, off = 0, least: more } = lies[n % lies.length], tile = Math.floor(n / lies.length);
    if (half !== undefined && ((x0 + tile % w + y0 + Math.floor(tile / w)) & 1) !== half) {
      least[n] = Infinity;
      continue;
    }
    least[n] = whereCost(site, { x: x0 + tile % w + x, y: y0 + Math.floor(tile / w) + y }, tall) - off * slope + more - 1e-6;
    if (least[n] < low) low = least[n];
  }
  const rows: number[][] = [];
  for (let n = 0; n < all; n++) if (least[n] < Infinity) (rows[Math.floor((least[n] - low) / ROW)] ??= []).push(n);
  return { low, rows, find: (n) => { const tile = Math.floor(n / lies.length); find(x0 + tile % w, y0 + Math.floor(tile / w), n % lies.length); } };
}
/** The cheapest of what was found and of what is `later`, given a half of the tiles; where the places are many (`manners.sparse`) one half is enough, unless none of it will do. */
export function cheapestOf(site: Site, found: Found[], more: (s: Stamp) => number | null, later: (half?: number) => Later | undefined): Stamp | null {
  if (!site.manners.sparse) return cheapest(site, found, more, later());
  const first = cheapest(site, found, more, later(0));
  return first ?? (found.length = 0, cheapest(site, found, more, later(1)));
}
/**
 * The first of these places, the cheapest first, that shuts nothing in. `more`: what a place costs besides, worked out only
 * when its turn comes; null: it cannot be. `later`: looked at from the most promising tile on, and no farther than a
 * better place could be: a large quarter costs no more than a small one.
 */
export function cheapest(site: Site, found: Found[], more: (s: Stamp) => number | null, later?: Later): Stamp | null {
  found.sort((a, b) => a.cost - b.cost);
  const known: Found[] = [], rows = later?.rows ?? [];
  for (let i = 0, next = 0, tries = 0; (i < found.length || known.length || next < rows.length) && tries < TRIES;) {
    const best = known.reduce<Found | null>((a, b) => a && a.cost <= b.cost ? a : b, null);
    if (next < rows.length && later!.low + next * ROW <= Math.min(best?.cost ?? Infinity, found[i]?.cost ?? Infinity)) {
      found.splice(0, i), i = 0;
      for (const n of rows[next++] ?? []) later!.find(n);
      found.sort((a, b) => a.cost - b.cost);
      continue;
    }
    if (best && (i >= found.length || best.cost <= found[i].cost)) {
      if (tries++, allReached(site, [best.s])) return best.s;
      // something is shut in already, whatever is added: no other place will do
      if (tries === 1 && !allReached(site)) return null;
      known.splice(known.indexOf(best), 1);
      continue;
    }
    const { s, cost } = found[i++], over = more(s);
    if (over !== null) known.push({ s, cost: cost + over });
  }
  return null;
}
/** What a door costs for the way to it: nothing within the allowance of the size the quarter has. Null: past that of its full size. */
export function wayRoom(site: Site): ((doors: readonly string[]) => number | null) | null {
  const { ask, names, streets, ring, lane, stamps, hasDoor, doorsOf, wide, reserved } = site;
  if (!ask.ways) return null;
  const ground = reached(site);
  if (!ground) return null;
  const laid = (ask.from?.closed ?? []).filter((c) => names[c[2]].startsWith("Ground")).map((c) => key(c[0], c[1])).filter((k) => ground.has(k));
  // of streets and walks only what leads to the doors counts: the walks that close loops give way
  const must = streets && neededFor(new Set(laid), [...ring.keys(), ...lane], [...stamps.flatMap((s) => hasDoor(s) ? doorsOf(s).slice(0, 2) : []), ...(bodyDoors(site, standIn(site).shape, ground, standIn(site).fixed.copy()) ?? []).map((d) => d.door)]);
  const used = laid.filter((k) => !ring.has(k) && !lane.has(k) && !wide.has(k) && (!must || (must.has(k) && !reserved.has(k)))).length, steps = stepsFrom([...ring.keys(), ...lane, ...wide.keys(), ...laid], ground), { now, most } = ask.ways;
  return (doors) => {
    const more = Math.min(...doors.map((d) => steps.get(d) ?? Infinity));
    if (more === Infinity) return 0; // `allReached` says whether somebody can come
    return more > FAR && used + more > most ? null : Math.max(0, used + more - now) * 0.5 * (more > 2 ? 1 : 0);
  };
}

/** Where one more piece of a field stands. Pure. */
import { slimHouses } from "./slim.ts";
import { around, hash, key, type Spot } from "./researchTiles.ts";
import { beforeHeads, bounds, cheapest, openGround, search, slimGrowth } from "./search.ts";
import type { Site } from "./site.ts";
import { passed, pins, shapeOf, slimCells, solids, thingCells } from "./standing.ts";
import { CROWD, type Found, PULL, type Stamp } from "./types.ts";

/** The sides of these cells against what stands, the small things apart. */
function shared(cells: readonly Spot[], full: ReadonlyMap<string, string>, things: ReadonlySet<string>): number {
  const own = new Set(cells.map((p) => key(p.x, p.y)));
  return cells.flatMap((p) => around(key(p.x, p.y))).filter((b) => !own.has(b) && full.has(b) && !things.has(b) && b !== "0,0").length;
}
/** The best place of one more piece of a field: against what stands, or with a tile free all round (`alone`). */
export function placeField(site: Site, kind: string, n: number, group: readonly Stamp[], alone: boolean): Stamp | null {
  const { KINDS, ask, stamps, cellsOf, doorsOf, hasDoor, before, MID, court, flag, local, middle, earth } = site;
  const full = solids(site), standing = shapeOf(site, stamps);
  const things = thingCells(site);
  const kept = new Set([...passed(standing), ...beforeHeads(site, standing), ...standing.doors.filter((d) => d.slim).map((d) => d.front), ...stamps.flatMap((s) => hasDoor(s) ? doorsOf(s).slice(0, 2) : [])]);
  // a field keeps a tile off the slim houses, but for the one of its sower
  const apart = new Set(slimHouses(slimCells(standing.own.filter(site.isSlim))).filter((h) => !h.some((c) => c.kind === KINDS[kind].with)).flatMap((h) => h.map((c) => key(c.x, c.y)))), later = new Set(slimGrowth(standing.own.filter(site.isSlim)));
  const { box, larger } = bounds(site, full), found: Found[] = [], beside = openGround(site, full, things, kept, before ? -Infinity : 1);
  // what it is grown for, else the first piece of its order
  const hosts = stamps.filter((s) => s.kind === KINDS[kind].beside), close = new Set([...hosts, ...stamps.filter((s) => s.kind === kind)].flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y))));
  const [x0, y0, x1, y1] = search(site, box);
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const s: Stamp = { kind, x, y, turn: 0, look: "Lone", up: 0 }, cells = cellsOf(s), rim = new Set<string>();
      if (!cells.every((p) => { const by = beside(key(p.x, p.y)); by?.forEach((r) => rim.add(r)); return by; })) continue;
      if ([...rim].some((r) => apart.has(r))) continue;
      const walls = shared(cells, full, things);
      if (alone ? rim.size : !walls) continue;
      const c = middle(s), l = local(c), far = Math.max(Math.abs(l.u - MID.x), Math.abs(l.v - MID.y));
      let cost = larger(cells) + (alone ? 3 : 2) * hash(ask.seed, x, y, n, 93) + far * (alone ? 0.2 : 0.5);
      if (flag) cost += PULL * (Math.hypot(c.x - flag.x, c.y - flag.y) - Math.hypot(court.x - flag.x, court.y - flag.y));
      if (cells.some((p) => later.has(key(p.x, p.y)))) cost += CROWD;
      // not too far from what it is grown for
      if (hosts.length) cost += 0.25 * Math.min(...hosts.map((h) => Math.hypot(middle(h).x - c.x, middle(h).y - c.y)));
      if (!alone) cost -= Math.min(walls, 3) * 0.7 + (cells.some((p) => around(key(p.x, p.y)).some((b) => close.has(b))) ? 2.5 : 0);
      // never one whole square after another: the outline stays broken
      else if (group.some((o) => Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) < 5)) cost += 2;
      found.push({ s, cost });
    }
  }
  const room = earth.room(pins(site));
  return cheapest(site, found, (s) => {
    const best = room.best(cellsOf(s), []);
    if (!best) return null;
    s.up = best.up;
    return best.cost;
  });
}

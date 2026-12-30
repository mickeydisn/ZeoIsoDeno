/** Where one more unit of a house two tiles wide stands (slim.ts). Pure. */
import { slimEnds, slimFault, slimHouseEnds, slimHouses, slimMates, slimMoves, slimShape } from "../standing/slim.ts";
import { around, hash, key, spot } from "../researchTiles.ts";
import { beforeHeads, bounds, cheapest, groundOf, openGround, search, slimGrowth, wayRoom } from "./search.ts";
import type { Site } from "../site.ts";
import { standIn } from "../standing/stand.ts";
import { passed, slimCells, thingCells } from "../standing/standing.ts";
import { BENDS, CROWD, type Found, PULL, SLIM_PLANS, type Stamp } from "../types.ts";

/** Weighs a unit with these cells: `at`, the house it goes on; `bend`: round a bend; `way`: which of `SQUARES` a house of its own is. */
type Weigh = (added: string[], at?: number, bend?: boolean, way?: number) => void;
/** A house of its own, its end to the north, the east, the south, the west. */
const SQUARES = [[[0, 0], [1, 0], [0, 1], [1, 1]], [[1, 0], [1, 1], [0, 0], [0, 1]], [[0, 1], [1, 1], [0, 0], [1, 0]], [[0, 0], [0, 1], [1, 0], [1, 1]]] as const;

/**
 * One more unit of a slim house (slim.ts), the first of these that has room: two rows more at the end its trade already
 * has, straight or round a bend; an end of a house held by one other trade of its roof, two rows, else one; a house of
 * its own, two by two. A house holds `SLIM_UNITS` units of a trade at most (slimFault). A unit that comes with a field
 * (`against`) stands against it.
 */
export function placeSlim(site: Site, kind: string, n: number, against?: ReadonlySet<string>): Stamp | null {
  const { KINDS, ask, family, stamps, cellsOf, doorsOf, hasDoor, before, MID, court, flag, local, deck } = site;
  const k = KINDS[kind], { full, shape: standing, houses, room } = standIn(site), own = standing.own.filter(site.isSlim), built = slimHouses(slimCells(own));
  const things = thingCells(site);
  const kept = new Set([...passed(standing), ...beforeHeads(site, standing), ...stamps.flatMap((s) => hasDoor(s) ? doorsOf(s).slice(0, 2) : [])]);
  const halls = houses.map(groundOf);
  const { box, larger } = bounds(site, full), beside = openGround(site, full, things, kept, before ? -Infinity : 1);
  const fields = new Set(stamps.filter(site.isField).flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y))));
  const sows = (kind: string) => Object.values(KINDS).some((o) => o.how === "field" && o.with === kind);
  const later = built.map((house) => new Set(slimGrowth([...new Set(house.map((c) => own[c.unit]))])));
  const spread = wayRoom(site);
  // a house of its own, two by two, is the same wherever it stands: the ground past its ends, from its first tile
  const onward = SQUARES.map((square) => {
    const [[x0, y0]] = square;
    return slimGrowth([{ cells: square.map(([x, y]) => ({ x, y })) } as unknown as Stamp]).map(spot).map(([x, y]) => [x - x0, y - y0] as const);
  });
  /** The best of the places weighed by `look`. */
  const best = (look: (weigh: Weigh) => void): Stamp | null => {
    const found: Found[] = [], ups = new Map<Stamp, number>();
    look((added, at, bend, way = 0) => {
      if (added.some((t) => !beside(t))) return;
      const house = at === undefined ? [] : built[at], old = new Set(house.map((c) => key(c.x, c.y))), wet = sows(kind) || house.some((c) => sows(c.kind));
      // one tile free all round, but for the field of a sower
      if (added.some((t) => beside(t)!.some((r) => !old.has(r) && !(wet && fields.has(r))))) return;
      if (against && !added.some((t) => around(t).some((b) => against.has(b)))) return;
      const points = added.map(spot).map(([x, y]) => ({ x, y })), whole = [...house, ...points.map((p) => ({ ...p, kind, unit: own.length }))];
      if (at !== undefined && slimFault(whole)) return;
      // the habit of the trade, else the plan of the house; a long straight one turns in the end
      const plan = SLIM_PLANS[((at ?? built.length) + Math.floor(deck * SLIM_PLANS.length)) % SLIM_PLANS.length];
      const want = k.habit ?? (plan === "I" && house.length >= 12 ? "L" : plan);
      const set = new Set(at === undefined ? [] : whole.map((c) => key(c.x, c.y))), side = at === undefined ? way : slimEnds(set).find((e) => e.cells.includes(added[0]) && e.cells.includes(added[1]))?.side;
      if (side === undefined) return;
      const c = { x: points.reduce((a, p) => a + p.x, 0) / points.length, y: points.reduce((a, p) => a + p.y, 0) / points.length };
      const l = local(c), far = Math.max(Math.abs(l.u - MID.x), Math.abs(l.v - MID.y));
      let cost = 0.35 * hash(ask.seed, points[0].x, points[0].y, n, side) + larger(points) + far * 0.7 + (Math.abs(l.u - MID.x) + Math.abs(l.v - MID.y)) * 0.12;
      if (flag) cost += PULL * (Math.hypot(c.x - flag.x, c.y - flag.y) - Math.hypot(court.x - flag.x, court.y - flag.y));
      // low toward the camera, tall behind; its open corner toward the camera
      cost += k.tall * ((court.x - c.x) + (court.y - c.y)) * 0.075 + (side === 2 ? 1.5 : side ? 0.6 : 0);
      if (later.some((g, i) => i !== at && added.some((t) => g.has(t)))) cost += CROWD;
      // nor on the ground a hall goes on to
      if (halls.some((g) => added.some((t) => g.has(t)))) cost += CROWD;
      if (at !== undefined) {
        // toward the shape of its plan
        const was = slimShape(old), next = slimShape(set);
        if (next !== was) cost += BENDS[next] <= BENDS[want] ? -8 : 4;
        else if (BENDS[was] < BENDS[want] && !bend && house.length >= 8) cost += 1.5;
      } else {
        // ground past its ends, to go on
        for (const [i, j] of onward[way]) if (beside(key(points[0].x + i, points[0].y + j))) cost -= 0.15;
      }
      const s: Stamp = { kind, x: points[0].x, y: points[0].y, turn: 0, look: "Lone", up: 0, cells: points };
      if (at !== undefined) ups.set(s, own[house[0].unit].up);
      found.push({ s, cost });
    });
    return cheapest(site, found, (s) => {
      const place = room.best(s.cells!, [], ups.get(s));
      if (!place) return null;
      s.up = place.up;
      if (!spread) return place.cost;
      const added = new Set(s.cells!.map((p) => key(p.x, p.y))), over = spread([...added].flatMap(around).filter((b) => !added.has(b) && !full.has(b)));
      return over === null ? null : place.cost + over;
    });
  };
  /** The houses that go on: at the end of its trade, else (`share`) at either end of a house of one other trade of its roof. */
  const grown = (share: boolean, rows: number) => best((weigh) => {
    built.forEach((house, at) => {
      const kinds = new Set(house.map((c) => c.kind)), has = kinds.has(kind);
      if (share ? has || kinds.size > 1 || !slimMates(family, kind).includes([...kinds][0]) : !has) return;
      const set = new Set(house.map((c) => key(c.x, c.y))), kindAt = new Map(house.map((c) => [key(c.x, c.y), c.kind])), [head, tail] = slimHouseEnds(house);
      // a house two by two goes on by any of its sides
      const ends = set.size === 4 ? slimEnds(set) : share ? [tail, head] : kinds.size > 1 ? [head, tail].filter((e) => kindAt.get(e.cells[0]) === kind) : [head];
      for (const end of ends) if (end) for (const m of slimMoves(set, end)) if (m.rows === rows) weigh(m.cells, at, m.bend);
    });
  });
  const [x0, y0, x1, y1] = search(site, box);
  const alone = () => best((weigh) => {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        if (!beside(key(x, y))) continue;
        SQUARES.forEach((square, way) => weigh(square.map(([i, j]) => key(x + i, y + j)), undefined, false, way));
      }
    }
  });
  return grown(false, 2) ?? grown(true, 2) ?? grown(true, 1) ?? alone();
}

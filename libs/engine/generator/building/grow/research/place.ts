/**
 * Where one more unit stands: `place` sends a kind to its way of standing (a piece onto its host, a house of halls, a slim
 * house, a field), else it is a whole building or a small thing, placed here. Pure.
 */
import { type How, howOf } from "./stands.ts";
import { LOOKS, type SiteKind } from "../families/researchKinds.ts";
import { around, hash, key, SIDES, type Spot, spot } from "./researchTiles.ts";
import { placeBody } from "./placeBody.ts";
import { placeField } from "./placeField.ts";
import { placeSlim } from "./placeSlim.ts";
import { beforeHeads, bounds, cheapest, growthOf, openGround, search, slimGrowth, wayRoom } from "./search.ts";
import type { Site } from "./site.ts";
import { housesOf, passed, pins, shapeOf, solids, thingCells } from "./standing.ts";
import { CROWD, type Found, LANE_U, PULL, type Stamp } from "./types.ts";

/** The best place of one more `kind`. */
export function place(site: Site, kind: string, n: number, group: readonly Stamp[] = [], against?: ReadonlySet<string>): Stamp | null {
  const k = site.KINDS[kind];
  return k.onto ? placeOnto(site, kind) : PLACERS[howOf(k)](site, kind, n, group, against);
}
type Placer = (site: Site, kind: string, n: number, group: readonly Stamp[], against?: ReadonlySet<string>) => Stamp | null;
/** The search of each way of standing. */
const PLACERS: Readonly<Record<How, Placer>> = {
  block: placeWhole,
  thing: placeWhole,
  side: placeWhole,
  hall: (site, kind, n) => placeBody(site, kind, n),
  slim: (site, kind, n, _, against) => placeSlim(site, kind, n, against),
  // the third piece of an order stands on its own, the others against something; the other way where there is no room
  field: (site, kind, n, group) => {
    const alone = group.length === 2;
    return placeField(site, kind, n, group, alone) ?? placeField(site, kind, n, group, !alone);
  },
};
/** A piece on the first of its hosts that has none of its kind. */
function placeOnto(site: Site, kind: string): Stamp | null {
  const { KINDS, stamps, cellsOf } = site;
  const { kind: on, at: [i, j] } = KINDS[kind].onto!;
  for (const h of stamps) {
    if (h.kind !== on) continue;
    const { x, y } = cellsOf(h)[i + j * KINDS[on].w];
    if (!stamps.some((s) => s.kind === kind && s.x === x && s.y === y)) return { kind, x, y, turn: h.turn, look: "Lone", up: h.up };
  }
  return null;
}

/** A whole building, or a small thing: its drawing turned any way, on its rectangle. */
function placeWhole(site: Site, kind: string, n: number, group: readonly Stamp[], against?: ReadonlySet<string>): Stamp | null {
  const { KINDS, ask, stamps, cellsOf, doorsOf, hasDoor, seat, shore, first, before, free, earth } = site;
  const k = KINDS[kind], full = solids(site), thing = k.how === "thing", standing = shapeOf(site, stamps);
  const things = thingCells(site);
  const kept = new Set([...passed(standing), ...beforeHeads(site, standing), ...standing.doors.filter((d) => thing || d.slim).map((d) => d.front), ...stamps.flatMap((s) => hasDoor(s) ? doorsOf(s).slice(0, 2) : [])]);
  const { box, larger } = bounds(site, full), same = stamps.filter((s) => s.kind === kind), look = LOOKS[(Math.floor(3 * hash(ask.seed, n, 9)) + group.length) % 3], found: Found[] = [];
  const all = thing ? [] : housesOf(site, standing), later = new Set([...all.flatMap((h) => [...growthOf(h)]), ...(thing ? [] : slimGrowth(standing.own.filter(site.isSlim)))]);
  const on = thing ? undefined : seat, wet = thing ? undefined : shore, beside = openGround(site, full, things, kept, thing ? first : before ? -Infinity : 1, on);
  // the deposit and the shore may lie past the ground looked at about what stands
  const far0 = [...on ?? [], ...wet ?? []].map(spot);
  const [x0, y0, x1, y1] = search(site, box).map((v, i) => i < 2 ? Math.max(-ask.reach, Math.min(v, ...far0.map((c) => c[i] - 3))) : Math.min(ask.reach, Math.max(v, ...far0.map((c) => c[i - 2] + 1))));
  const about: Surroundings = { k, n, group, full, things, same, later, larger };
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      if (beside(key(x, y))) for (let turn = 0; turn < 4; turn++) {
        const s: Stamp = { kind, x, y, turn, look: thing ? look : "Lone", up: 0 }, cells = cellsOf(s);
        const rim = new Set<string>();
        if (!cells.every((p) => { const by = beside(key(p.x, p.y)); by?.forEach((r) => rim.add(r)); return by; })) continue;
        if (against && !cells.some((p) => around(key(p.x, p.y)).some((b) => against.has(b)))) continue;
        if (on && !cells.some((p) => on.has(key(p.x, p.y)))) continue;
        if (wet && !cells.some((p) => around(key(p.x, p.y)).some((b) => wet.has(b)))) continue;
        const cost = thing ? thingCost(site, about, s) : buildingCost(site, about, s, cells, rim);
        if (cost !== null) found.push({ s, cost });
      }
    }
  }
  const room = earth.room(pins(site)), spread = thing ? null : wayRoom(site);
  return cheapest(site, found, (s) => {
    const doors = doorsOf(s).slice(0, 2), best = room.best(cellsOf(s), hasDoor(s) ? doors.filter((k) => free(...spot(k))) : []);
    if (!best) return null;
    s.up = best.up;
    // the ways are free, but no longer than the size of the quarter allows
    // (a mine or a quay is worth a way longer than the quarter is allowed)
    const over = spread ? spread(doors) ?? (on || wet ? 0 : null) : 0;
    return over === null ? null : best.cost + over;
  });
}
/** What the places of one whole building are weighed against. */
interface Surroundings {
  k: SiteKind;
  n: number;
  group: readonly Stamp[];
  full: ReadonlyMap<string, string>;
  things: ReadonlySet<string>;
  same: readonly Stamp[];
  later: ReadonlySet<string>;
  larger: (cells: readonly Spot[]) => number;
}
/** What every place costs first: chance and the flag. */
function firstCost(site: Site, n: number, s: Stamp, thing: boolean) {
  const { ask, middle, local, MID, court, flag } = site, { x, y, turn } = s;
  const c = middle(s), l = local(c), far = Math.max(Math.abs(l.u - MID.x), Math.abs(l.v - MID.y));
  const [dx, dy] = SIDES[turn], facing = (court.x - c.x) * dx + (court.y - c.y) * dy, aside = Math.abs((court.x - c.x) * dy) + Math.abs((court.y - c.y) * dx);
  let cost = 0.35 * hash(ask.seed, x, y, n);
  if (flag) cost += PULL * (thing ? 0.3 : 1) * (Math.hypot(c.x - flag.x, c.y - flag.y) - Math.hypot(court.x - flag.x, court.y - flag.y));
  return { c, l, far, facing, aside, cost };
}
/** What a small thing costs here; null: it cannot stand there. */
function thingCost(site: Site, { n, group, full, things }: Surroundings, s: Stamp): number | null {
  const { ring, lane, wide, stamps, isThing } = site, { x, y, turn } = s;
  let { l, cost } = firstCost(site, n, s, true);
  // beside a way, in a gap no larger thing can use
  const by = around(key(x, y)), ways = by.filter((b) => ring.has(b) || lane.has(b) || wide.has(b)).length, walls = by.filter((b) => full.has(b)).length;
  if (!ways && !walls) return null;
  if (by.some((b) => things.has(b))) return null;
  // the others of its unit: a few tiles away, along the ways, never piled up
  if (group.length) {
    const apart = Math.min(...group.map((o) => Math.max(Math.abs(o.x - x), Math.abs(o.y - y))));
    if (apart < 3) return null;
    cost += 0.8 * Math.abs(apart - 4) + (ways ? 0 : 3);
  }
  cost += (ways ? 0 : 1.5) + (walls ? 0 : 2) + Math.abs(l.u) * 0.05 + (lane.has(by[turn]) || ring.has(by[turn]) ? 0 : 1) - (l.v < 2 && Math.abs(l.u - LANE_U) === 1 ? 2 : 0) + near(site, s, stamps.filter(isThing)) * 0.8;
  return cost;
}
/** What a building costs here; null: it cannot stand there. */
function buildingCost(site: Site, { k, n, same, later, larger }: Surroundings, s: Stamp, cells: readonly Spot[], rim: ReadonlySet<string>): number | null {
  const { MID, court, manners, KINDS, stamps, doorsOf, wide } = site, { turn } = s;
  let { c, l, far, facing, aside, cost } = firstCost(site, n, s, false);
  // one tile free all round
  if (rim.size) return null;
  cost += larger(cells) + far * 0.7 + (Math.abs(l.u - MID.x) + Math.abs(l.v - MID.y)) * 0.12;
  cost += (facing <= 0 ? 1.4 : aside > facing * 1.2 ? 0.8 : 0) + (turn === 1 || turn === 2 ? 1.6 : 0);
  // low toward the camera, tall behind
  cost += k.tall * ((court.x - c.x) + (court.y - c.y)) * 0.075;
  if (manners.apart) cost += manners.apart * crowded(site, s);
  if (manners.open && turn === 0 && k.gives === "work") cost += manners.open;
  // alike apart
  if (manners.loose && k.age === 1 && k.gives === "beds") cost += near(site, s, stamps.filter((o) => KINDS[o.kind]?.gives === "beds")) * 2.2 + (facing <= 0 ? 2 : 0);
  cost += near(site, s, same) * 1.2;
  if (cells.some((p) => later.has(key(p.x, p.y)))) cost += CROWD;
  // the houses line up along the ways of the little squares and the wide ones
  if (doorsOf(s).slice(0, 2).some((d) => wide.has(d))) cost -= 2.5;
  return cost;
}
/** Of the buildings that stand: 1 for each only one tile away, 0.6 for each near one right in line with this one. */
function crowded(site: Site, s: Stamp): number {
  const { cellsOf, stamps, isThing, isField } = site;
  const box = (o: Stamp) => { const c = cellsOf(o), xs = c.map((p) => p.x), ys = c.map((p) => p.y); return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; };
  const [a0, a1, b0, b1] = box(s);
  return stamps.filter((o) => o !== site.side && !isThing(o) && !isField(o)).reduce((n, o) => {
    const [x0, x1, y0, y1] = box(o), gap = Math.max(x0 - a1, a0 - x1, y0 - b1, b0 - y1) - 1;
    return n + (gap < 2 ? 1 : 0) + (gap < 4 && (x0 === a0 || y0 === b0) ? 0.6 : 0);
  }, 0);
}
/** 1: beside one of these, 0: far from all. */
function near({ middle }: Site, s: Stamp, all: readonly Stamp[]): number {
  const c = middle(s);
  return Math.max(0, ...all.map((o) => Math.max(0, 1 - Math.hypot(middle(o).x - c.x, middle(o).y - c.y) / 9)));
}

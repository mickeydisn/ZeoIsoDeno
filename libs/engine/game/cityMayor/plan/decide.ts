/**
 * What the mayor does next: the plan of the streets (../../streets) and of the quarters (wanted.ts, places.ts), read for the order
 * he has, or for the city he makes alone. The plan also names ends of paths to take off: the mayor never does. Pure.
 */
import { gravity, planStreets, type StreetPlan } from "../../streets/plan.ts";
import { streetTiles } from "../../streets/route.ts";
import type { PlannedStreet } from "../../streets/network.ts";
import { within } from "../../streets/plots.ts";
import { AROUND, far, keyOf, middleOf, type Tile } from "../../streets/tiles.ts";
import type { PathKind, Point } from "../../types/shared.ts";
import { chains, groups } from "./chains.ts";
import { PAVING } from "../day/free.ts";
import { groundOf, type PlanAsk, REACH } from "./ground.ts";
import { type City, placesFor } from "./places.ts";
import { landsOf } from "./town.ts";
import { patchesOf, wanted } from "./wanted.ts";
import { TUNE, useTune } from "../tune.ts";
import type { Section, Skipped } from "../types.ts";

/** The tiles of path about these ones, `reach` tiles each way. */
export function pathsNear(tiles: readonly Tile[], standing: ReadonlySet<string>, reach: number): Tile[] {
  const out: Tile[] = [], seen = new Set<string>();
  for (const t of tiles) for (let x = t.x - reach; x <= t.x + reach; x++) for (let y = t.y - reach; y <= t.y + reach; y++) {
    const k = keyOf(x, y);
    if (standing.has(k) && !seen.has(k)) seen.add(k), out.push({ x, y });
  }
  return out;
}

/** The tiles of path one can walk to from the totem; none touches it: from those that pass near. */
function joinedTo(hall: readonly Tile[], standing: ReadonlySet<string>): Set<string> {
  const seen = new Set<string>();
  const spread = (list: Tile[]) => {
    for (const t of list) for (const [dx, dy] of AROUND.slice(0, 4)) {
      const n = { x: t.x + dx, y: t.y + dy }, k = keyOf(n.x, n.y);
      if (standing.has(k) && !seen.has(k)) seen.add(k), list.push(n);
    }
  };
  spread([...hall]);
  if (!seen.size) {
    const near = pathsNear(hall, standing, TUNE.playerPlan.seek);
    for (const t of near) seen.add(keyOf(t.x, t.y));
    spread(near);
  }
  return seen;
}

export const middle = (s: Section): Point => {
  if (s.quarter) return s.quarter;
  const tiles = s.roads.flat();
  return tiles[tiles.length >> 1];
};
const refused = (s: Section, skipped: readonly Skipped[]): boolean => {
  const m = middle(s);
  return skipped.some((k) => k.what === s.what && k.build === s.quarter?.build && Math.hypot(k.x - m.x, k.y - m.y) <= TUNE.playerPlan.same);
};

/** Sections of the same worth, the one he reaches first before the others. */
export function byNearness(list: Section[], at?: Point): Section[] {
  if (!at) return list;
  const away = (s: Section) => s.roads.reduce((d, road) => road.reduce((e, t) => Math.min(e, far(t, at)), d), Infinity);
  return list.map((s) => ({ s, d: away(s) })).sort((a, b) => a.d - b.d).map(({ s }) => s);
}

/** What he may do now, the best first; nothing: the order cannot be done, or the city has all he can give it. */
export function choose(ask: PlanAsk, skipped: readonly Skipped[] = [], plans = new Map<string, StreetPlan>()): Section[] {
  useTune(ask.tune);
  const tune = TUNE.playerPlan, kinds = new Map(ask.paths), standing = new Set(kinds.keys()), raw = groundOf(ask.land), lands = landsOf(ask);
  const patches = patchesOf(ask, raw.water, REACH);
  // a plan is long to draw: `plans` keeps those of this city, for who asks it several things at once
  const planOn = (name: string, free: (x: number, y: number) => boolean) => {
    const key = `${name} ${ask.needs.map((n) => n.key).join()}`, plan = plans.get(key) ?? planStreets({
      seed: ask.seed, hall: ask.hall, ...(ask.pull ? { pull: ask.pull } : {}), paths: standing, buildings: ask.buildings, more: tune.ahead, patches, ground: { ...raw, free },
    });
    plans.set(key, plan);
    return plan;
  };
  // a street keeps a tile away from what is built: only the last tiles to a door touch it
  const edge = new Set(ask.buildings.flatMap((cells) => cells.flatMap((c) => AROUND.map(([dx, dy]) => keyOf(c.x + dx, c.y + dy)))));
  const apart = (x: number, y: number) => raw.free(x, y) && !edge.has(keyOf(x, y));
  // the land of a quarter is for its growth
  const plan = planOn("kept", (x, y) => apart(x, y) && !lands.some((b) => within(b, x, y)));
  const joined = joinedTo(ask.hall, standing), city: City = { ask, plan, ground: raw, joined, worth: gravity(middleOf(ask.hall), ask.pull), ...(patches ? { patches } : {}) };
  const lacks = (tiles: readonly Tile[]) => tiles.filter((t) => !standing.has(keyOf(t.x, t.y)) && !raw.ore(t.x, t.y));
  const good = (list: Section[]) => list.filter((s) => (s.quarter || s.roads.length) && !refused(s, skipped)).slice(0, tune.choice);
  const place = good([{ what: "place", path: PAVING, roads: chains(lacks(plan.place)), width: 1 }]);
  // the place round the totem first: all the streets start there
  if (place.length) return place;
  // from a street that stands; with a pylon, the one that leads nearest to it first
  const touches = ({ tiles }: PlannedStreet) => tiles.some((t) => joined.has(keyOf(t.x, t.y)) || AROUND.some(([dx, dy]) => joined.has(keyOf(t.x + dx, t.y + dy))));
  const { pull } = ask, short = ({ line }: PlannedStreet) => pull ? Math.min(far(line[0], pull), far(line.at(-1)!, pull)) : 0;
  const from = (list: PlannedStreet[]) => good(list.filter(touches).sort((a, b) => short(a) - short(b)).map((s) => ({ what: "street", path: PAVING, roads: offOre(s.line, raw.ore), width: 2 })));
  // the quarters shut all the ends: over the land they have not grown on yet
  const streets = () => orElse(from(plan.streets), () => lands.length ? from(planOn("apart", apart).streets) : []);
  // at last, against what is built: the city is shut in
  const squeezed = () => ask.buildings.length ? from(planOn("raw", raw.free).streets) : [];
  const quarter = (build: string, tight = false): Section[] => {
    for (const shut = new Set<number>();;) {
      const { sections, road } = placesFor(build, city, tight, shut);
      if (road === undefined) return good(sections);
      const list = from(plan.streets.filter((s) => s.road === road));
      if (list.length) return list;
      // no street that stands leads to it yet
      shut.add(road);
    }
  };
  // the one street beside which this quarter has its place, near and short; else none: a street for nothing closes a void (the pickers go on toward their trees)
  const leading = (build: string): Section[] => {
    const list = plan.streets.filter((s) => s.road === undefined && touches(s)).sort((a, b) => city.worth(middleOf(a.line)) - city.worth(middleOf(b.line))).slice(0, tune.tried).flatMap((s) => {
      const fresh = lacks(s.tiles), place = fresh.length ? [false, true].flatMap((tight) => placesFor(build, city, tight, undefined, s.tiles).sections)[0]?.quarter : undefined;
      return place ? [{ s, value: city.worth(place) + tune.tile * fresh.length }] : [];
    });
    return from(list.sort((a, b) => a.value - b.value).map(({ s }) => s));
  };
  // the way to a door goes up to its building: planned without the tile kept, when one has no street
  const doors = () => {
    const alone = ask.buildings.some((cells) => !cells.some((c) => AROUND.some(([dx, dy]) => joined.has(keyOf(c.x + dx, c.y + dy)))));
    return mends(alone ? { ...plan, spurs: planOn("raw", raw.free).spurs } : plan, kinds, lacks, good, ask.at);
  };
  const { want } = ask;
  if (want.do === "extend") return orElse(streets(), squeezed);
  if (want.do === "mend") return doors();
  if (want.do === "quarter") {
    // a compact city takes a smaller plot before it lays a street
    if (ask.compact) return orElse(orElse(quarter(want.build), () => quarter(want.build, true)), () => leading(want.build));
    // no plot of its full size is left along the streets: one more street when it stays as near as the smaller plots are
    const small = (): Section[] => {
      const list = quarter(want.build, true), most = list[0]?.quarter ? city.worth(list[0].quarter) : Infinity;
      return orElse(list.length ? from(plan.streets.filter(({ line }) => city.worth(line.at(-1)!) <= most)) : [], () => list);
    };
    return orElse(orElse(quarter(want.build), small), () => orElse(streets(), squeezed));
  }
  if (want.do !== "auto") return [];
  const mend = doors();
  if (mend.length) return mend;
  const any = (tight = false) => wanted(ask).reduce<Section[]>((list, build) => list.length ? list : quarter(build, tight), []);
  const roomy = ask.quarters.length < tune.each * (plan.old - 1) ? any() : [];
  return orElse(orElse(orElse(roomy, streets), () => any()), () => orElse(any(true), squeezed));
}
/** The line of a street up to the first seam: it stops beside it. */
function offOre(line: readonly Tile[], ore: (x: number, y: number) => boolean): Point[][] {
  const end = line.findIndex((t) => streetTiles([t]).some((q) => ore(q.x, q.y))), kept = (end < 0 ? line : line.slice(0, end)).map(({ x, y }) => ({ x, y }));
  return kept.length >= TUNE.playerPlan.short ? [kept] : [];
}
const orElse = (list: Section[], other: () => Section[]): Section[] => list.length ? list : other();

/** The old paths made two wide, of what they are made of, and a street to the buildings that have none. */
function mends(plan: StreetPlan, kinds: ReadonlyMap<string, unknown>, lacks: (tiles: readonly Tile[]) => Tile[], good: (list: Section[]) => Section[], at?: Point): Section[] {
  const beside = (tiles: readonly Tile[]): PathKind => {
    for (const t of tiles) for (const [dx, dy] of AROUND) {
      const v = kinds.get(keyOf(t.x + dx, t.y + dy));
      if (v) return v === true ? "planks" : v as PathKind;
    }
    return PAVING;
  };
  return good([
    ...byNearness(groups(lacks(plan.widen), TUNE.playerPlan.widen, TUNE.playerPlan.near).map((tiles): Section => ({ what: "widen", path: beside(tiles), roads: chains(tiles), width: 1 })), at),
    ...byNearness(plan.spurs.map((tiles): Section => ({ what: "spur", path: PAVING, roads: chains(lacks(tiles)), width: 1 })), at),
  ]);
}

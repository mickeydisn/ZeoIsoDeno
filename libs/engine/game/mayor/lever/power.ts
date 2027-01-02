/**
 * The mayor and the current (current/CURRENT.md), one rule: his generators give at least what his quarters ask and
 * the next one will, and every quarter is on the one network of the city, by lines above the streets.
 */
import { currentNets, needOf } from "../../current/current.ts";
import type { CurrentNet } from "../../current/network.ts";
import { WIRE_MOST, wiresClosed, wireSteps, wireWay } from "../../current/wires.ts";
import { nextKey, xyOf } from "../../mono/net.ts";
import type { Side } from "../../mono/types.ts";
import { tileKey } from "../../roads/graph.ts";
import { isBelt } from "../../roads/roads.ts";
import type { Placed, Point } from "../../types.ts";
import type { Act } from "../act/option.ts";
import { makersOf } from "../know/forecast.ts";
import { walkSpan } from "../know/lodging.ts";
import type { Hands } from "../act/hands.ts";
import { done } from "../act/steps.ts";
import { asked, given, mainNet, needed, rated } from "../place/currents.ts";
import { allWays, chain, gatesOf, type Way } from "../place/gates.ts";

const buildOfWay = (p: Hands, w: Way) => p.def(w.kind.gives!.work!.build);

/**
 * The generators he can have, the best first: by night as by day, whose fuel the town has, of the latest age.
 */
function generators(p: Hands): Way[] {
  const ways = allWays(p.rules).filter((w) =>
    w.kind.gives?.work && rated(buildOfWay(p, w)) > 0 && gatesOf(p, w)
  );
  const fuelled = (w: Way) => {
    const fuel = buildOfWay(p, w).power!.fuel?.item;
    return !fuel || p.have(fuel) > 0 || (p.s.stats.produced[fuel] ?? 0) > 0;
  };
  const key = (w: Way) => {
    const b = buildOfWay(p, w);
    return [b.power!.sun ? 1 : 0, fuelled(w) ? 0 : 1, -b.age];
  };
  return ways.sort((a, b) =>
    key(a).map((n, i) => n - key(b)[i]).find((d) => d) ?? 0
  );
}

/** Where the network of the city is: a new quarter of generators goes beside it. */
function hub(p: Hands): Placed | undefined {
  const of = (q: Placed) => Math.hypot(q.x - p.land.camp.x, q.y - p.land.camp.y);
  return mainNet(p)?.quarters.map((id) => p.at(id)!).sort((a, b) => of(a) - of(b))[0];
}

/**
 * Where what a generator burns is: the mine or post that yields it, the nearest to the camp, else the storage that holds
 * most of it. Nothing for one that burns nothing. Carriers walk, lines lose nothing: it goes to its fuel.
 */
function fuelSeat(p: Hands, w: Way): Placed | undefined {
  const item = buildOfWay(p, w).power!.fuel?.item;
  if (!item) return;
  const here = (q: Placed) => q.built && !p.land.beyond(q);
  const of = (q: Placed) => Math.hypot(q.x - p.land.camp.x, q.y - p.land.camp.y);
  const held = (q: Placed) => q.store?.find((s) => s.id === item)?.n ?? 0;
  // (a mine before a hearth that only makes a little of it)
  const worse = (q: Placed) => p.def(q.build).extractor ? 0 : 1;
  const at = makersOf({ p }, item).filter(here).sort((a, b) => worse(a) - worse(b) || of(a) - of(b))[0] ??
    p.s.placed.filter((q) => here(q) && held(q) > 0).sort((a, b) => held(b) - held(a))[0];
  return at?.part ? p.at(at.part.of) : at;
}

const because = (p: Hands, w: Way, act: Act | null, first: boolean): Act | null =>
  act?.do === "pay"
    ? {
      ...act,
      because: `Ajoute une génératrice (${buildOfWay(p, w).name})`,
      // (quarters stand in the dark: nothing of its price is kept for another)
      ...(first ? { first: true as const } : {}),
    }
    : act;

const newQuarter = (w: Way, act: Act | null) =>
  act?.do === "pay" && act.sort === "quarter" && act.build === w.grow.id;

/** A new quarter for a generator goes by its fuel, one that burns nothing beside the network. */
const placed = (p: Hands, w: Way) => p.quarters.place(w.grow, undefined, fuelSeat(p, w) ?? hub(p));
const seated = (p: Hands, w: Way, act: Act | null): Act | null =>
  newQuarter(w, act) ? placed(p, w) : act;

/**
 * One more generator while they give less than is asked: the best one, its research and its goods first. While quarters
 * stand short and it cannot be paid now, a lesser one in the quarters that stand. A fuel-less one founds no quarter once
 * one that burns is known.
 */
function* more(p: Hands): Generator<Act | null> {
  const have = given(p), ways = generators(p), [best, ...others] = ways;
  p.quarters.powering = have < needed(p) ? best?.kind.gives!.work!.build : undefined;
  p.quarters.poweringAct = p.quarters.powering &&
    `${best.grow.id}.${best.kind.id}`;
  if (!best || !p.quarters.powering) return;
  const short = have < asked(p);
  const burns = ways.some((w) =>
    buildOfWay(p, w).power!.fuel && gatesOf(p, w)!.length === 0
  );
  const founds = (w: Way) => !!buildOfWay(p, w).power!.fuel || !burns;
  const mine = p.quarters.of(best.grow.id);
  // (of the quarters that stand, the one nearest to its fuel)
  let act = p.quarters.more([best], mine.length + 1, fuelSeat(p, best));
  act = founds(best) || !newQuarter(best, act) ? seated(p, best, act) : null;
  yield because(p, best, act, short);
  if (act?.do === "wait") return;
  // a level that may be long to pay: rather one more quarter, unless one is on its way
  if (
    act?.do === "pay" && act.sort === "level" && founds(best) &&
    mine.every((q) => q.built && p.quarters.units(q) > 0)
  ) {
    yield because(p, best, placed(p, best), short);
  }
  if (!short || (act?.do === "pay" && !p.lacks(act.cost))) return;
  for (const w of others) {
    const standing = p.quarters.of(w.grow.id);
    // before one that burns is known, as any other: a new quarter for it too
    if (!burns) {
      const act = p.quarters.more([w], standing.length + 1, fuelSeat(p, w));
      yield because(p, w, seated(p, w, act), false);
    } else {
      const seat = fuelSeat(p, w);
      const off = (q: Placed) => seat ? walkSpan(p, q, seat) : 0;
      for (const q of standing.sort((a, b) => off(a) - off(b))) {
        yield because(p, w, p.quarters.within(q, [w.kind.id]), false);
      }
    }
  }
}

const keyOf = (q: Placed) =>
  q.grow?.pylon && `${q.grow.pylon.x},${q.grow.pylon.y}`;

/** New tiles of a piece of line at least (or all that is left). */
const PIECE = 12;

/** The quarter whose line is under way: it is finished before another is begun. */
const UNDER = new WeakMap<Hands, number>();

/** Tiles of street at most to bring a road against a quarter that has none (only a corner of it may touch one). */
const REACH = 12;

/** Tiles of street at most to go round what was built on a road that carried a line. */
const ROUND = 40;

const isRoad = (p: Hands, k: string) =>
  !!p.s.paths[k] && !isBelt(p.s.paths[k]);

/** The shortest free tiles from these ones to a road of the city (`road`), `reach` at most. */
function toRoad(
  p: Hands,
  cells: readonly Point[],
  road = (k: string) => isRoad(p, k),
  reach = REACH,
): Point[] | null {
  const taken = new Set(
    p.s.placed.flatMap((x) => x.cells.map((c) => tileKey(c.x, c.y))),
  );
  const back = new Map<string, string | null>();
  let front: (string | null)[] = [null];
  const round = (k: string) =>
    ([0, 1, 2, 3] as Side[]).map((side) => nextKey(k, side));
  for (let i = 0; i < reach && front.length; i++) {
    const next: string[] = [];
    for (const from of front) {
      for (
        const k of from
          ? round(from)
          : cells.flatMap((c) => round(tileKey(c.x, c.y)))
      ) {
        const [x, y] = xyOf(k);
        if (back.has(k) || taken.has(k) || p.world.view.blocked!([{ x, y }])) {
          continue;
        }
        back.set(k, from);
        if (round(k).some(road)) {
          const way: Point[] = [];
          for (let t: string | null = k; t; t = back.get(t)!) {
            way.push({ x: xyOf(t)[0], y: xyOf(t)[1] });
          }
          return way;
        }
        next.push(k);
      }
    }
    front = next;
  }
  return null;
}

/** The roads joined to these tiles, them too. */
function joined(p: Hands, from: Iterable<string>): Set<string> {
  const out = new Set([...from].filter((k) => isRoad(p, k)));
  for (const k of out) {
    for (const side of [0, 1, 2, 3] as Side[]) {
      const n = nextKey(k, side);
      if (isRoad(p, n)) out.add(n);
    }
  }
  return out;
}

/**
 * The street that joins again the quarters whose road was cut from the one of the network (a quarter grew on it): no
 * line can reach them before.
 */
function* mend(
  p: Hands,
  net: CurrentNet,
  off: Placed[],
): Generator<Act | null> {
  const live = joined(p, [
    ...net.wires,
    ...net.track,
    ...net.quarters.flatMap((id) => keyOf(p.at(id)!) ?? []),
  ]);
  for (const q of off) {
    const at = keyOf(q);
    if (!at || live.has(at)) continue;
    const cut = [...joined(p, [at])].map((k) => ({ x: xyOf(k)[0], y: xyOf(k)[1] }));
    yield street(p, q, toRoad(p, cut, (k) => live.has(k), ROUND));
  }
}

/** The street a quarter lacks for its line. */
function street(p: Hands, q: Placed, tiles = toRoad(p, q.cells)): Act | null {
  return tiles && {
    do: "pay",
    sort: "street",
    what: `rue pour la ligne q${q.id}`,
    // (said, not done by hand: it must not wait for his hands)
    order: true,
    cost: [],
    because: `Trace la rue de ${p.def(q.build).name} pour sa ligne électrique`,
    run: () =>
      done(
        p.send({ type: "path", tiles, on: true }).every((e) =>
          e.type !== "refused"
        ),
      ),
  };
}

/**
 * The way to lay next: from the live side (wires, pylons and track of the network of the city) to the quarter apart
 * that asks the fewest new tiles, or to the one whose line is under way.
 */
function nearest(p: Hands, net: CurrentNet, off: Placed[]) {
  const nets = currentNets(p.s, p.rules), goals = new Map<string, Placed>();
  const wired = new Set<string>();
  for (const q of off) {
    const at = keyOf(q);
    if (!at) continue;
    wired.add(at);
    const own = nets.find((n) => n.quarters.includes(q.id));
    for (const k of [at, ...own?.wires ?? [], ...own?.track ?? []]) {
      goals.set(k, q);
    }
  }
  const from = new Set([
    ...net.wires,
    ...net.track,
    ...net.quarters.flatMap((id) => keyOf(p.at(id)!) ?? []),
  ]);
  const search = (to: Map<string, Placed>) => {
    const way = wireWay(p.s, p.rules, from, new Set(to.keys()));
    if (!way) return null;
    const end = way[way.length - 1];
    // (a pylon on the road tile of a pylon of the network: a wire to the next tile joins both)
    if (way.length === 1) {
      const next = ([0, 1, 2, 3] as Side[]).map((side) => nextKey(end, side))
        .find((k) => p.s.paths[k] && !isBelt(p.s.paths[k]));
      if (!next) return null;
      way.unshift(next);
    }
    return { q: to.get(end)!, way, wired };
  };
  const id = UNDER.get(p);
  const under = new Map([...goals].filter(([, q]) => q.id === id));
  return (under.size ? search(under) : null) ?? search(goals);
}

/** The next piece of line: as long as he can pay now (`PIECE` tiles at least), from the live side outwards. */
function line(p: Hands, net: CurrentNet, off: Placed[]): Act | null {
  const found = nearest(p, net, off);
  if (!found) return null;
  const { q, way, wired } = found, price = p.rules.settings.current!.line;
  // nothing to lay and yet apart: the others must not wait for it
  if (!wireSteps(p.s, way, wired).steps.length) return line(p, net, off.filter((x) => x !== q));
  const total = wireSteps(p.s, way, wired).fresh;
  /** The longest start of the way with `most` new tiles. */
  const piece = (most: number) => {
    let n = way.length, out = wireSteps(p.s, way, wired);
    while (n > 2 && (out.fresh > most || out.steps.length > WIRE_MOST)) {
      n -= Math.max(1, out.fresh - most, out.steps.length - WIRE_MOST);
      out = wireSteps(p.s, way.slice(0, n = Math.max(2, n)), wired);
    }
    return out;
  };
  const least = Math.min(PIECE, total);
  const cost = price.map((c) => ({ id: c.id, n: c.n * least }))
    .filter((c) => c.n > 0);
  // what lies in the bag and the reserves is paid from where he is: only else does it wait for his hands
  const here = cost.every((c) => p.held(c.id) + p.stored(c.id) >= c.n);
  return {
    do: "pay",
    sort: "street",
    what: `ligne q${q.id}`,
    cost,
    ...(here ? { order: true as const } : {}),
    because: `Tire une ligne électrique vers ${p.def(q.build).name}`,
    run: function* () {
      for (const c of here ? [] : cost) {
        if (!(yield* p.fetch(c.id, c.n))) return false;
      }
      // what else he holds beside what the orders wait for goes into the same piece
      const owed = p.quarters.owed();
      const most = Math.max(
        least,
        Math.min(
          WIRE_MOST,
          total,
          ...price.filter((c) => c.n > 0).map((c) =>
            Math.floor((p.have(c.id) - (owed.get(c.id) ?? 0)) / c.n)
          ),
        ),
      );
      UNDER.set(p, q.id);
      const lay = (n: number) =>
        p.send({ type: "wire", op: "lay", steps: piece(n).steps }).every((e) =>
          e.type !== "refused"
        );
      // (what he has may lie out of reach of the payment: the least piece then)
      return lay(most) || lay(least);
    },
  };
}

/** The quarters that ask or give current and are not on the network of the city get their line. */
function* join(p: Hands): Generator<Act | null> {
  const net = mainNet(p);
  if (!net) return;
  const on = new Set(net.quarters),
    givers = new Set(
      p.s.placed.flatMap((x) =>
        x.part && rated(p.def(x.build)) ? [x.part.of] : []
      ),
    );
  const off = p.s.placed.filter((q) =>
    q.built && !q.part && q.grow?.grown.length && !on.has(q.id) &&
    (needOf(p.rules, q) > 0 || givers.has(q.id)) && !p.land.beyond(q)
  );
  if (!off.length) return;
  if (wiresClosed(p.s, p.rules)) {
    const gates = chain(p, p.rules.settings.current!.needs);
    if (gates?.length) yield { do: "study", gates };
    return;
  }
  // (the quarter of the generators too: with no road against it, nothing goes out of it)
  for (const id of net.quarters) {
    if (givers.has(id) && !keyOf(p.at(id)!)) yield street(p, p.at(id)!);
  }
  yield line(p, net, off);
  yield* mend(p, net, off);
  for (const q of off) if (!keyOf(q)) yield street(p, q);
}

/** What can be done now for the current: a line first, it costs little and feeds at once. */
export function* power(p: Hands): Generator<Act | null> {
  const set = p.rules.settings.current;
  if (!set || p.s.age < set.from) return;
  yield* join(p);
  yield* more(p);
}

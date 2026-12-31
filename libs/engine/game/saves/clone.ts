/**
 * The copy of a state that a `tick` works on. `structuredClone` of the whole state was three quarters
 * of the time of a step, and most of the state (the path tiles, the routes, the cells of a building)
 * is never changed by time. So a tick copies only what time changes and shares the rest:
 *
 *   - shared as they are: `history`, `paths`, `bridges`, `world`, `player`, `cells` of a building, `route` of a citizen,
 *     the cut plants (`harvested`, `hits`: thousands in an old village, copied by `mine` (cutPlants.ts) before the first change),
 *     the entries of the statistics log and the counters of the flow view (they are replaced, never changed);
 *   - copied one level deep: the lists and records that time adds to or removes from;
 *   - copied with their content: what time changes inside (the stock of a building, the pieces a citizen carries, the craft queue).
 *
 * The rule that makes this safe: the code that runs in a tick never changes a shared thing in place, it
 * replaces it. `clone_test.ts` plays a long game both ways and compares them, and checks that the state it was
 * given is not touched. A field this file does not know is copied whole, so a new field is safe by default.
 */
import type { Citizen, GameState, Placed } from "../types.ts";

const stack = <T extends { id: string; n: number }>(l: T[]): T[] => l.map((x) => ({ ...x }));

/** A record of thousands of entries, key by key: half the time of a spread. */
export function byKey<T extends object>(from: T): T {
  const to = {} as T;
  for (const k in from) to[k] = from[k];
  return to;
}

function placed(p: Placed): Placed {
  const q: Placed = { ...p, store: stack(p.store), input: stack(p.input) };
  if (p.by) q.by = stack(p.by);
  if (p.due) q.due = stack(p.due);
  if (p.rise) q.rise = { ...p.rise, due: stack(p.rise.due), got: stack(p.rise.got) };
  if (p.conf) q.conf = structuredClone(p.conf);
  // a trip that comes back gives its load piece by piece (trade/routes.ts)
  if (p.trade) q.trade = p.trade.map((r) => r.trips ? { ...r, trips: r.trips.map((t) => ({ ...t, load: stack(t.load) })) } : { ...r });
  // its cells and tiles are replaced, never changed in place; the order is filled as time passes
  if (p.part) q.part = { ...p.part };
  if (p.grow) q.grow = { ...p.grow, ...(p.grow.order ? { order: { ...p.grow.order, got: stack(p.grow.order.got) } } : {}), ...(p.grow.cut ? { cut: { ...p.grow.cut } } : {}) };
  return q;
}

function citizen(z: Citizen): Citizen {
  const q: Citizen = { ...z };
  if (z.carry) q.carry = { ...z.carry };
  if (z.trip) q.trip = { ...z.trip };
  if (z.target) q.target = { ...z.target };
  return q;
}

const KNOWN = new Set([
  "version", "world", "seed", "draws", "time", "age", "player", "inventory", "tools", "placed", "nextId", "harvested", "hits",
  "paths", "bridges", "citizens", "arrivalAt", "moveAt", "noFire", "queue", "research", "studies", "kept", "stats", "done", "unlocks", "lastGesture",
  "seen", "fedUntil", "lunches", "famine", "planet", "worlds", "flag", "traffic", "trips", "planted", "order", "offer", "ordersDone", "plansRefused",
  "belts", "wear", "robots",
  "home", "spots", "tradeRoads", "seen_areas", "found", "neighbours", "ageAt", "bestPerMin", "ended", "launch", "film",
  "mono", "mayor", "atlas", "history", "paint", "earth", "ramps", "decks", "canals", "banks", // replaced, never changed in place (grade.ts)
]);

export function cloneForTick(s: GameState): GameState {
  const out: GameState = {
    ...s,
    tools: [...s.tools],
    placed: s.placed.map(placed),
    citizens: s.citizens.map(citizen),
    queue: s.queue.map((j) => ({ ...j, paid: stack(j.paid), owed: stack(j.owed) })),
    ...(s.city ? { city: { ...s.city } } : {}),
    research: s.research ? { ...s.research, fed: { ...s.research.fed } } : null,
    studies: [...s.studies],
    stats: {
      produced: { ...s.stats.produced },
      consumed: { ...s.stats.consumed },
      crafted: { ...s.stats.crafted },
      ...(s.stats.traded ? { traded: { ...s.stats.traded } } : {}),
      recent: [...s.stats.recent],
    },
    done: [...s.done],
    unlocks: [...s.unlocks],
    seen: [...s.seen],
    // the bag is replaced by the functions of inventory.ts (they return a new one), never changed in place
  };
  if (s.kept) out.kept = structuredClone(s.kept);
  if (s.order) out.order = { ...s.order };
  if (s.offer) out.offer = [...s.offer];
  if (s.ordersDone) out.ordersDone = [...s.ordersDone];
  if (s.traffic) out.traffic = byKey(s.traffic);
  // `planted` is shared: the nurseries replace the whole list, they never change it (its index is kept, see nourriture.ts)
  if (s.trips) out.trips = [...s.trips];
  // machines: the lines of belt are replaced, never changed
  if (s.belts) out.belts = [...s.belts];
  if (s.wear) out.wear = { ...s.wear };
  // the trains move; track, signals and stations are replaced, never changed (their readings are cached on them)
  if (s.mono) out.mono = { ...s.mono, trains: structuredClone(s.mono.trains) };
  if (s.robots) out.robots = s.robots.map(citizen);
  if (s.mayor) out.mayor = mayorCopy(s.mayor);
  // World systems: these entries are replaced, never changed in place (towns and links are copied whole below)
  // a field added later and not listed here: copied whole, so it can never be shared by mistake
  for (const k of Object.keys(s)) if (!KNOWN.has(k)) (out as unknown as Record<string, unknown>)[k] = structuredClone((s as unknown as Record<string, unknown>)[k]);
  return out;
}

/** A deep copy of plain data (a state is saved as JSON: no object is in it twice), the keys in the same order: several times faster than `structuredClone`. */
export function deepCopy<T>(v: T): T {
  if (typeof v !== "object" || v === null) return v;
  if (Array.isArray(v)) return v.map(deepCopy) as T;
  const out = {} as T;
  for (const k in v) out[k] = deepCopy(v[k]);
  return out;
}

const NONE: never[] = [];

/** The mayor, what he knows shared: it is replaced (cityMayor/orders.ts), never changed by a step, and weighs more than all the rest of him. */
function mayorCopy(m: NonNullable<GameState["mayor"]>): NonNullable<GameState["mayor"]> {
  if (!m.mind) return structuredClone(m);
  const out: typeof m = structuredClone({ ...m, mind: undefined });
  out.mind = m.mind;
  return out;
}

/** Records that no hand action changes in place (every write replaces the record): shared with the state it starts from. */
const HAND_SHARED = ["earth", "paint", "ramps", "decks", "canals", "banks", "planted", "seen_areas", "film"] as const;
/** Records that some action changes in place, of plain values or tuples nothing changes in place: one level copied. */
const HAND_FLAT = ["paths", "bridges", "harvested", "hits", "traffic"] as const;

/**
 * The copy for an action done by hand: a deep copy of the state, but for the tiles of the buildings and the routes,
 * which are shared. The records of HAND_SHARED are shared too (no hand action changes them in place); those of
 * HAND_FLAT are copied one level deep (some action changes them in place). `reshare_test.ts` runs these actions on a frozen state.
 */
export function cloneForHand(s: GameState): GameState {
  const bare = (z: Citizen) => z.route ? { ...z, route: NONE } : z;
  const literal: Record<string, unknown> = {
    ...s,
    placed: s.placed.map((p) => ({ ...p, cells: NONE, ...(p.grow ? { grow: { ...p.grow, grown: NONE, closed: NONE } } : {}) })),
    citizens: s.citizens.map(bare),
    ...(s.robots ? { robots: s.robots.map(bare) } : {}),
    ...(s.mayor ? { mayor: undefined } : {}),
    ...(s.atlas ? { atlas: undefined } : {}),
    ...(s.history ? { history: undefined } : {}),
  };
  // the big records are set aside here, so that the copy does not walk them (their key keeps its place)
  for (const k of [...HAND_SHARED, ...HAND_FLAT]) if (k in s) literal[k] = undefined;
  const out = deepCopy(literal) as unknown as GameState;
  for (const k of HAND_SHARED) if (k in s) (out as unknown as Record<string, unknown>)[k] = s[k];
  for (const k of HAND_FLAT) if (s[k] !== undefined) (out as unknown as Record<string, unknown>)[k] = byKey(s[k] as object);
  if (s.mayor) out.mayor = mayorCopy(s.mayor);
  if (s.atlas) out.atlas = s.atlas;
  if (s.history) out.history = s.history;
  out.placed.forEach((q, i) => {
    const p = s.placed[i];
    q.cells = p.cells;
    if (q.grow) [q.grow.grown, q.grow.closed] = [p.grow!.grown, p.grow!.closed];
  });
  out.citizens.forEach((z, i) => z.route &&= s.citizens[i].route);
  out.robots?.forEach((z, i) => z.route &&= s.robots![i].route);
  return out;
}

/**
 * After the rocket: the game goes on, on other worlds. One world is played; the others wait frozen
 * inside the same save (`GameState.worlds`), each with its own clock, so coming back finds them as
 * they were.
 *
 *   rulesOn(rules, planet)  the rules as they are on that world (its ground, its builds, its goals)
 *   travel(c, to, cargo)    the player leaves, with a limited cargo taken from the reserves
 *   cargoFlight(c, to, cargo)  the pad sends pieces to a world already visited
 */
import type { Ctx } from "../ctx.ts";
import { padOf } from "../goals/ending.ts";
import { buildOf, nameOf } from "../rules/lookup.ts";
import { addTo, amountIn, amountOf, takeFrom } from "../goods/piles.ts";
import type { GameState, Placed, Rules, Stack, Why } from "../types.ts";

export const HOME = "home";

/** The world being played: "home", or the id of a planet. */
export const planetOf = (s: GameState): string => s.planet ?? HOME;

const BY_PLANET = new WeakMap<Rules, Map<string, Rules>>();
/** A filtered set of rules -> the whole one it was made from. */
const WHOLE = new WeakMap<Rules, Rules>();

/** `copy` holds the rules of one planet, taken from `whole`: the other planets are found again from it. */
export const copiedFrom = (copy: Rules, whole: Rules): void => void WHOLE.set(copy, whole);

/**
 * The rules on one world: its own builds and goals only, its own harvest rules first, no rain where
 * there is none. Rules without planets come back as they are. The page uses it too (objectives, menus).
 */
export function rulesOn(rules: Rules, planet = HOME): Rules {
  const whole = WHOLE.get(rules) ?? rules;
  if (!whole.planets?.length) return whole;
  let map = BY_PLANET.get(whole);
  if (!map) BY_PLANET.set(whole, map = new Map());
  let out = map.get(planet);
  if (out) return out;
  const def = whole.planets.find((p) => p.id === planet);
  const same = (a: { sheet: string; label?: string }, b: { sheet: string; label?: string }) => a.sheet === b.sheet && a.label === b.label;
  out = {
    ...whole,
    builds: whole.builds.filter((b) => (!b.planet || b.planet === planet) && !def?.without?.includes(b.id)),
    objectives: whole.objectives.filter((o) => (o.planet ?? HOME) === planet),
    harvest: def?.harvest ? [...def.harvest, ...whole.harvest.filter((h) => !def.harvest!.some((x) => same(x, h)))] : whole.harvest,
    weather: def?.noRain && whole.weather ? { ...whole.weather, rain: undefined, snow: undefined } : whole.weather,
  };
  map.set(planet, out);
  WHOLE.set(out, whole);
  return out;
}

/** Pieces of `item` in the reserves and the pad of this world. */
function stockOf(c: Ctx, item: string): number {
  return amountIn(holders(c), item);
}

function holders(c: Ctx): Placed[] {
  return c.s.placed.filter((p) => p.built && ["depot", "launchpad"].includes(buildOf(c.rules, p.build)?.role ?? ""));
}

/** Takes `n` of `item` out of the reserves (there are enough: checked before). */
function takeOut(c: Ctx, item: string, n: number) {
  for (const p of holders(c)) {
    const take = Math.min(n, amountOf(p.store, item));
    if (take <= 0) continue;
    p.store = p.store.map((x) => ({ ...x }));
    takeFrom(p.store, item, take);
    n -= take;
  }
}

/** Is the cargo sound, small enough and in the reserves (with the fuel of the flight)? */
function check(c: Ctx, cargo: Stack[], max: number, fuel: number): { load: Stack[] } | { why: Why } {
  const rules = c.rules;
  const load: Stack[] = [];
  for (const st of Array.isArray(cargo) ? cargo : []) {
    if (!rules.items.some((i) => i.id === st?.id) || !Number.isInteger(st.n) || st.n <= 0) return { why: { code: "unknown" } };
    addTo(load, st.id, st.n);
  }
  if (load.reduce((n, st) => n + st.n, 0) > max) return { why: { code: "cargo_full", vars: { n: max } } };
  const item = rules.travel!.item;
  const needs = load.map((st) => ({ ...st }));
  if (fuel > 0) addTo(needs, item, fuel);
  const lack = needs.find((st) => stockOf(c, st.id) < st.n);
  if (lack) return { why: { code: "cargo_missing", vars: { n: lack.n - stockOf(c, lack.id), item: nameOf(rules, lack.id) } } };
  return { load };
}

/** Why no rocket can leave from here, or null. */
function grounded(c: Ctx, to: string): Why | null {
  const { s, rules } = c;
  if (!rules.travel || (to !== HOME && !rules.planets?.some((p) => p.id === to))) return { code: "no_planet" };
  if (!s.ended) return { code: "no_rocket_yet" };
  if (to === planetOf(s)) return { code: "here_already" };
  return padOf(s, rules) ? null : { code: "no_launchpad" };
}

/** The first landing: an empty world with a pad and a reserve for the cargo. */
function land(c: Ctx, to: string): GameState {
  const rules = rulesOn(c.rules, to), s = c.s, at = rules.planets?.find((p) => p.id === to)?.landing ?? { x: 0, y: 0 };
  let seed = s.seed | 0;
  for (const ch of to) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const world: GameState = {
    ...structuredClone(s),
    world: { id: to, arrival: { x: at.x - 90, y: at.y + 10 } },
    seed, draws: 0, time: 0, placed: [], nextId: 1, harvested: {}, hits: {}, paths: {}, bridges: {}, citizens: [], arrivalAt: null,
    research: null, stats: { produced: {}, consumed: {}, crafted: {}, recent: [] },
    home: { ...at },
  };
  // what belongs to the world left behind
  for (const k of ["kept", "order", "offer", "planted", "traffic", "trips", "belts", "wear", "robots", "fedUntil", "famine", "needs", "seen_areas", "spots", "neighbours", "towns", "links", "launch", "film", "bestPerMin", "clockStart", "flag", "atlas", "history"] as const) delete world[k];
  const put = (build: string, x: number, y: number, side: number) => {
    const cells = [];
    for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) cells.push({ x: x + i, y: y + j });
    world.placed.push({ id: world.nextId++, build, x, y, r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null });
  };
  const pad = rules.builds.find((b) => b.role === "launchpad");
  const depot = rules.builds.filter((b) => b.role === "depot" && !b.archive).sort((a, b) => (b.capacity ?? 0) - (a.capacity ?? 0))[0];
  if (pad) put(pad.id, at.x - 1, at.y - 1, 3);
  if (depot) put(depot.id, at.x + 4, at.y, 1);
  return world;
}

/** Puts the cargo in the first reserve of a world (the pad when it has none). */
function unload(c: Ctx, world: GameState, load: Stack[]) {
  const role = (p: Placed) => buildOf(c.rules, p.build)?.role;
  const store = world.placed.find((p) => p.built && role(p) === "depot") ?? world.placed.find((p) => role(p) === "launchpad");
  if (!store) return;
  store.store = store.store.map((x) => ({ ...x }));
  for (const st of load) addTo(store.store, st.id, st.n);
}

/** The player leaves for another world. Going home is free: the rocket keeps the fuel of its way back. */
export function travel(c: Ctx, to: string, cargo: Stack[] = []): Why | null {
  const stop = grounded(c, to);
  if (stop) return stop;
  const t = c.rules.travel!;
  const fuel = to === HOME ? 0 : t.fuel;
  const got = check(c, cargo, t.cargo, fuel);
  if ("why" in got) return got.why;
  const from = planetOf(c.s);
  if (fuel) takeOut(c, t.item, fuel);
  for (const st of got.load) takeOut(c, st.id, st.n);

  const { worlds = {}, ...left } = c.s;
  const dest = structuredClone(worlds[to] ?? land(c, to)) as GameState;
  // what the player takes along: the bag, the knowledge, the book, the relics
  const { age, inventory, tools, unlocks, studies, seen, done, found, ended, ageAt, difficulty, queue } = left;
  Object.assign(dest, { age, inventory, tools, unlocks, studies, seen, done, ended, queue, player: to === HOME || !dest.home ? { x: 0, y: 1 } : { x: dest.home.x, y: dest.home.y + 1 } });
  dest.lastGesture = -1e9; // each world has its own clock: the hour of a gesture made elsewhere means nothing here
  if (found) dest.found = found;
  if (ageAt) dest.ageAt = ageAt;
  if (difficulty) dest.difficulty = difficulty;
  if (to === HOME) delete dest.planet;
  else dest.planet = to;
  unload(c, dest, got.load);
  const others = { ...worlds, [from]: left as GameState };
  delete others[to];
  dest.worlds = others;

  for (const k of Object.keys(c.s)) delete (c.s as unknown as Record<string, unknown>)[k];
  Object.assign(c.s, dest);
  c.rules = rulesOn(c.rules, to);
  c.routes = undefined;
  c.graph = undefined;
  c.events.push({ type: "travelled", from, to });
  return null;
}

/** The pad sends pieces to a world already visited. */
export function cargoFlight(c: Ctx, to: string, cargo: Stack[]): Why | null {
  const stop = grounded(c, to);
  if (stop) return stop;
  const world = c.s.worlds?.[to];
  if (!world) return { code: "no_planet" };
  const t = c.rules.travel!;
  const got = check(c, cargo, t.flightCargo, t.flightFuel);
  if ("why" in got) return got.why;
  if (!got.load.length) return { code: "cargo_missing", vars: { n: 1, item: "" } };
  takeOut(c, t.item, t.flightFuel);
  for (const st of got.load) takeOut(c, st.id, st.n);
  const copy = structuredClone(world);
  unload(c, copy, got.load);
  c.s.worlds = { ...c.s.worlds, [to]: copy };
  c.events.push({ type: "cargoSent", to, cargo: got.load });
  return null;
}

/** The second flag: the end of a planet, said once. */
export function stepPlanet(c: Ctx) {
  const { s, rules } = c;
  if (!s.planet || s.flag || !s.placed.some((p) => p.built && buildOf(rules, p.build)?.flag)) return;
  s.flag = true;
  c.events.push({ type: "secondFlag", planet: s.planet });
}

/**
 * The game state and the one function that changes it.
 *
 *   newGame(rules, options)                  -> a fresh GameState
 *   reduce(state, action, rules, view?)      -> { state, events }
 *
 * `reduce` is pure: the state it is given is never modified, a new one comes back (the same
 * object when the action was refused). The time of the game moves only with `tick {dt}`; luck
 * comes from the seed in the state. So the same actions always play the same game, and the page
 * only has to show the state and send what the player asks.
 *
 * Every refusal gives a `refused` event with a reason in plain words (the file's French text).
 */
import type { Ctx } from "./ctx.ts";
import { add, canAdd, count, emptyInventory, missing, pay, remove, resize, room } from "./inventory.ts";
import { centerOf, tileKey } from "./graph.ts";
import { updateObjectives } from "./objectives.ts";
import { buildOf, harvestRuleFor, itemOf, nameOf, recipeOf, say, unlockOf } from "./rules.ts";
import { made, prune, unused, used } from "./stats.ts";
import { depotRoom, MAX_STEP, stepCitizens } from "./workers.ts";
import type {
  Action,
  BuildDef,
  GameEvent,
  GameState,
  HarvestRule,
  Job,
  Placed,
  Point,
  Rules,
  Stack,
  WorldView,
} from "./types.ts";

/** The save format. `save.ts` migrates older ones. */
export const STATE_VERSION = 2;

export interface NewGameOptions {
  seed?: number;
  /** A name for the world, kept in the save so a save is not loaded in another world. */
  world?: string;
  /** Where the player starts, if known (otherwise distances are not checked until the first `move`). */
  start?: Point;
  /** A point at the edge of the map: citizens walk in from its direction. */
  arrival?: Point;
}

export function newGame(rules: Rules, options: NewGameOptions = {}): GameState {
  return {
    version: STATE_VERSION,
    world: { id: options.world ?? "default", arrival: options.arrival ?? { x: -200, y: 0 } },
    seed: Math.floor(options.seed ?? 1) | 0,
    draws: 0,
    time: 0,
    age: rules.age,
    player: options.start ? { ...options.start } : null,
    inventory: emptyInventory(rules.settings.bagSize),
    tools: [],
    placed: [],
    nextId: 1,
    harvested: {},
    hits: {},
    paths: {},
    bridges: {},
    citizens: [],
    arrivalAt: null,
    queue: [],
    research: null,
    stats: { produced: {}, consumed: {}, crafted: {}, recent: [] },
    done: [],
    unlocks: [],
    lastGesture: -1e9,
  };
}

// ---------- helpers ----------

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const placedOf = (s: GameState, id: number) => s.placed.find((p) => p.id === id);
const finite = (...n: unknown[]) => n.every((v) => typeof v === "number" && Number.isFinite(v));

/**
 * The builds the menu offers now: the ones of this age, and the ones a research opened.
 * A build that some research opens is offered only after that research (even if its age came).
 */
export function availableBuilds(s: GameState, rules: Rules): BuildDef[] {
  const opened = new Set(rules.unlocks.filter((u) => s.unlocks.includes(u.id)).flatMap((u) => u.effects.builds ?? []));
  const gated = new Set(rules.unlocks.flatMap((u) => u.effects.builds ?? []));
  return rules.builds.filter((b) => opened.has(b.id) || (b.age <= s.age && !gated.has(b.id)));
}

/** Gestures a plant needs now: fewer with the tool. */
export function hitsNeeded(rule: HarvestRule, s: GameState): number {
  const speed = rule.tool && s.tools.includes(rule.tool.item) ? rule.tool.speed : 1;
  return Math.max(1, Math.ceil(rule.hits / speed));
}

/** Where a research stands, and what it waits for. */
export function researchStatus(s: GameState, rules: Rules) {
  const r = s.research;
  const u = r && unlockOf(rules, r.unlock);
  if (!r || !u) return null;
  const next = u.cost.find((st) => (r.fed[st.id] ?? 0) < st.n);
  const need = u.cost.reduce((n, st) => n + st.n, 0);
  const fed = u.cost.reduce((n, st) => n + (r.fed[st.id] ?? 0), 0);
  const waiting = next && count(s.inventory, next.id) < 1
    ? { code: "research_wait", vars: { item: nameOf(rules, next.id), n: fed, need } }
    : null;
  return { unlock: u.id, fed, need, waiting };
}

class Refusal {
  constructor(readonly code: string, readonly vars: Record<string, string | number> = {}) {}
}

// ---------- reduce ----------

/**
 * Routes between buildings are kept from one tick to the next, because a tick changes neither the
 * paths nor the buildings. The memory belongs to a state: it is found again from the `paths` of the
 * state that comes back from `reduce`, and only if its `placed` list is the same one. Any other
 * action (a build, a path...) starts again from nothing. It only saves time: it never changes a result.
 */
const ROUTE_MEMORY = new WeakMap<object, { placed: object; routes: NonNullable<Ctx["routes"]> }>();

export function reduce(
  state: GameState,
  action: Action,
  rules: Rules,
  view?: WorldView,
): { state: GameState; events: GameEvent[] } {
  const c: Ctx = { s: structuredClone(state), rules, events: [], view };
  const memory = ROUTE_MEMORY.get(state.paths);
  if (memory && memory.placed === state.placed) c.routes = memory.routes;
  try {
    handle(c, action);
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    // a refusal changes nothing: give back the state we were given
    return {
      state,
      events: [{ type: "refused", action: action.type, reason: e.code, text: say(rules, e.code, e.vars) }],
    };
  }
  if (action.type !== "move") updateObjectives(c);
  if ((action.type === "tick" || action.type === "move") && c.routes) ROUTE_MEMORY.set(c.s.paths, { placed: c.s.placed, routes: c.routes });
  return { state: c.s, events: c.events };
}

function handle(c: Ctx, a: Action) {
  switch (a.type) {
    case "move":
      if (!finite(a.x, a.y)) throw new Refusal("unknown");
      c.s.player = { x: a.x, y: a.y };
      return;
    case "harvest":
      return harvest(c, a);
    case "craft":
      return craft(c, a.recipe, a.n ?? 1);
    case "cancel":
      return cancel(c, a.index);
    case "place":
      return place(c, a);
    case "work":
      return work(c, a.id, a.dt);
    case "dismantle":
      return dismantle(c, a.id);
    case "path":
      return paths(c, a.tiles, a.on);
    case "research":
      return research(c, a.unlock);
    case "deposit":
      return deposit(c, a.id, a.item, a.n);
    case "take":
      return take(c, a.id, a.item, a.n);
    case "tick":
      return tick(c, a.dt);
    default:
      throw new Refusal("unknown");
  }
}

/** The bag takes `n` of `item`, or the action is refused. */
function give(c: Ctx, item: string, n: number) {
  const r = add(c.s.inventory, c.rules.items, item, n);
  if (r.left > 0) throw new Refusal("bag_full");
  c.s.inventory = r.inv;
  c.events.push({ type: "gain", item, n });
}

// ---------- harvest ----------

function harvest(c: Ctx, a: Extract<Action, { type: "harvest" }>) {
  const { s, rules } = c;
  if (!finite(a.x, a.y)) throw new Refusal("unknown");
  const key = tileKey(a.x, a.y);
  if (key in s.harvested) throw new Refusal("already_cut");
  const rule = harvestRuleFor(rules, a.sheet, a.label);
  if (!rule || !rule.gives) throw new Refusal("nothing_here");
  const reach = rules.settings.harvestReach;
  if (s.player && dist(s.player, a) > reach + 0.5) throw new Refusal("far", { n: reach });
  if (s.time - s.lastGesture < rules.settings.gestureSeconds * 0.9) throw new Refusal("gesture_busy");

  const own = c.view?.amount?.(a.x, a.y);
  const total = own !== undefined && own > 0 ? Math.floor(own) : rule.gives.n;
  const taken = s.hits[key] ?? 0;
  const step = Math.ceil(rule.gives.n / hitsNeeded(rule, s)); // pieces per gesture: more with the tool
  const n = Math.min(step, total - taken);
  const r = add(s.inventory, rules.items, rule.gives.id, n);
  if (r.left > 0) throw new Refusal("bag_full");
  s.inventory = r.inv;
  s.lastGesture = s.time;
  made(c, rule.gives.id, n);
  const done = taken + n >= total;
  if (done) {
    s.harvested[key] = rule.regrow === null ? null : s.time + rule.regrow;
    delete s.hits[key];
  } else s.hits[key] = taken + n;
  c.events.push({ type: "gesture", x: a.x, y: a.y, item: rule.gives.id, n, done, regrow: rule.regrow });
  c.events.push({ type: "gain", item: rule.gives.id, n });
}

// ---------- craft ----------

/** A hand craft being planned: the bag and queue as they would be, and what is owed. */
interface Plan {
  inv: GameState["inventory"];
  queue: Job[];
  spent: Stack[];
}

function craft(c: Ctx, recipeId: string, n: number) {
  const { s, rules } = c;
  const rec = recipeOf(rules, recipeId);
  if (!rec) throw new Refusal("unknown");
  if (rec.at !== "hand") {
    const tables = s.placed.filter((p) => p.build === rec.at && p.built);
    const name = buildOf(rules, rec.at)?.name ?? rec.at;
    if (!tables.length) throw new Refusal("no_table", { build: name });
    if (s.player && !tables.some((t) => dist(s.player!, centerOf(t)) <= rules.settings.tableReach)) {
      throw new Refusal("far_table", { build: name });
    }
  }
  const isTool = itemOf(rules, rec.out.id)?.tool === true;
  if (isTool && (s.tools.includes(rec.out.id) || s.queue.some((j) => j.recipe === rec.id))) {
    throw new Refusal("have_tool", { item: nameOf(rules, rec.out.id) });
  }
  const times = isTool ? 1 : Math.max(1, Math.min(50, Math.floor(n)));
  const plan: Plan = { inv: s.inventory, queue: [...s.queue], spent: [] };
  for (let i = 0; i < times; i++) planCraft(c, plan, rec.id, rec.at, 0);
  // all went well: keep it
  s.inventory = plan.inv;
  s.queue = plan.queue;
  for (const st of plan.spent) used(c, st.id, st.n);
  c.events.push({ type: "queued", recipe: rec.id, n: times });
}

/**
 * Queues one craft. What is in the bag is paid now. What is missing is made by queueing the
 * recipe that makes it (first, at the same place or by hand): it is owed, and paid when this
 * craft starts. Not enough of something that nothing makes: refused, and nothing changes.
 */
function planCraft(c: Ctx, plan: Plan, recipeId: string, at: string, depth: number) {
  const rules = c.rules;
  const rec = recipeOf(rules, recipeId)!;
  const paid: Stack[] = [];
  const owed: Stack[] = [];
  for (const ing of rec.in) {
    const have = count(plan.inv, ing.id);
    const now = Math.min(have, ing.n);
    if (now > 0) {
      plan.inv = remove(plan.inv, ing.id, now)!;
      paid.push({ id: ing.id, n: now });
      plan.spent.push({ id: ing.id, n: now });
    }
    const short = ing.n - now;
    if (short <= 0) continue;
    const sub = rules.recipes.find((r) => r.out.id === ing.id && (r.at === "hand" || r.at === at));
    if (!sub || depth >= 3) throw new Refusal("not_enough", { item: nameOf(rules, ing.id), need: ing.n, have });
    for (let k = 0; k < Math.ceil(short / sub.out.n); k++) planCraft(c, plan, sub.id, at, depth + 1);
    owed.push({ id: ing.id, n: short });
  }
  plan.queue.push({ recipe: rec.id, t: 0, paid, owed });
}

function cancel(c: Ctx, index: number) {
  const { s, rules } = c;
  const job = s.queue[index];
  if (!job) throw new Refusal("no_job");
  const refund = job.paid;
  if (!canAdd(s.inventory, rules.items, refund)) throw new Refusal("bag_full");
  for (const st of refund) {
    s.inventory = add(s.inventory, rules.items, st.id, st.n).inv;
    unused(c, st.id, st.n);
  }
  s.queue.splice(index, 1);
  c.events.push({ type: "cancelled", recipe: job.recipe });
}

/** The queue works for `dt` seconds; one craft after the other. */
function stepQueue(c: Ctx, dt: number) {
  const { s, rules } = c;
  while (s.queue.length) {
    const job = s.queue[0];
    const rec = recipeOf(rules, job.recipe);
    if (!rec) {
      s.queue.shift(); // a recipe that left the rules: drop it
      continue;
    }
    // what the earlier crafts made and this one is owed
    if (job.owed.length) {
      const inv = pay(s.inventory, job.owed);
      if (!inv) return; // waits for it
      s.inventory = inv;
      for (const st of job.owed) used(c, st.id, st.n);
      job.paid.push(...job.owed);
      job.owed = [];
    }
    const left = rec.seconds - job.t;
    const use = Math.min(dt, left);
    job.t += use;
    dt -= use;
    if (job.t < rec.seconds - 1e-9) return;
    // done: the result goes to the bag (a tool is simply owned)
    const item = itemOf(rules, rec.out.id);
    if (item?.tool) {
      if (!s.tools.includes(item.id)) s.tools.push(item.id);
    } else {
      const r = add(s.inventory, rules.items, rec.out.id, rec.out.n);
      if (r.left > 0) return; // the bag is full: wait, nothing is lost
      s.inventory = r.inv;
    }
    s.queue.shift();
    s.stats.crafted[rec.id] = (s.stats.crafted[rec.id] ?? 0) + 1;
    made(c, rec.out.id, rec.out.n);
    c.events.push({ type: "crafted", recipe: rec.id, item: rec.out.id, n: rec.out.n });
    c.events.push({ type: "gain", item: rec.out.id, n: rec.out.n });
  }
}

// ---------- place and build ----------

function place(c: Ctx, a: Extract<Action, { type: "place" }>) {
  const { s, rules } = c;
  const def = buildOf(rules, a.build);
  if (!def) throw new Refusal("unknown");
  if (!finite(a.x, a.y, a.r)) throw new Refusal("unknown");
  if (!availableBuilds(s, rules).some((b) => b.id === def.id)) throw new Refusal("age_low", { build: def.name });
  if (def.max !== undefined && s.placed.filter((p) => p.build === def.id).length >= def.max) {
    throw new Refusal("too_many", { build: def.name, n: def.max });
  }
  if (s.player && dist(s.player, a) > rules.settings.placeReach) throw new Refusal("far", { n: rules.settings.placeReach });
  const cells = a.cells?.length ? a.cells.map((p) => ({ x: p.x, y: p.y })) : [{ x: a.x, y: a.y }];
  if (!cells.every((p) => finite(p.x, p.y))) throw new Refusal("unknown");
  const taken = new Set<string>();
  for (const p of s.placed) for (const k of p.cells) taken.add(tileKey(k.x, k.y));
  if (cells.some((p) => taken.has(tileKey(p.x, p.y)) || s.paths[tileKey(p.x, p.y)])) throw new Refusal("ground_taken");
  const blocked = c.view?.blocked?.(cells);
  if (blocked) throw new Refusal(blocked);
  let supply: number | null = null;
  if (def.extractor && c.view?.near) {
    const ex = def.extractor;
    const mid = centerOf({ x: a.x, y: a.y, cells } as Placed); // the middle of the cells (a 3 x 3 mine)
    supply = c.view.near(mid.x, mid.y, ex.radius).filter((it) => {
      if (s.harvested[tileKey(it.x, it.y)] !== undefined) return false;
      return harvestRuleFor(rules, it.sheet, it.label)?.gives?.id === ex.item;
    }).length;
    if (supply < ex.need) throw new Refusal(ex.fewCode ?? "few_trees", { n: supply, need: ex.need });
  }
  const miss = missing(s.inventory, def.cost);
  if (miss) throw new Refusal("not_enough", { item: nameOf(rules, miss.id), need: miss.need, have: miss.have });
  s.inventory = pay(s.inventory, def.cost)!;
  for (const st of def.cost) used(c, st.id, st.n);
  const p: Placed = {
    id: s.nextId++,
    build: def.id,
    x: a.x,
    y: a.y,
    r: ((Math.round(a.r) % 4) + 4) % 4,
    cells,
    progress: 0,
    built: false,
    store: [],
    input: [],
    worker: null,
    supply,
  };
  s.placed.push(p);
  c.events.push({ type: "placed", id: p.id, build: def.id });
}

/** The player holds E on a building site: `dt` seconds of work. */
function work(c: Ctx, id: number, dt: number) {
  const { s, rules } = c;
  const p = placedOf(s, id);
  if (!p || !finite(dt) || dt < 0) throw new Refusal("unknown");
  if (p.built) throw new Refusal("already_built");
  if (s.player && dist(s.player, centerOf(p)) > rules.settings.workReach + 1) throw new Refusal("far", { n: rules.settings.workReach });
  const def = buildOf(rules, p.build)!;
  p.progress = Math.min(1, p.progress + dt / def.seconds);
  if (p.progress < 1) return;
  p.built = true;
  c.events.push({ type: "built", id: p.id, build: p.build });
  if (def.ageUp !== undefined && def.ageUp > s.age) {
    s.age = def.ageUp;
    c.events.push({ type: "ageUp", age: s.age, builds: rules.builds.filter((b) => b.age === s.age).map((b) => b.id) });
  }
}

/** Takes a building back, whole or not: what it cost and what it holds go to the bag, or nothing changes. */
function dismantle(c: Ctx, id: number) {
  const { s, rules } = c;
  const p = placedOf(s, id);
  const def = p && buildOf(rules, p.build);
  if (!p || !def) throw new Refusal("unknown");
  if (s.player && dist(s.player, centerOf(p)) > rules.settings.placeReach) throw new Refusal("far", { n: rules.settings.placeReach });
  if (p.built && def.ageUp !== undefined) throw new Refusal("keep_totem", { build: def.name });
  if (s.citizens.some((z) => z.home === id)) throw new Refusal("lived_in", { build: def.name });
  for (const st of [...def.cost, ...p.store, ...p.input]) if (st.n > 0) give(c, st.id, st.n);
  s.placed = s.placed.filter((q) => q !== p); // its worker sees that the post is gone and walks home
  c.events.push({ type: "dismantled", id, build: p.build });
}

// ---------- paths ----------

/** Wood per tile of water, from the best bridge research; undefined: paths cannot cross water yet. */
function bridgeCost(s: GameState, rules: Rules): number | undefined {
  let cost: number | undefined;
  for (const id of s.unlocks) {
    const b = unlockOf(rules, id)?.effects.bridge;
    if (b !== undefined) cost = Math.min(cost ?? b, b);
  }
  return cost;
}

/**
 * Draws or erases path tiles. On water (when the page says which tiles are water, `view.water`)
 * a path needs the bridge research and costs wood per tile of water, given back when the tile is
 * erased. Without `view.water` nothing is water and nothing changes.
 */
function paths(c: Ctx, tiles: Point[], on: boolean) {
  const { s, rules } = c;
  if (!Array.isArray(tiles) || !tiles.every((t) => finite(t?.x, t?.y))) throw new Refusal("unknown");
  const taken = new Set<string>();
  if (on) for (const p of s.placed) for (const k of p.cells) taken.add(tileKey(k.x, k.y));
  const wet = new Set<string>();
  if (on && c.view?.water) for (const w of c.view.water(tiles)) wet.add(tileKey(w.x, w.y));
  let n = 0;
  let water = 0; // tiles of water laid, or erased
  for (const t of tiles) {
    const k = tileKey(t.x, t.y);
    if (on) {
      if (taken.has(k) || s.paths[k]) continue;
      s.paths[k] = true;
      if (wet.has(k)) {
        s.bridges[k] = true;
        water++;
      }
    } else {
      if (!s.paths[k]) continue;
      delete s.paths[k];
      if (s.bridges[k]) {
        delete s.bridges[k];
        water++;
      }
    }
    n++;
  }
  if (n === 0) throw new Refusal("path_nothing");
  if (water > 0) {
    const cost = bridgeCost(s, rules);
    if (on) {
      if (cost === undefined) throw new Refusal("need_bridge");
      if (water > rules.settings.bridgeMax) throw new Refusal("too_much_water", { n: rules.settings.bridgeMax });
      const price = [{ id: "wood", n: water * cost }];
      const miss = price[0].n > 0 ? missing(s.inventory, price) : null;
      if (miss) throw new Refusal("not_enough", { item: nameOf(rules, miss.id), need: miss.need, have: miss.have });
      if (price[0].n > 0) {
        s.inventory = pay(s.inventory, price)!;
        used(c, "wood", price[0].n);
      }
    } else {
      // the wood of the bridge comes back to the bag
      const back = water * (cost ?? 0);
      if (back > 0) {
        const r = add(s.inventory, rules.items, "wood", back);
        if (r.left > 0) throw new Refusal("bag_full");
        s.inventory = r.inv;
        unused(c, "wood", back);
      }
    }
  }
  c.events.push({ type: "pathChanged", on, n, ...(water ? { water } : {}) });
}

// ---------- depot ----------

/** A reserve or a workshop built and near enough: what the hands can deposit in and take from. */
function depotOf(c: Ctx, id: number) {
  const p = placedOf(c.s, id);
  const def = p && buildOf(c.rules, p.build);
  if (!p || !def || !p.built || (def.role !== "depot" && def.role !== "workshop")) throw new Refusal("no_depot");
  if (c.s.player && dist(c.s.player, centerOf(p)) > c.rules.settings.tableReach) throw new Refusal("far", { n: c.rules.settings.tableReach });
  return { p, def };
}

function deposit(c: Ctx, id: number, item: string, n: number) {
  const { s, rules } = c;
  const { p, def } = depotOf(c, id);
  if (!itemOf(rules, item) || !finite(n) || n <= 0) throw new Refusal("unknown");
  const have = count(s.inventory, item);
  if (have <= 0) throw new Refusal("not_enough", { item: nameOf(rules, item), need: Math.floor(n), have });
  // a workshop takes only its inputs, up to its input stock; a reserve takes anything, up to its capacity
  let space: number;
  if (def.workshop) {
    if (!def.workshop.in.some((x) => x.id === item)) throw new Refusal("not_input", { build: def.name, item: nameOf(rules, item) });
    space = Math.max(0, def.workshop.inCap - (p.input.find((x) => x.id === item)?.n ?? 0));
  } else space = depotRoom(p, def);
  const put = Math.min(Math.floor(n), have, space);
  if (put <= 0) throw new Refusal("depot_full", { build: def.name });
  s.inventory = remove(s.inventory, item, put)!;
  const list = def.workshop ? p.input : p.store;
  const slot = list.find((x) => x.id === item);
  if (slot) slot.n += put;
  else list.push({ id: item, n: put });
  c.events.push({ type: "deposited", id, item, n: put });
}

function take(c: Ctx, id: number, item: string, n: number) {
  const { s, rules } = c;
  const { p } = depotOf(c, id);
  if (!itemOf(rules, item) || !finite(n) || n <= 0) throw new Refusal("unknown");
  const slot = p.store.find((x) => x.id === item);
  if (!slot || slot.n <= 0) throw new Refusal("depot_empty", { item: nameOf(rules, item) });
  const got = Math.min(Math.floor(n), slot.n, room(s.inventory, rules.items, item));
  if (got <= 0) throw new Refusal("bag_full");
  s.inventory = add(s.inventory, rules.items, item, got).inv;
  slot.n -= got;
  if (slot.n <= 0) p.store = p.store.filter((x) => x !== slot);
  c.events.push({ type: "taken", id, item, n: got });
  c.events.push({ type: "gain", item, n: got });
}

// ---------- research ----------

function research(c: Ctx, id: string) {
  const { s, rules } = c;
  const u = unlockOf(rules, id);
  if (!u) throw new Refusal("unknown");
  if (s.unlocks.includes(id)) throw new Refusal("researched", { name: u.name });
  for (const need of u.needs ?? []) {
    if (!s.unlocks.includes(need)) throw new Refusal("needs_first", { name: u.name, need: unlockOf(rules, need)?.name ?? need });
  }
  if (s.research) throw new Refusal("researching", { name: unlockOf(rules, s.research.unlock)?.name ?? "" });
  s.research = { unlock: id, fed: {}, acc: 0 };
  c.events.push({ type: "researchStarted", unlock: id });
}

/** The research eats its pieces one by one, as they are in the bag: tablets that arrive late make it wait. */
function stepResearch(c: Ctx, dt: number) {
  const { s, rules } = c;
  const r = s.research;
  if (!r) return;
  const u = unlockOf(rules, r.unlock);
  if (!u) {
    s.research = null;
    return;
  }
  for (;;) {
    const next = u.cost.find((st) => (r.fed[st.id] ?? 0) < st.n);
    if (!next) break;
    if (count(s.inventory, next.id) < 1) return; // waits for the piece
    const use = Math.min(dt, u.seconds - r.acc);
    r.acc += use;
    dt -= use;
    if (r.acc < u.seconds - 1e-9) return;
    s.inventory = remove(s.inventory, next.id, 1)!;
    used(c, next.id, 1);
    r.fed[next.id] = (r.fed[next.id] ?? 0) + 1;
    r.acc = 0;
  }
  s.unlocks.push(u.id);
  s.research = null;
  if (u.effects.bag !== undefined) s.inventory = resize(s.inventory, u.effects.bag);
  c.events.push({ type: "unlocked", unlock: u.id, builds: u.effects.builds ?? [] });
}

// ---------- time ----------

/** The longest `dt` one tick takes (a page that was asleep does not freeze the game). */
export const MAX_TICK = 120;

function tick(c: Ctx, dt: number) {
  const { s, rules } = c;
  if (!finite(dt) || dt < 0) throw new Refusal("unknown");
  const regrown: Point[] = [];
  for (let left = Math.min(dt, MAX_TICK); left > 1e-9;) {
    const step = Math.min(MAX_STEP, left);
    left -= step;
    s.time += step;
    for (const [k, until] of Object.entries(s.harvested)) {
      if (until !== null && until <= s.time) {
        delete s.harvested[k];
        const [x, y] = k.split(",").map(Number);
        regrown.push({ x, y });
      }
    }
    stepQueue(c, step);
    stepResearch(c, step);
    stepCitizens(c, step);
    prune(s, rules);
  }
  if (regrown.length) c.events.push({ type: "regrown", tiles: regrown });
}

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
import { improves, kindOf, stockOf, tileOf } from "./roads.ts";
import type { PathKind, PathTile } from "./types.ts";
// life systems
import { deletePlan, type LayHooks, savePlan, usePlan, usePrefab } from "./blueprint.ts";
import { payFromBag } from "./builders.ts";
import { difficultyOf, scaleCost } from "./difficulty.ts";
import { stepMilestones } from "./milestones.ts";
import { mealSize, stepNeeds } from "./needs.ts";
import { regrowFactor } from "./clock.ts";
import { buildOn, stepRites } from "./building.ts";
import { cloneForTick } from "./clone.ts";
import type { Ctx } from "./ctx.ts";
import { add, canAdd, count, emptyInventory, missing, pay, remove, resize, room } from "./inventory.ts";
import { centerOf, route, tileKey } from "./graph.ts";
import { bonusOf, regrowOf, stepNurseries, withFarm } from "./nourriture.ts";
import { offeredPlans, openOrders, stepOrder, updateObjectives } from "./objectives.ts";
import { buildOf, harvestRuleFor, itemOf, nameOf, postRule, recipeOf, say, unlockOf } from "./rules.ts";
import { made, prune, unused, used } from "./stats.ts";
import { applyConf, crewFactor, crewOf, isOff, placesOf, pruneFlow, wantedOf } from "./conf.ts";
import { bestDepotAny, callCrew, takeJob } from "./jobs.ts";
import { addTo, amountOf, bridgeLimit, fedEffect, fedFactor, release, takeFrom } from "./walking.ts";
import { isWorking, workingCount } from "./workshops.ts";
import { depotRoom, MAX_STEP, stepCitizens } from "./workers.ts";
import type {
  Action,
  BuildConfSet,
  BuildDef,
  GameEvent,
  GameState,
  HarvestRule,
  Job,
  Placed,
  Point,
  ResearchRun,
  Rules,
  Stack,
  UnlockDef,
  WorldView,
} from "./types.ts";

/** The save format. `save.ts` migrates older ones. */
export const STATE_VERSION = 4;

export interface NewGameOptions {
  seed?: number;
  /** A name for the world, kept in the save so a save is not loaded in another world. */
  world?: string;
  /** Where the player starts, if known (otherwise distances are not checked until the first `move`). */
  start?: Point;
  /** A point at the edge of the map: citizens walk in from its direction. */
  arrival?: Point;
  /** Put the wreck of `rules.start` beside the player (the page and the robot do; most tests start with nothing around). */
  wreck?: boolean;
  /** "easy", "normal" (default), "hard" or "expert". */
  difficulty?: GameState["difficulty"];
}

export function newGame(rules: Rules, options: NewGameOptions = {}): GameState {
  const state = freshState(rules, options);
  if (options.difficulty) state.difficulty = options.difficulty;
  // the wreck (the capsule) beside the player: a free site that is searched, then gone
  const wreck = rules.start?.wreck, def = wreck && buildOf(rules, wreck.build);
  if (options.wreck && wreck && def?.salvage && options.start) {
    const x = Math.floor(options.start.x) + wreck.dx, y = Math.floor(options.start.y) + wreck.dy;
    const cells = [{ x, y }, { x: x + 1, y }, { x, y: y + 1 }, { x: x + 1, y: y + 1 }];
    state.placed.push({ id: state.nextId++, build: def.id, x, y, r: 0, cells, progress: 0, built: false, store: [], input: [], worker: null, supply: null });
  }
  return state;
}

function freshState(rules: Rules, options: NewGameOptions): GameState {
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
    studies: [],
    stats: { produced: {}, consumed: {}, crafted: {}, recent: [] },
    done: [],
    unlocks: [],
    lastGesture: -1e9,
    seen: [],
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

/**
 * The vial the next lesson takes: one lesson takes the colours together, in the proportion of the
 * cost, so it is the colour that is the most behind (the smallest `used / asked`; the first one on a tie).
 */
export function lessonColour(u: UnlockDef, r: ResearchRun): Stack | null {
  let best: Stack | null = null;
  let ratio = Infinity;
  for (const st of u.cost) {
    const done = r.fed[st.id] ?? 0;
    if (done >= st.n) continue;
    if (done / st.n < ratio) {
      best = st;
      ratio = done / st.n;
    }
  }
  return best;
}

/** The schools that can teach now: built, with their master at work. */
const teachingSchools = (s: GameState, rules: Rules) =>
  s.placed.filter((p) => p.built && buildOf(rules, p.build)?.school && isWorking(s, p));

/** Where a research stands, and what it waits for (the colour that is missing, when one is). */
export function researchStatus(s: GameState, rules: Rules) {
  const r = s.research;
  const u = r && unlockOf(rules, r.unlock);
  if (!r || !u) return null;
  const next = lessonColour(u, r);
  const need = u.cost.reduce((n, st) => n + st.n, 0);
  const fed = u.cost.reduce((n, st) => n + Math.min(st.n, r.fed[st.id] ?? 0), 0);
  const waiting = next && count(s.inventory, next.id) < 1 && !teachingSchools(s, rules).some((p) => amountOf(p.input, next.id) >= 1)
    ? { code: "research_wait", vars: { item: nameOf(rules, next.id), n: fed, need } }
    : null;
  return { unlock: u.id, fed, need, waiting };
}

class Refusal {
  /** `keep`: the refusal still keeps what it learned (the state is not given back untouched). */
  constructor(readonly code: string, readonly vars: Record<string, string | number> = {}, readonly keep = false) {}
}

/** An ore that a research still keeps closed. */
function oreLocked(s: GameState, rules: Rules, item: string): boolean {
  return rules.unlocks.some((u) => u.effects.ores?.includes(item) && !s.unlocks.includes(u.id));
}

// ---------- reduce ----------

/**
 * Routes between buildings are kept from one tick to the next, because a tick changes neither the
 * paths nor the buildings. The memory belongs to a state: it is found again from the `paths` of the
 * state that comes back from `reduce`, and only if its `placed` list is the same one. A tick and the
 * actions of KEEPS_ROUTES hand the memory on; a build, a path, a stamp... start again from nothing. It only saves time: it never changes a result.
 */
const ROUTE_MEMORY = new WeakMap<object, { placed: object; routes: NonNullable<Ctx["routes"]> }>();

/** The actions that change neither the path tiles nor the cells of a building: the routes kept stay true after them. */
const KEEPS_ROUTES = new Set<Action["type"]>([
  "tick", "work", "harvest", "craft", "cancel", "deposit", "take", "research", "study", "unstudy", "restudy", "stopResearch", "configure", "assign", "free", "takeOrder", "dropOrder", "choosePlan", "refusePlans",
]);

/** `fast: false` makes a tick copy the whole state like the other actions (the test compares the two). */
export const TICK_CLONE = { fast: true };

export function reduce(
  state: GameState,
  action: Action,
  rules: Rules,
  view?: WorldView,
): { state: GameState; events: GameEvent[] } {
  // `move` is sent at every frame and changes one field: no copy of the whole state (the lists stay the same objects,
  // which also keeps the memory of the routes below valid)
  if (action.type === "move") {
    if (!finite(action.x, action.y)) {
      return { state, events: [{ type: "refused", action: "move", reason: "unknown", text: say(rules, "unknown") }] };
    }
    return { state: { ...state, player: { x: action.x, y: action.y } }, events: [] };
  }
  // time changes little of the state: a tick copies only that (see clone.ts); the other actions copy everything
  const c: Ctx = { s: action.type === "tick" && TICK_CLONE.fast ? cloneForTick(state) : structuredClone(state), rules, events: [], view: withFarm(view, state) };
  const memory = ROUTE_MEMORY.get(state.paths);
  if (memory && memory.placed === state.placed) c.routes = memory.routes;
  try {
    handle(c, action);
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    if (e.keep) {
      // this refusal taught something (an ore was touched): keep it
      updateObjectives(c);
      return { state: c.s, events: [...c.events, { type: "refused", action: action.type, reason: e.code, text: say(rules, e.code, e.vars) }] };
    }
    // a refusal changes nothing: give back the state we were given
    return {
      state,
      events: [{ type: "refused", action: action.type, reason: e.code, text: say(rules, e.code, e.vars) }],
    };
  }
  updateObjectives(c);
  if (KEEPS_ROUTES.has(action.type) && c.routes) ROUTE_MEMORY.set(c.s.paths, { placed: c.s.placed, routes: c.routes });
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
      return paths(c, a.tiles, a.on, a.kind);
    case "research":
      return research(c, a.unlock);
    case "study":
      return study(c, a.unlock);
    case "unstudy":
      return unstudy(c, a.index);
    case "restudy":
      return restudy(c, a.from, a.to);
    case "stopResearch":
      return stopResearch(c);
    case "stamp":
      return stamp(c, a.ids, a.dx, a.dy);
    case "configure":
      return configure(c, a.id, a.set);
    case "assign":
      return assign(c, a.citizen, a.post);
    case "free":
      return free(c, a.citizen);
    case "deposit":
      return deposit(c, a.id, a.item, a.n);
    case "take":
      return take(c, a.id, a.item, a.n);
    case "tick":
      return tick(c, a.dt);
    case "takeOrder":
      return takeOrder(c, a.order);
    case "dropOrder":
      return dropOrder(c);
    case "choosePlan":
      return choosePlan(c, a.plan);
    case "refusePlans":
      return refusePlans(c);
    // life systems
    case "difficulty": {
      const d = c.rules.difficulties?.find((x) => x.id === a.id);
      if (!d) throw new Refusal("unknown");
      c.s.difficulty = d.id;
      return;
    }
    case "prefab":
      return usePrefab(c, a.id, a.x, a.y, layHooks(c));
    case "savePlan":
      return savePlan(c, a.name, a.ids, layHooks(c));
    case "deletePlan":
      return deletePlan(c, a.name, layHooks(c));
    case "usePlan":
      return usePlan(c, a.name, a.x, a.y, layHooks(c));
    default:
      throw new Refusal("unknown");
  }
}

/** What blueprint.ts borrows: ghost sites, path tiles, refusals. */
function layHooks(c: Ctx): LayHooks {
  return {
    place: (build, x, y, r, cells) => placeOne(c, { type: "place", build, x, y, r, cells, plan: true }, false).id,
    paths: (tiles, kind) => paths(c, tiles, true, kind),
    refuse: (code, vars) => {
      throw new Refusal(code, vars);
    },
  };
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
  if (oreLocked(s, rules, rule.gives.id)) {
    // the player touches an ore that is still unknown: refused, but now seen
    if (!s.seen.includes(rule.gives.id)) s.seen.push(rule.gives.id);
    throw new Refusal("ore_unknown", {}, true);
  }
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
    const back = regrowOf(s, rule, key); // a wild tree cut does not come back; a planted one does
    s.harvested[key] = back === null ? null : s.time + back * regrowFactor(s.time, rules.settings, s.clockStart);
    delete s.hits[key];
    const more = bonusOf(s, rule); // the seeds of a cut tree (once the research is done)
    if (more) {
      const g = add(s.inventory, rules.items, more.id, more.n);
      s.inventory = g.inv;
      if (g.left < more.n) c.events.push({ type: "gain", item: more.id, n: more.n - g.left });
    }
  } else s.hits[key] = taken + n;
  c.events.push({ type: "gesture", x: a.x, y: a.y, item: rule.gives.id, n, done, regrow: regrowOf(s, rule, key) });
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
  placeOne(c, a, true);
}

/** Puts one building site on the map (`reach`: the player must be near it). Returns it. */
function placeOne(c: Ctx, a: Extract<Action, { type: "place" }>, reach: boolean): Placed {
  const { s, rules } = c;
  const def = buildOf(rules, a.build);
  if (!def) throw new Refusal("unknown");
  if (!finite(a.x, a.y, a.r)) throw new Refusal("unknown");
  if (!availableBuilds(s, rules).some((b) => b.id === def.id)) throw new Refusal("age_low", { build: def.name });
  if (def.extractor && oreLocked(s, rules, def.extractor.item)) throw new Refusal("ore_unknown");
  if (def.max !== undefined && s.placed.filter((p) => p.build === def.id).length >= def.max) {
    throw new Refusal("too_many", { build: def.name, n: def.max });
  }
  if (a.plan) reach = false; // a ghost may be planned anywhere
  if (reach && s.player && dist(s.player, a) > rules.settings.placeReach) throw new Refusal("far", { n: rules.settings.placeReach });
  const cells = a.cells?.length ? a.cells.map((p) => ({ x: p.x, y: p.y })) : [{ x: a.x, y: a.y }];
  if (!cells.every((p) => finite(p.x, p.y))) throw new Refusal("unknown");
  const taken = new Set<string>();
  for (const p of s.placed) for (const k of p.cells) taken.add(tileKey(k.x, k.y));
  if (cells.some((p) => taken.has(tileKey(p.x, p.y)) || s.paths[tileKey(p.x, p.y)])) throw new Refusal("ground_taken");
  const blocked = c.view?.blocked?.(cells);
  if (blocked) throw new Refusal(blocked);
  if (def.needWater && c.view?.water) {
    // beside the water: one of the tiles around the cells is water
    const own = new Set(cells.map((p) => tileKey(p.x, p.y)));
    const ring = new Map<string, Point>();
    for (const p of cells) {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const k = tileKey(p.x + dx, p.y + dy);
          if (!own.has(k)) ring.set(k, { x: p.x + dx, y: p.y + dy });
        }
      }
    }
    if (!c.view.water([...ring.values()]).length) throw new Refusal("need_water", { build: def.name });
  }
  let supply: number | null = null;
  if (def.extractor && c.view?.near) {
    const ex = def.extractor;
    const mid = centerOf({ x: a.x, y: a.y, cells } as Placed); // the middle of the cells (a 3 x 3 mine)
    supply = c.view.near(mid.x, mid.y, ex.radius).filter((it) => {
      if (s.harvested[tileKey(it.x, it.y)] !== undefined) return false;
      return postRule(rules, ex, it.sheet, it.label) !== undefined;
    }).length;
    if (supply < ex.need) throw new Refusal(ex.fewCode ?? "few_trees", { n: supply, need: ex.need });
  }
  if (def.near) {
    // a monument goes near the camp: a built `near.of` within the radius
    const spot = centerOf({ x: a.x, y: a.y, cells } as Placed);
    const ok = s.placed.some((q) => q.built && q.build === def.near!.of && Math.hypot(centerOf(q).x - spot.x, centerOf(q).y - spot.y) <= def.near!.radius);
    if (!ok) throw new Refusal("near_camp", { build: def.name, of: buildOf(rules, def.near.of)?.name ?? def.near.of, n: def.near.radius });
  }
  // a monument in stages pays only its first stage now
  const factor = difficultyOf(s, rules).cost;
  const first = scaleCost(def.stages?.length ? def.stages[0].cost : def.cost, factor);
  const miss = a.plan ? null : missing(s.inventory, first); // a ghost is paid by deliveries
  if (miss) throw new Refusal("not_enough", { item: nameOf(rules, miss.id), need: miss.need, have: miss.have });
  if (!a.plan) {
    s.inventory = pay(s.inventory, first)!;
    for (const st of first) used(c, st.id, st.n);
  }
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
    ...(def.stages?.length ? { stage: 1 } : {}),
    ...(factor !== 1 ? { costFactor: factor } : {}),
    ...(a.plan && first.some((st) => st.n > 0) ? { due: first } : {}),
  };
  s.placed.push(p);
  c.events.push({ type: "placed", id: p.id, build: def.id });
  return p;
}

/**
 * The quarter plan: copies the buildings `ids` and the path tiles around them `dx`, `dy` tiles away.
 * The copies are building sites (the cost is paid now, from the bag). Everything or nothing.
 */
function stamp(c: Ctx, ids: number[], dx: number, dy: number) {
  const { s, rules } = c;
  if (!Array.isArray(ids) || !ids.length || ids.length > 60 || !finite(dx, dy)) throw new Refusal("unknown");
  if (!s.unlocks.some((id) => unlockOf(rules, id)?.effects.stamp)) throw new Refusal("need_plan");
  dx = Math.round(dx);
  dy = Math.round(dy);
  if (dx === 0 && dy === 0) throw new Refusal("unknown");
  const from = [...new Set(ids)].map((id) => placedOf(s, id));
  if (from.some((p) => !p || !p.built)) throw new Refusal("unknown");
  const src = from as Placed[];
  // the player stands near the new quarter
  let mx = 0, my = 0;
  for (const p of src) {
    const m = centerOf(p);
    mx += m.x;
    my += m.y;
  }
  const mid = { x: mx / src.length + dx, y: my / src.length + dy };
  if (s.player && dist(s.player, mid) > rules.settings.placeReach * 2) throw new Refusal("far", { n: rules.settings.placeReach * 2 });
  // the path tiles of the quarter: those inside the frame of the buildings, with 2 tiles around
  const xs = src.flatMap((p) => p.cells.map((k) => k.x)), ys = src.flatMap((p) => p.cells.map((k) => k.y));
  const [x0, x1, y0, y1] = [Math.min(...xs) - 2, Math.max(...xs) + 2, Math.min(...ys) - 2, Math.max(...ys) + 2];
  const tiles: Point[] = [];
  for (const k of Object.keys(s.paths)) {
    const [x, y] = k.split(",").map(Number);
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1) tiles.push({ x: x + dx, y: y + dy });
  }
  const made: number[] = [];
  for (const p of src) {
    const site = placeOne(c, { type: "place", build: p.build, x: p.x + dx, y: p.y + dy, r: p.r, cells: p.cells.map((k) => ({ x: k.x + dx, y: k.y + dy })) }, false);
    made.push(site.id);
  }
  const taken = new Set<string>();
  for (const p of s.placed) for (const k of p.cells) taken.add(tileKey(k.x, k.y));
  const fresh = tiles.filter((t) => !taken.has(tileKey(t.x, t.y)) && !s.paths[tileKey(t.x, t.y)]);
  // each kind is copied as it is (and paid)
  for (const kind of ["earth", "planks", "stone"] as const) {
    const same = fresh.filter((f) => kindOf(s.paths[tileKey(f.x - dx, f.y - dy)]) === kind);
    if (same.length) paths(c, same, true, kind);
  }
  c.events.push({ type: "stamped", ids: made });
}

/** The player holds E on a building site: `dt` seconds of work. */
function work(c: Ctx, id: number, dt: number) {
  const { s, rules } = c;
  const p = placedOf(s, id);
  if (!p || !finite(dt) || dt < 0) throw new Refusal("unknown");
  if (p.built) throw new Refusal("already_built");
  if (s.player && dist(s.player, centerOf(p)) > rules.settings.workReach + 1) throw new Refusal("far", { n: rules.settings.workReach });
  const def = buildOf(rules, p.build)!;
  if (def.salvage) return searchWreck(c, p, def, dt);
  if (p.due) {
    payFromBag(c, p);
    if (p.due) throw new Refusal("waiting_pieces", { item: nameOf(rules, p.due[0].id), n: p.due[0].n }, true);
  }
  buildOn(c, p, def, dt);
}

/** Work on a wreck: when it is done, it goes and the bag takes its pieces (a refusal while they do not fit). */
function searchWreck(c: Ctx, p: Placed, def: BuildDef, dt: number) {
  const { s, rules } = c;
  const progress = Math.min(1, p.progress + dt / def.seconds);
  if (progress < 1 - 1e-9) {
    p.progress = progress;
    return;
  }
  let inv = s.inventory;
  for (const st of def.salvage!) {
    const r = add(inv, rules.items, st.id, st.n);
    if (r.left > 0) throw new Refusal("bag_full");
    inv = r.inv;
  }
  s.inventory = inv;
  for (const st of def.salvage!) {
    made(c, st.id, st.n);
    c.events.push({ type: "gain", item: st.id, n: st.n });
  }
  s.placed = s.placed.filter((q) => q !== p);
  c.events.push({ type: "dismantled", id: p.id, build: p.build });
}

/**
 * Sets a building (see BuildConf). A setting that does not fit the building is refused with its reason,
 * and nothing changes. A building switched off lets its citizen go: it walks home and looks for another job.
 */
function configure(c: Ctx, id: number, set: BuildConfSet) {
  const { s, rules } = c;
  const p = placedOf(s, id);
  if (!p) throw new Refusal("unknown");
  const no = applyConf(rules, p, set);
  if (no) throw new Refusal(no.code, no.vars);
  if (isOff(p)) {
    for (const z of s.citizens) if (z.job === p.id) release(c, z);
  } else if (set.crew !== undefined) adjustCrew(c, p);
  c.events.push({ type: "configured", id });
}

/**
 * The crew wanted at `p` changed. More: the nearest free citizens that a path links to it come at once
 * (else the next one that is freed). Fewer: the last ones that came go, the ones the player sent last of all;
 * one that carries something puts it down first.
 */
function adjustCrew(c: Ctx, p: Placed) {
  const def = buildOf(c.rules, p.build);
  if (!def) return;
  const want = wantedOf(def, p);
  const crew = crewOf(c.s, p).filter((z) => !z.quit);
  if (crew.length > want) {
    const order = [...crew].sort((a, b) => Number(!!a.pinned) - Number(!!b.pinned) || (b.since ?? 0) - (a.since ?? 0) || b.id - a.id);
    for (const z of order.slice(0, crew.length - want)) {
      if (z.carry && z.carry.n > 0) z.quit = true;
      else release(c, z);
    }
  } else if (crew.length < want) {
    for (const z of crewOf(c.s, p)) delete z.quit; // one that was leaving stays: the crew grew again
    callCrew(c, p);
  }
}

/** The player sends this citizen to work at `postId`: it keeps that job (`pinned`). */
function assign(c: Ctx, id: number, postId: number) {
  const { s, rules } = c;
  const cit = s.citizens.find((z) => z.id === id);
  const post = placedOf(s, postId);
  const def = post && buildOf(rules, post.build);
  if (!cit || !post || !def || !post.built || placesOf(def) < 1 || isOff(post)) throw new Refusal("unknown");
  const crew = crewOf(s, post).filter((z) => z !== cit);
  if (crew.length >= placesOf(def)) throw new Refusal("post_full", { build: def.name, n: placesOf(def) });
  if (!route(s, cit.home, post.id, rules, c.view)) throw new Refusal("no_path_home", { build: def.name });
  if (cit.job !== null && cit.job !== post.id) release(c, cit);
  if (cit.job !== post.id) {
    const ex = def.extractor;
    takeJob(c, cit, post, ex ? bestDepotAny(c, post.id, ex.item) : null);
  }
  delete cit.quit;
  cit.pinned = true;
  // one more person is wanted here now (the crew the player asked for may be smaller)
  if (crewOf(s, post).length > wantedOf(def, post)) {
    const normal = def.role === "relay" ? placesOf(def) : Math.min(1, placesOf(def));
    const crewNow = crewOf(s, post).length;
    if (crewNow === normal) delete post.conf?.crew;
    else (post.conf ??= {}).crew = crewNow;
    if (post.conf && !Object.keys(post.conf).length) delete post.conf;
  }
  c.events.push({ type: "assigned", citizen: id, post: postId });
}

/** The player takes this citizen off its job: it goes home, and the automatic choice may give it another. */
function free(c: Ctx, id: number) {
  const cit = c.s.citizens.find((z) => z.id === id);
  if (!cit || cit.job === null) throw new Refusal("unknown");
  release(c, cit);
  c.events.push({ type: "freed", citizen: id });
}

/** Takes a building back, whole or not: what it cost and what it holds go to the bag, or nothing changes. */
function dismantle(c: Ctx, id: number) {
  const { s, rules } = c;
  const p = placedOf(s, id);
  const def = p && buildOf(rules, p.build);
  if (!p || !def || def.salvage) throw new Refusal("unknown"); // a wreck is searched, not taken back
  if (s.player && dist(s.player, centerOf(p)) > rules.settings.placeReach) throw new Refusal("far", { n: rules.settings.placeReach });
  if (p.built && def.ageUp !== undefined) throw new Refusal("keep_totem", { build: def.name });
  if (s.citizens.some((z) => z.home === id)) throw new Refusal("lived_in", { build: def.name });
  // a monument in stages gives back only the stages already paid
  const paid = def.stages?.length && p.stage !== undefined ? def.stages.slice(0, p.stage).flatMap((x) => x.cost) : def.cost;
  // (a ghost gives back only the pieces that were brought)
  const back = scaleCost(paid, p.costFactor).map((st) => {
    const owed = p.due?.find((x) => x.id === st.id)?.n ?? 0;
    return { id: st.id, n: st.n - owed };
  });
  for (const st of [...back, ...p.store, ...p.input]) if (st.n > 0) give(c, st.id, st.n);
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
 * `kind`: planks and cobbles are paid per tile of land, from the bag then the reserves; half of it
 * comes back when the tile is erased or improved.
 */
function paths(c: Ctx, tiles: Point[], on: boolean, kind: PathKind = "earth") {
  const { s, rules } = c;
  if (!Array.isArray(tiles) || !tiles.every((t) => finite(t?.x, t?.y))) throw new Refusal("unknown");
  const def = rules.settings.pathKinds[kind];
  if (!def) throw new Refusal("unknown");
  const taken = new Set<string>();
  if (on) for (const p of s.placed) for (const k of p.cells) taken.add(tileKey(k.x, k.y));
  const wet = new Set<string>();
  if (on && c.view?.water) for (const w of c.view.water(tiles)) wet.add(tileKey(w.x, w.y));
  let paid = 0; // tiles of land to pay
  const spent: { id: string; n: number }[] = []; // what the tiles taken off had cost
  const back = (old: PathTile, k: string) => {
    const o = rules.settings.pathKinds[kindOf(old)];
    if (o.item && !s.bridges[k]) addTo(spent, o.item, o.n ?? 0);
  };
  let n = 0;
  let water = 0; // tiles of water laid, or erased
  for (const t of tiles) {
    const k = tileKey(t.x, t.y);
    if (on) {
      const old = s.paths[k];
      if (taken.has(k) || !improves(old, kind)) continue;
      if (old) back(old, k);
      s.paths[k] = tileOf(kind);
      if (!old && wet.has(k)) {
        s.bridges[k] = true;
        water++;
      }
      if (!s.bridges[k]) paid++;
    } else {
      if (!s.paths[k]) continue;
      back(s.paths[k], k);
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
      if (water > bridgeLimit(s, rules)) throw new Refusal("too_much_water", { n: bridgeLimit(s, rules) });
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
  if (paid > 0 && def.item) {
    if (s.age < (def.age ?? 0)) throw new Refusal("age_low", { build: say(rules, `ui_path_${kind}`) });
    const need = paid * (def.n ?? 0), have = stockOf(s, rules, def.item);
    if (have < need) throw new Refusal("not_enough", { item: nameOf(rules, def.item), need, have });
    spend(c, def.item, need);
  }
  for (const st of spent) {
    const half = Math.floor(st.n / 2);
    if (half > 0) {
      give(c, st.id, half);
      unused(c, st.id, half);
    }
  }
  c.events.push({ type: "pathChanged", on, n, ...(water ? { water } : {}) });
}

/** Takes `n` of `item` from the bag, then from the reserves (the caller checked that they are there). */
function spend(c: Ctx, item: string, n: number) {
  const { s, rules } = c;
  const fromBag = Math.min(n, count(s.inventory, item));
  if (fromBag > 0) s.inventory = pay(s.inventory, [{ id: item, n: fromBag }])!;
  let left = n - fromBag;
  for (const p of s.placed) {
    if (left <= 0) break;
    if (!p.built || buildOf(rules, p.build)?.role !== "depot") continue;
    const k = Math.min(left, amountOf(p.store, item));
    if (k > 0) takeFrom(p.store, item, k);
    left -= k;
  }
  used(c, item, n);
}

// ---------- depot ----------

/** A reserve or a workshop built and near enough: what the hands can deposit in and take from. */
function depotOf(c: Ctx, id: number) {
  const p = placedOf(c.s, id);
  const def = p && buildOf(c.rules, p.build);
  if (!p || !def || !p.built || (def.role !== "depot" && def.role !== "workshop" && def.role !== "school")) throw new Refusal("no_depot");
  if (c.s.player && dist(c.s.player, centerOf(p)) > c.rules.settings.tableReach) throw new Refusal("far", { n: c.rules.settings.tableReach });
  return { p, def };
}

function deposit(c: Ctx, id: number, item: string, n: number) {
  const { s, rules } = c;
  const { p, def } = depotOf(c, id);
  if (!itemOf(rules, item) || !finite(n) || n <= 0) throw new Refusal("unknown");
  const have = count(s.inventory, item);
  if (have <= 0) throw new Refusal("not_enough", { item: nameOf(rules, item), need: Math.floor(n), have });
  // a workshop takes only its inputs, up to its input stock; a school takes the vials, up to its stock of each colour;
  // a reserve takes anything, up to its capacity
  let space: number;
  if (def.workshop) {
    if (!def.workshop.in.some((x) => x.id === item)) throw new Refusal("not_input", { build: def.name, item: nameOf(rules, item) });
    space = Math.max(0, def.workshop.inCap - (p.input.find((x) => x.id === item)?.n ?? 0));
  } else if (def.school) {
    if (!rules.unlocks.some((u) => u.cost.some((st) => st.id === item))) throw new Refusal("not_input", { build: def.name, item: nameOf(rules, item) });
    space = Math.max(0, def.school.inCap - amountOf(p.input, item));
  } else space = depotRoom(p, def);
  const put = Math.min(Math.floor(n), have, space);
  if (put <= 0) throw new Refusal("depot_full", { build: def.name });
  s.inventory = remove(s.inventory, item, put)!;
  const list = def.workshop || def.school ? p.input : p.store;
  const slot = list.find((x) => x.id === item);
  if (slot) slot.n += put;
  else list.push({ id: item, n: put });
  c.events.push({ type: "deposited", id, item, n: put });
}

function take(c: Ctx, id: number, item: string, n: number) {
  const { s, rules } = c;
  const { p, def } = depotOf(c, id);
  if (!itemOf(rules, item) || !finite(n) || n <= 0) throw new Refusal("unknown");
  const taking = def.school ? p.input : p.store; // a school gives its vials back
  const slot = taking.find((x) => x.id === item);
  if (!slot || slot.n <= 0) throw new Refusal("depot_empty", { item: nameOf(rules, item) });
  const got = Math.min(Math.floor(n), slot.n, room(s.inventory, rules.items, item));
  if (got <= 0) throw new Refusal("bag_full");
  s.inventory = add(s.inventory, rules.items, item, got).inv;
  slot.n -= got;
  if (slot.n <= 0) {
    if (def.school) p.input = p.input.filter((x) => x !== slot);
    else p.store = p.store.filter((x) => x !== slot);
  }
  c.events.push({ type: "taken", id, item, n: got });
  c.events.push({ type: "gain", item, n: got });
}

// ---------- research ----------

/** The most research waiting in the line. */
export const STUDY_LINE = 5;

/** Does a research start now? (its needs are done, and the age is there.) Says why not. */
function startRefusal(c: Ctx, u: UnlockDef): Refusal | null {
  const { s, rules } = c;
  for (const need of u.needs ?? []) {
    if (!s.unlocks.includes(need)) return new Refusal("needs_first", { name: u.name, need: unlockOf(rules, need)?.name ?? need });
  }
  if (u.age !== undefined && s.age < u.age) return new Refusal("research_age", { name: u.name, n: u.age });
  return null;
}

function research(c: Ctx, id: string) {
  const { s, rules } = c;
  const u = unlockOf(rules, id);
  if (!u) throw new Refusal("unknown");
  if (u.auto) throw new Refusal("auto_only", { name: u.name });
  if (s.unlocks.includes(id)) throw new Refusal("researched", { name: u.name });
  const no = startRefusal(c, u);
  if (no) throw no;
  if (s.research?.unlock === id) throw new Refusal("researching", { name: u.name });
  // the research running is put aside with the pieces it used: it goes on from there later (nothing is lost)
  if (s.research && Object.keys(s.research.fed).length) (s.kept ??= {})[s.research.unlock] = s.research.fed;
  s.studies = s.studies.filter((x) => x !== id);
  begin(c, id);
}

/** Starts a research: it goes on from the pieces it had already used when it was put aside. */
function begin(c: Ctx, id: string) {
  const { s } = c;
  s.research = { unlock: id, fed: s.kept?.[id] ?? {}, acc: 0 };
  if (s.kept) delete s.kept[id];
  c.events.push({ type: "researchStarted", unlock: id });
}

/**
 * Is this line of waiting researches in a good order? Each one needs researches done, or running,
 * or earlier in the line. Gives the first one that is not, with what it lacks.
 */
function lineProblem(s: GameState, rules: Rules, line: string[]): Refusal | null {
  const known = new Set([...s.unlocks, ...(s.research ? [s.research.unlock] : [])]);
  for (const id of line) {
    const u = unlockOf(rules, id)!;
    for (const need of u.needs ?? []) {
      if (!known.has(need)) return new Refusal("needs_first", { name: u.name, need: unlockOf(rules, need)?.name ?? need });
    }
    known.add(id);
  }
  return null;
}

/** Puts a research in the line of the next ones. With nothing running, it simply starts. */
function study(c: Ctx, id: string) {
  const { s, rules } = c;
  const u = unlockOf(rules, id);
  if (!u) throw new Refusal("unknown");
  if (u.auto) throw new Refusal("auto_only", { name: u.name });
  if (s.unlocks.includes(id)) throw new Refusal("researched", { name: u.name });
  if (s.research?.unlock === id || s.studies.includes(id)) throw new Refusal("study_twice", { name: u.name });
  if (!s.research && !s.studies.length) return research(c, id);
  if (s.studies.length >= STUDY_LINE) throw new Refusal("study_full", { n: STUDY_LINE });
  if (u.age !== undefined && s.age < u.age) throw new Refusal("research_age", { name: u.name, n: u.age });
  const line = [...s.studies, id];
  const no = lineProblem(s, rules, line);
  if (no) throw no;
  s.studies = line;
}

/** Takes a research out of the line: it had used nothing, so nothing is lost. */
function unstudy(c: Ctx, index: number) {
  const { s, rules } = c;
  if (!finite(index) || !s.studies[index]) throw new Refusal("unknown");
  const line = s.studies.filter((_, i) => i !== index);
  const no = lineProblem(s, rules, line);
  if (no) throw new Refusal("study_needed", { name: unlockOf(rules, s.studies[index])?.name ?? "" });
  s.studies = line;
}

/** Changes the place of a research in the line, as long as every one still comes after what it needs. */
function restudy(c: Ctx, from: number, to: number) {
  const { s, rules } = c;
  if (!finite(from, to) || !s.studies[from] || to < 0 || to >= s.studies.length) throw new Refusal("unknown");
  const line = [...s.studies];
  const [one] = line.splice(from, 1);
  line.splice(to, 0, one);
  const no = lineProblem(s, rules, line);
  if (no) throw no;
  s.studies = line;
}

/**
 * Stops the research running. The vials it had used are kept with it (`kept`): choosing it again goes on
 * from there. Nothing is given back to the bag, nothing is lost, and the bag never has to have room.
 */
function stopResearch(c: Ctx) {
  const { s } = c;
  const r = s.research;
  if (!r) throw new Refusal("unknown");
  if (Object.keys(r.fed).length) (s.kept ??= {})[r.unlock] = r.fed;
  s.research = null;
}

/** The next research of the line that can start, or nothing. */
function startNext(c: Ctx) {
  const { s, rules } = c;
  for (const id of s.studies) {
    const u = unlockOf(rules, id);
    if (!u || s.unlocks.includes(id)) {
      s.studies = s.studies.filter((x) => x !== id);
      return startNext(c);
    }
    if (startRefusal(c, u)) continue;
    s.studies = s.studies.filter((x) => x !== id);
    begin(c, id);
    return;
  }
}

/**
 * The research learns for `dt` seconds. A lesson takes one vial of the colour that is the most behind
 * (so the colours go together, in the proportion of the cost). The teachers add up: Ama, who takes
 * the vial from the bag (one per `teachSeconds`), and every school at work, which takes it from its
 * own stock (one per its `school.seconds`). A colour that nobody has stops the lesson.
 */
function stepResearch(c: Ctx, dt: number) {
  const { s, rules } = c;
  if (!s.research && s.studies.length) startNext(c);
  const r = s.research;
  if (!r) return;
  const u = unlockOf(rules, r.unlock);
  if (!u) {
    s.research = null;
    return;
  }
  const teach = rules.settings.teachSeconds;
  r.acc = Math.min(Math.max(0, r.acc), 1);
  for (let left = dt; left > 1e-9;) {
    const col = lessonColour(u, r);
    if (!col) break;
    const schools = teachingSchools(s, rules).filter((p) => amountOf(p.input, col.id) >= 1);
    const bag = count(s.inventory, col.id) >= 1;
    const rate = (bag ? 1 / teach : 0) + schools.reduce((n, p) => n + crewFactor(workingCount(s, p)) / buildOf(rules, p.build)!.school!.seconds, 0);
    if (rate <= 0) break; // the colour is missing: the lesson stops
    const toNext = (1 - r.acc) / rate;
    if (toNext > left + 1e-12) {
      r.acc += rate * left;
      break;
    }
    left -= toNext;
    r.acc = 0;
    // the vial comes from a school first (the fullest), else from the bag
    const from = [...schools].sort((a, b) => amountOf(b.input, col.id) - amountOf(a.input, col.id) || a.id - b.id)[0];
    if (from) from.input = from.input.map((x) => x.id === col.id ? { id: x.id, n: x.n - 1 } : x).filter((x) => x.n > 0);
    else s.inventory = remove(s.inventory, col.id, 1)!;
    used(c, col.id, 1, from?.id);
    r.fed[col.id] = (r.fed[col.id] ?? 0) + 1;
  }
  if (lessonColour(u, r)) return;
  s.research = null;
  learn(c, u);
  startNext(c);
}

/** A research is known: by the work of the village, or given by a plan of the capsule. */
function learn(c: Ctx, u: UnlockDef) {
  const { s } = c;
  s.unlocks.push(u.id);
  if (s.kept) delete s.kept[u.id];
  // after a plan of the capsule, a smaller bag researched later never shrinks the bigger one
  if (u.effects.bag !== undefined && (!s.ordersDone || u.effects.bag > s.inventory.size)) s.inventory = resize(s.inventory, u.effects.bag);
  c.events.push({ type: "unlocked", unlock: u.id, builds: u.effects.builds ?? [] });
}

// ---------- orders of the capsule ----------

function takeOrder(c: Ctx, id: string) {
  const { s, rules } = c;
  if (s.offer && offeredPlans(s, rules).length) throw new Refusal("order_choose");
  if (s.order) throw new Refusal("order_busy");
  if (!openOrders(s, rules).some((o) => o.id === id)) throw new Refusal("order_unknown");
  s.order = { id, held: 0 };
}

function dropOrder(c: Ctx) {
  if (!c.s.order) throw new Refusal("order_none");
  delete c.s.order;
}

/** No plan is wanted: they all stay to be researched the normal way. */
function refusePlans(c: Ctx) {
  const n = offeredPlans(c.s, c.rules).length;
  if (!n) throw new Refusal("plan_unknown");
  delete c.s.offer;
  c.s.plansRefused = (c.s.plansRefused ?? 0) + n;
}

/**
 * The plan chosen is known at once, whatever its age and the researches it needs. It leaves the
 * line of the next researches; if it was the one running, the next one starts.
 */
function choosePlan(c: Ctx, id: string) {
  const { s, rules } = c;
  const u = unlockOf(rules, id);
  if (!u || !offeredPlans(s, rules).includes(id)) throw new Refusal("plan_unknown");
  delete s.offer;
  s.studies = s.studies.filter((x) => x !== id);
  const running = s.research?.unlock === id;
  if (running) s.research = null;
  learn(c, u);
  if (running) startNext(c);
}

/** A fed village: when the meal is due and there is enough of the food in the reserves, the village eats it. */
function stepMeal(c: Ctx) {
  const { s, rules } = c;
  const f = fedEffect(s, rules);
  if (!f || (s.fedUntil ?? 0) > s.time || !s.citizens.length) return;
  const depots = s.placed.filter((p) => p.built && buildOf(rules, p.build)?.role === "depot");
  const need = mealSize(s, rules);
  if (depots.reduce((n, p) => n + amountOf(p.store, f.item), 0) < need) return;
  let left = need;
  for (const p of depots) {
    const take = Math.min(left, amountOf(p.store, f.item));
    if (take <= 0) continue;
    p.store = p.store.map((x) => x.id === f.item ? { id: x.id, n: x.n - take } : x).filter((x) => x.n > 0);
    left -= take;
  }
  used(c, f.item, need);
  s.fedUntil = s.time + rules.settings.mealSeconds;
  c.events.push({ type: "ate", item: f.item, n: need });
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
    stepMeal(c);
    stepNeeds(c); // life: needs, then production milestones
    stepMilestones(c, learn);
    stepRites(c, step);
    stepNurseries(c, step, fedFactor(s, rules));
    stepCitizens(c, step);
    stepOrder(c, step);
    prune(s, rules);
    pruneFlow(s, rules);
  }
  if (regrown.length) c.events.push({ type: "regrown", tiles: regrown });
}

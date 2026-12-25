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
import { convertFilters, roomFor as storeRoom } from "./stacks.ts";
import { addTo } from "./walking.ts";
import { intakeOf } from "./tableWork.ts";
import { giveBack, keepGrade } from "./grade.ts";
import { ground, groundBack } from "./terraform.ts";
import { baseCells, growDeposit, growOrder, grown, growSpent, newGrow, stepGrow } from "./growing.ts";
import { shoreTiles } from "./quarters.ts";
import { kindOf, stockOf } from "./roads.ts";
import { skillOf, takeSkill } from "./skills.ts";
// life systems
import { deletePlan, type LayHooks, savePlan, usePlan, usePrefab } from "./blueprint.ts";
import { payFromBag } from "./builders.ts";
import { difficultyOf, scaleCost } from "./difficulty.ts";
import { stepMilestones } from "./milestones.ts";
import { rulesOn } from "./planets.ts";
import { stepMeal } from "./meals.ts";
import { stepNeeds } from "./needs.ts";
import { stepGrowth } from "./growth.ts";
import { stepCity } from "./city.ts";
import { answerCity } from "./cityOrders.ts";
import { stepWolves } from "./wolves.ts";
import { stockPen } from "./herds.ts";
import { regrowFactor } from "./clock.ts";
import { buildOn, stepRites } from "./building.ts";
import { cloneForTick } from "./clone.ts";
import type { Ctx } from "./ctx.ts";
import { add, canAdd, count, emptyInventory, missing, pay, remove, room } from "./inventory.ts";
import { centerOf, reachTo, route, tileKey } from "./graph.ts";
import { bonusOf, regrowOf, stepNurseries, stepRegrowth, withFarm } from "./nourriture.ts";
import { searchSpot } from "./outings.ts";
import { answerVisit } from "./visits.ts";
import { stepOrder, updateObjectives } from "./objectives.ts";
import { gesture, hammerFactor, postOffer } from "./tools.ts";
import { availableBuilds, buildOf, harvestRuleFor, itemOf, nameOf, recipeOf, say, unlockOf } from "./rules.ts";
import { workingCount } from "./workshops.ts";
import { supplyAround } from "./supply.ts";
import { made, prune, unused, used } from "./stats.ts";
import { extractorOf } from "./levels.ts";
import { applyConf, crewOf, isOff, placesOf, pruneFlow, sharedRoom, wantedOf } from "./conf.ts";
import { takesHands } from "./handHelp.ts";
import { bestDepotAny, callCrew, takeJob } from "./jobs.ts";
import { amountOf, fedEffect, fedFactor, release } from "./walking.ts";
// machines
import { stepBelts } from "./belts.ts";
import { stepArms } from "./arms.ts";
import { stepPower } from "./power.ts";
import { stepRobots } from "./robots.ts";
import { levelUp, levelUpAll, reconvert, upgrade } from "./upgrade.ts";
import { dist, finite, give, placedOf, Refusal, spend } from "./common.ts";
import { canal } from "./canal.ts";
import { paths } from "./paths.ts";
import { embark, land } from "./sailing.ts";
import { railAction } from "./trainActions.ts";
import { stepTrains } from "./trains.ts";
import { closeViaduct, spanned, standing, stepViaducts } from "./viaduct.ts";
import { learn, research, restudy, stepResearch, stopResearch, study, unstudy } from "./research.ts";
import { choosePlan, dropOrder, refusePlans, takeOrder } from "./orderActions.ts";

export { lessonColour, researchStatus, STUDY_LINE } from "./research.ts";
import { depotRoom, MAX_STEP, stepCitizens } from "./workers.ts";
// World systems (fog, parts, villages, towns, launch)
import { stepWorld, worldAction } from "./world.ts";
import { fogOn, revealed } from "./fog.ts";
import { padRoom } from "./ending.ts";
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
  Rules,
  Stack,
  WorldView,
} from "./types.ts";

/** The save format. `save.ts` migrates older ones. */
export const STATE_VERSION = 8;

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
  if (fogOn(rules) && options.start) state.home = { ...options.start }; // the camp of the World systems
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

export { availableBuilds };

/** Gestures a plant needs now: fewer with the tool. */
export function hitsNeeded(rule: HarvestRule, s: GameState, rules: Rules): number {
  return Math.max(1, Math.ceil(rule.hits / gesture(rule, s, rules).speed));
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
const ROUTE_MEMORY = new WeakMap<object, { placed: object; routes: NonNullable<Ctx["routes"]>; graph?: Ctx["graph"] }>();

/** The actions that change neither the path tiles nor the cells of a building: the routes kept stay true after them. */
const KEEPS_ROUTES = new Set<Action["type"]>([
  "tick", "work", "harvest", "stock", "calm", "craft", "cancel", "deposit", "take", "research", "study", "unstudy", "restudy", "stopResearch", "configure", "assign", "free", "takeOrder", "dropOrder", "choosePlan", "refusePlans", "city",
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
  const c: Ctx = { s: action.type === "tick" && TICK_CLONE.fast ? cloneForTick(state) : structuredClone(state), rules: rulesOn(rules, state.planet), events: [], view: withFarm(view, state) };
  convertFilters(c.s, c.rules); // an older save
  const memory = ROUTE_MEMORY.get(state.paths);
  if (memory && memory.placed === state.placed) [c.routes, c.graph] = [memory.routes, memory.graph];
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
  if (KEEPS_ROUTES.has(action.type) && c.routes) ROUTE_MEMORY.set(c.s.paths, { placed: c.s.placed, routes: c.routes, graph: c.graph });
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
    case "calm":
      if (a.on) c.s.calm = true;
      else delete c.s.calm;
      return;
    case "stock":
      return stockPen(c, a.id, a.how);
    case "craft":
      return craft(c, a.recipe, a.n ?? 1);
    case "cancel":
      return cancel(c, a.index);
    case "place":
      return place(c, a);
    case "levelUp":
      return levelUp(c, a.id);
    case "levelUpAll":
      return levelUpAll(c, a.build);
    case "equip":
      return equip(c, a.id);
    case "work":
      return work(c, a.id, a.dt);
    case "dismantle":
      return dismantle(c, a.id, a.earth);
    case "path":
      return paths(c, a.tiles, a.on, a.kind, a.earth, a.high);
    case "growOrder":
      return growOrder(c, a.id, a.units);
    case "grown":
      return grown(c, a.id, a.answer);
    case "ground":
      return ground(c, a.tool, a.tiles, a.level, a.coat);
    case "groundBack":
      return groundBack(c, a);
    case "canal":
      return canal(c, a.tiles, a.on, a.high);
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
    case "visit":
      return answerVisit(c, a.n);
    case "search":
      return searchSpot(c, a.n);
    case "upgrade": // machines
      return upgrade(c, a.id, a.build, a.cells, (id) => availableBuilds(c.s, c.rules).some((b) => b.id === id));
    case "growth":
      if (a.on) delete c.s.noGrowth;
      else c.s.noGrowth = true;
      return;
    case "city":
      return answerCity(c, a.give);
    case "reconvert":
      return reconvert(c, a.id, a.into, a.cells, (id) => availableBuilds(c.s, c.rules).some((b) => b.id === id));
    // life systems
    case "difficulty": {
      const d = c.rules.difficulties?.find((x) => x.id === a.id);
      if (!d) throw new Refusal("unknown");
      c.s.difficulty = d.id;
      return;
    }
    case "skill":
      return takeSkill(c, a.id);
    case "rail": {
      const no = railAction(c, a);
      if (no) throw new Refusal(no.code, no.vars);
      return;
    }
    case "embark":
    case "land": {
      const no = a.type === "embark" ? embark(c) : land(c);
      if (no) throw new Refusal(no.code, no.vars);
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
    default: {
      const no = worldAction(c, a); // World systems
      if (no === undefined) throw new Refusal("unknown");
      if (no) throw new Refusal(no.code, no.vars);
    }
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
  const tool = gesture(rule, s, rules);
  const reach = rules.settings.harvestReach + tool.reach;
  if (s.player && dist(s.player, a) > reach + 0.5) throw new Refusal("far", { n: reach });
  if (s.time - s.lastGesture < rules.settings.gestureSeconds * 0.9) throw new Refusal("gesture_busy");

  const own = c.view?.amount?.(a.x, a.y);
  const total = own !== undefined && own > 0 ? Math.floor(own) : rule.gives.n;
  const taken = s.hits[key] ?? 0;
  const step = Math.ceil(rule.gives.n / hitsNeeded(rule, s, rules)) + tool.more + (skillOf(s, rules)?.harvest ?? 0); // pieces per gesture: more with the tool
  const n = Math.min(step, total - taken);
  const r = add(s.inventory, rules.items, rule.gives.id, n);
  if (r.left > 0) throw new Refusal("bag_full");
  s.lastGesture = s.time;
  takePlant(c, a, rule, total, n, r.inv);
  // a held click: the same gesture takes the neighbours that give the same thing, as long as the bag has room
  for (const near of (a.near ?? []).slice(0, NEAR_MOST)) {
    if (!finite(near.x, near.y) || Math.hypot(near.x - a.x, near.y - a.y) > 1.5 || tileKey(near.x, near.y) in s.harvested) continue;
    const other = harvestRuleFor(rules, near.sheet, near.label);
    if (other?.gives?.id !== rule.gives.id) continue;
    const all = c.view?.amount?.(near.x, near.y) ?? other.gives.n;
    const m = Math.min(Math.ceil(other.gives.n / hitsNeeded(other, s, rules)), all - (s.hits[tileKey(near.x, near.y)] ?? 0));
    const got = add(s.inventory, rules.items, rule.gives.id, m);
    if (got.left === 0 && m > 0) takePlant(c, near, other, all, m, got.inv);
  }
}

/** Neighbours taken by one gesture of a held click, at most. */
const NEAR_MOST = 2;

/** `n` pieces of one plant go into the bag (`bag`: the bag with them); the plant falls when it has given all. */
function takePlant(c: Ctx, a: { x: number; y: number }, rule: HarvestRule, total: number, n: number, bag: GameState["inventory"]) {
  const { s, rules } = c;
  const item = rule.gives!.id, key = tileKey(a.x, a.y), taken = s.hits[key] ?? 0;
  s.inventory = bag;
  made(c, item, n);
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
    const also = rule.also; // the second thing of the plant comes down with it (the resin of a pine)
    if (also) {
      const g = add(s.inventory, rules.items, also.id, also.n);
      s.inventory = g.inv;
      if (g.left < also.n) {
        made(c, also.id, also.n - g.left);
        c.events.push({ type: "gain", item: also.id, n: also.n - g.left });
      }
    }
    // now and then a plant hides something more (the same plant of the same world always does)
    const find = rule.find;
    if (find && (((s.seed ?? 1) ^ Math.imul(a.x, 73856093) ^ Math.imul(a.y, 19349663)) >>> 0) % find.every === 0) {
      const g = add(s.inventory, rules.items, find.id, find.n);
      s.inventory = g.inv;
      if (g.left < find.n) c.events.push({ type: "gain", item: find.id, n: find.n - g.left }, { type: "found", item: find.id });
    }
  } else s.hits[key] = taken + n;
  c.events.push({ type: "gesture", x: a.x, y: a.y, item, n, done, regrow: regrowOf(s, rule, key) });
  c.events.push({ type: "gain", item, n });
}

// ---------- tools of the posts ----------

/** Gives a post a spare set of the player's best tool of its family: paid like the tool, from the bag then the reserves. */
function equip(c: Ctx, id: number) {
  const { s, rules } = c;
  const p = placedOf(s, id);
  if (!p) throw new Refusal("unknown");
  const tool = postOffer(s, rules, p);
  const bill = rules.recipes.find((r) => r.out.id === tool?.id)?.in;
  if (!tool || !bill) throw new Refusal("no_gear");
  for (const st of bill) {
    const have = stockOf(s, rules, st.id);
    if (have < st.n) throw new Refusal("not_enough", { item: nameOf(rules, st.id), need: st.n, have });
  }
  for (const st of bill) spend(c, st.id, st.n);
  p.gear = tool.id;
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
  if (rec.needs && !s.unlocks.includes(rec.needs)) throw new Refusal("needs_first", { name: rec.name, need: unlockOf(rules, rec.needs)?.name ?? rec.needs });
  if (rec.at !== "hand") {
    // a table part of a growing building counts too, but not while a worker makes a batch on it
    const all = s.placed.filter((p) => p.built && (p.build === rec.at || buildOf(rules, p.build)?.tableOf === rec.at));
    const tables = all.filter((p) => p.build === rec.at || p.cycle === undefined || !workingCount(s, p));
    const name = buildOf(rules, rec.at)?.name ?? rec.at;
    if (!all.length) throw new Refusal("no_table", { build: name });
    if (!tables.length) throw new Refusal("table_busy", { build: name });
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
    const sub = rules.recipes.find((r) => r.out.id === ing.id && (r.at === "hand" || r.at === at) && !r.optional && (!r.needs || c.s.unlocks.includes(r.needs)));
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
  if (def.max !== undefined && s.placed.filter((p) => p.build === def.id && !p.part).length >= def.max) {
    throw new Refusal("too_many", { build: def.name, n: def.max });
  }
  if (a.plan) reach = false; // a ghost may be planned anywhere
  if (reach && s.player && dist(s.player, a) > rules.settings.placeReach) throw new Refusal("far", { n: rules.settings.placeReach });
  const cells = a.cells?.length ? a.cells.map((p) => ({ x: p.x, y: p.y })) : [{ x: a.x, y: a.y }];
  if (!cells.every((p) => finite(p.x, p.y))) throw new Refusal("unknown");
  const taken = new Set<string>();
  for (const p of s.placed) for (const k of p.cells) taken.add(tileKey(k.x, k.y));
  if (!cells.every((p) => revealed(s, rules, p.x, p.y))) throw new Refusal("in_fog");
  if (cells.some((p) => taken.has(tileKey(p.x, p.y)) || s.paths[tileKey(p.x, p.y)])) throw new Refusal("ground_taken");
  const blocked = c.view?.blocked?.(c.view ? standing(rules, def.id, cells, c.view) : cells);
  if (blocked) throw new Refusal(blocked);
  // a page that grades its land: the building gets a flat plot, or the place is refused
  const plot = c.view?.plot?.(cells, s, a.r);
  if (plot?.refused) throw new Refusal(plot.refused, { gap: plot.gap, allowed: plot.allowed });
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
    supply = supplyAround(s, rules, c.view, ex, mid)!;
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
    ...(def.herd ? { heads: 0 } : {}),
    age: s.age,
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
  if (def.houses && c.view?.water?.(shoreTiles(cells[0] ?? a)).length) p.shore = true;
  const over = c.view && spanned(rules, def.id, cells, s, c.view);
  if (over) p.over = over;
  if (plot) keepGrade(s, plot);
  if (def.grows) p.grow = newGrow((s.seed + p.id * 7919) >>> 0, plot?.level ?? c.view?.growLand?.(s).level(p.x, p.y) ?? 0, cells.length);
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
  // the parts of a growing building are not copied on their own
  const from = [...new Set(ids)].map((id) => placedOf(s, id)).filter((p) => !p?.part);
  if (!from.length || from.some((p) => !p || !p.built)) throw new Refusal("unknown");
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
  // a grown building is copied as it was placed
  const [x0, x1, y0, y1] = [Math.min(...xs) - 2, Math.max(...xs) + 2, Math.min(...ys) - 2, Math.max(...ys) + 2];
  const tiles: Point[] = [];
  for (const k of Object.keys(s.paths)) {
    const [x, y] = k.split(",").map(Number);
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1) tiles.push({ x: x + dx, y: y + dy });
  }
  const made: number[] = [];
  for (const p of src) {
    const site = placeOne(c, { type: "place", build: p.build, x: p.x + dx, y: p.y + dy, r: p.r, cells: baseCells(p).map((k) => ({ x: k.x + dx, y: k.y + dy })) }, false);
    made.push(site.id);
  }
  const taken = new Set<string>();
  for (const p of s.placed) for (const k of p.cells) taken.add(tileKey(k.x, k.y));
  const fresh = tiles.filter((t) => !taken.has(tileKey(t.x, t.y)) && !s.paths[tileKey(t.x, t.y)]);
  // each kind is copied as it is (and paid)
  for (const kind of ["earth", "planks", "gravel", "stone", "flagstone", "asphalt", "rail", "erail"] as const) { // a belt is drawn again by hand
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
  const def = buildOf(rules, p.build)!, hands = takesHands(rules, def, p);
  if (p.built && !hands) throw new Refusal("already_built");
  const hammer = hammerFactor(s, rules);
  if (s.player && dist(s.player, centerOf(p)) > rules.settings.workReach + hammer.reach + 1) throw new Refusal("far", { n: rules.settings.workReach });
  if (hands) return void (p.helped = s.time + rules.settings.handHelp!.hold);
  if (def.salvage) return searchWreck(c, p, def, dt);
  if (p.due) {
    payFromBag(c, p);
    if (p.due) throw new Refusal("waiting_pieces", { item: nameOf(rules, p.due[0].id), n: p.due[0].n }, true);
  }
  buildOn(c, p, def, dt * hammer.speed * (skillOf(s, rules)?.build ?? 1));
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
  // the parts of a growing building share its people: the numbers given may not pass them
  if (p.part && typeof set?.crew === "number") {
    const given = s.placed.filter((q) => q.id !== p.id && q.part?.of === p.part!.of && !isOff(q)).reduce((n, q) => n + (q.conf?.crew ?? 0), 0);
    const left = Math.max(0, (p.part.crew ?? 1) - given);
    if (set.crew > left) throw new Refusal("crew_too_big", { build: buildOf(rules, p.build)?.name ?? "", n: left });
  }
  const before = buildOf(rules, p.build);
  for (const id of Array.isArray(set?.recipes) ? set.recipes : []) {
    const r = recipeOf(rules, id), needs = r?.needs;
    if (needs && !s.unlocks.includes(needs)) throw new Refusal("needs_first", { name: r!.name, need: unlockOf(rules, needs)?.name ?? needs });
  }
  const no = applyConf(rules, p, set);
  if (no) throw new Refusal(no.code, no.vars);
  // a table part whose recipes change: a batch of a recipe unticked goes back to the input, and what no ticked
  // recipe needs goes back to the player (what was made stays for the porters)
  if (before?.tableOf && set.recipes !== undefined) {
    if (p.build !== before.id && p.cycle !== undefined) {
      for (const st of before.workshop!.in) addTo(p.input, st.id, st.n);
      delete p.cycle;
    }
    const takes = new Set(intakeOf(rules, p)!.in.map((x) => x.id));
    for (const st of p.input) if (!takes.has(st.id)) give(c, st.id, st.n);
    p.input = p.input.filter((x) => takes.has(x.id));
    delete p.enough;
    delete p.stopped;
  }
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
    if (p.part) lendCrew(c, p, want - crew.length);
    callCrew(c, p);
  }
}

/** A part asks for `more` people and its building has none free: the parts without a number give theirs. */
function lendCrew(c: Ctx, p: Placed, more: number) {
  let need = more - sharedRoom(c.s, p);
  for (const q of c.s.placed) {
    if (need <= 0) return;
    if (q.id === p.id || q.part?.of !== p.part!.of || q.conf?.crew !== undefined) continue;
    for (const z of crewOf(c.s, q).filter((z) => !z.pinned).slice(0, need)) {
      if (z.carry && z.carry.n > 0) z.quit = true;
      else release(c, z);
      need--;
    }
  }
}

/** The player sends this citizen to work at `postId`: it keeps that job (`pinned`). */
function assign(c: Ctx, id: number, postId: number) {
  const { s, rules } = c;
  const cit = s.citizens.find((z) => z.id === id);
  const post = placedOf(s, postId);
  const def = post && buildOf(rules, post.build);
  if (!cit || !post || !def || !post.built || placesOf(def, post) < 1 || isOff(post)) throw new Refusal("unknown");
  const crew = crewOf(s, post).filter((z) => z !== cit);
  if (crew.length >= placesOf(def, post)) throw new Refusal("post_full", { build: def.name, n: placesOf(def, post) });
  // one already at work in another part of the same building moves: it takes no new place
  const moves = cit.job !== null && post.part !== undefined && placedOf(s, cit.job)?.part?.of === post.part.of;
  if (cit.job !== post.id && !moves && sharedRoom(s, post) <= 0) throw new Refusal("post_full", { build: def.name, n: post.part!.crew ?? 1 });
  if (!route(s, cit.home, post.id, rules, c.view)) throw new Refusal("no_path_home", { build: def.name });
  if (cit.job !== null && cit.job !== post.id) release(c, cit);
  if (cit.job !== post.id) {
    const ex = extractorOf(def, post);
    takeJob(c, cit, post, ex ? bestDepotAny(c, post.id, ex.item) : null);
  }
  delete cit.quit;
  cit.pinned = true;
  // one more person is wanted here now (the crew the player asked for may be smaller)
  if (crewOf(s, post).length > wantedOf(def, post)) {
    const normal = def.role === "relay" || post.part ? placesOf(def, post) : Math.min(1, placesOf(def, post));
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
function dismantle(c: Ctx, id: number, earth?: [number, number, number | null][]) {
  const { s, rules } = c;
  const p = placedOf(s, id);
  const def = p && buildOf(rules, p.build);
  if (!p || !def || def.salvage) throw new Refusal("unknown"); // a wreck is searched, not taken back
  if (p.part) throw new Refusal("part_of", { name: buildOf(rules, placedOf(s, p.part.of)?.build ?? "")?.name ?? "" });
  if (s.player && reachTo(p, s.player) > rules.settings.placeReach) throw new Refusal("far", { n: rules.settings.placeReach });
  if (p.built && def.ageUp !== undefined) throw new Refusal("keep_totem", { build: def.name });
  if (s.citizens.some((z) => z.home === id)) throw new Refusal("lived_in", { build: def.name });
  // a monument in stages gives back only the stages already paid
  const paid = def.stages?.length && p.stage !== undefined ? def.stages.slice(0, p.stage).flatMap((x) => x.cost) : def.cost;
  // (a ghost gives back only the pieces that were brought)
  const back = scaleCost(paid, p.costFactor).map((st) => {
    const owed = p.due?.find((x) => x.id === st.id)?.n ?? 0;
    return { id: st.id, n: st.n - owed };
  });
  // the parts of a growing building go with it, with what they hold
  const parts = s.placed.filter((q) => q.part?.of === p.id);
  for (const st of [...back, ...growSpent(rules, p), ...[p, ...parts].flatMap((q) => [...q.store, ...q.input])]) if (st.n > 0) give(c, st.id, st.n);
  closeViaduct(s, p);
  s.placed = s.placed.filter((q) => q !== p && !parts.includes(q)); // its worker sees that the post is gone and walks home
  // the ground stays flat, unless the placing is being undone
  if (earth?.every(([x, y]) => finite(x, y))) giveBack(s, earth);
  c.events.push({ type: "dismantled", id, build: p.build });
}

// ---------- depot ----------

/** A reserve or a workshop built and near enough: what the hands can deposit in and take from. */
function depotOf(c: Ctx, id: number) {
  const p = placedOf(c.s, id);
  const def = p && buildOf(c.rules, p.build);
  if (!p || !def || !p.built || (def.role !== "depot" && def.role !== "workshop" && def.role !== "school" && def.role !== "launchpad" && !def.power?.fuel && !def.grows)) throw new Refusal("no_depot");
  if (c.s.player && reachTo(p, c.s.player) > c.rules.settings.tableReach) throw new Refusal("far", { n: c.rules.settings.tableReach });
  return { p, def };
}

function deposit(c: Ctx, id: number, item: string, n: number) {
  const { s, rules } = c;
  const { p, def } = depotOf(c, id);
  if (!itemOf(rules, item) || !finite(n) || n <= 0) throw new Refusal("unknown");
  const have = count(s.inventory, item);
  if (have <= 0) throw new Refusal("not_enough", { item: nameOf(rules, item), need: Math.floor(n), have });
  if (def.grows) {
    const put = growDeposit(c, p, item, n, have);
    if (put > 0) {
      s.inventory = remove(s.inventory, item, put)!;
      c.events.push({ type: "deposited", id, item, n: put });
      return;
    }
    if (def.role !== "depot") throw new Refusal("not_input", { build: def.name, item: nameOf(rules, item) });
  }
  // a generator takes its fuel
  // a workshop takes only its inputs, up to its input stock; a school takes the vials, up to its stock of each colour;
  // a reserve takes anything, up to its capacity
  let space: number;
  if (def.workshop) {
    const w = intakeOf(rules, p)!;
    if (!w.in.some((x) => x.id === item)) throw new Refusal("not_input", { build: def.name, item: nameOf(rules, item) });
    space = Math.max(0, (w.caps?.[item] ?? w.inCap) - (p.input.find((x) => x.id === item)?.n ?? 0));
  } else if (def.school) {
    if (!rules.unlocks.some((u) => u.cost.some((st) => st.id === item))) throw new Refusal("not_input", { build: def.name, item: nameOf(rules, item) });
    space = Math.max(0, def.school.inCap - amountOf(p.input, item));
  } else if (def.power?.fuel) {
    if (def.power.fuel.item !== item) throw new Refusal("not_input", { build: def.name, item: nameOf(rules, item) });
    space = Math.max(0, rules.settings.fuelCap - amountOf(p.input, item));
  } else if (def.role === "launchpad") space = padRoom(rules, p, item);
  else if (def.role === "depot") {
    if (p.conf?.stacks && !(item in p.conf.stacks)) throw new Refusal("not_input", { build: def.name, item: nameOf(rules, item) });
    space = storeRoom(rules, p, item);
  } else space = depotRoom(p, def);
  const put = Math.min(Math.floor(n), have, space);
  if (put <= 0) throw new Refusal("depot_full", { build: def.name });
  s.inventory = remove(s.inventory, item, put)!;
  const list = def.workshop || def.school || def.power?.fuel ? p.input : p.store;
  const slot = list.find((x) => x.id === item);
  if (slot) slot.n += put;
  else list.push({ id: item, n: put });
  c.events.push({ type: "deposited", id, item, n: put });
}

function take(c: Ctx, id: number, item: string, n: number) {
  const { s, rules } = c;
  const { p, def } = depotOf(c, id);
  if (!itemOf(rules, item) || !finite(n) || n <= 0) throw new Refusal("unknown");
  const taking = def.school || def.power?.fuel ? p.input : p.store; // a school gives its vials back, a generator its fuel
  const slot = taking.find((x) => x.id === item);
  if (!slot || slot.n <= 0) throw new Refusal("depot_empty", { item: nameOf(rules, item) });
  const got = Math.min(Math.floor(n), slot.n, room(s.inventory, rules.items, item));
  if (got <= 0) throw new Refusal("bag_full");
  s.inventory = add(s.inventory, rules.items, item, got).inv;
  slot.n -= got;
  if (slot.n <= 0) {
    if (def.school || def.power?.fuel) p.input = p.input.filter((x) => x !== slot);
    else p.store = p.store.filter((x) => x !== slot);
  }
  c.events.push({ type: "taken", id, item, n: got });
  c.events.push({ type: "gain", item, n: got });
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
    stepCity(c, step); // the rank, the city's lessons and orders
    stepResearch(c, step);
    stepMeal(c);
    stepNeeds(c); // life: needs, then production milestones
    stepMilestones(c, learn);
    stepGrowth(c, step, () => {
      const open = new Set(availableBuilds(c.s, c.rules).map((b) => b.id));
      return (id) => open.has(id);
    });
    stepRites(c, step);
    stepPower(c, step); // machines: fuel, then belts and robots after the people
    stepNurseries(c, step, fedFactor(s, rules));
    stepRegrowth(c, step);
    stepWolves(c);
    stepCitizens(c, step);
    stepRobots(c, step);
    stepBelts(c, step);
    stepViaducts(c);
    stepArms(c, step);
    stepTrains(c, step);
    stepOrder(c, step);
    stepGrow(c, step);
    stepWorld(c, step); // World systems
    prune(s, rules);
    pruneFlow(s, rules);
  }
  if (regrown.length) c.events.push({ type: "regrown", tiles: regrown });
}

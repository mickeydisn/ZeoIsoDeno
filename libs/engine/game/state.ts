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

import { convertFilters } from "./goods/stacks.ts";
import { ground, groundBack } from "./land/terraform.ts";
import { growOrder, grown } from "./growing/growing.ts";
import { growRemove } from "./growing/remove.ts";
import { growFlag } from "./quarters/ways.ts";
import { chooseBonus } from "./goals/choices.ts";
import { planDrop, planSave, planUse } from "./quarters/plans.ts";
import { orderMayor, planMayor } from "./cityMayor/orders.ts";
import { withSelf } from "./cityMayor/self.ts";
import { sendAway } from "./people/homes.ts";
import { convertGrown } from "./growing/redo.ts";
import { takeSkill } from "./research/skills.ts";
// life systems
import { bringSite, firstSite } from "./sites/siteStatus.ts";
import { bringRise, cancelRise } from "./sites/rise.ts";
import { rulesOn } from "./land/planets.ts";
import { answerCity } from "./towns/cityOrders.ts";
import { stockPen } from "./work/herds.ts";
import { cloneForHand, cloneForTick } from "./saves/clone.ts";
import { reshare } from "./reshare.ts";
import type { Ctx } from "./ctx.ts";
import { emptyInventory } from "./goods/inventory.ts";
import { withFarm } from "./day/nourriture.ts";
import { searchSpot } from "./towns/outings.ts";
import { answerVisit, declineVisit } from "./towns/visits.ts";
import { updateObjectives } from "./goals/objectives.ts";
import { gesture } from "./work/tools.ts";
import { say } from "./rules.ts";
import { bestCrew } from "./people/jobs.ts";
// machines
import { levelUp, levelUpAll, reconvert, upgrade } from "./sites/upgrade.ts";
import { finite, placedOf, Refusal } from "./common.ts";
import { repave } from "./streets/repave.ts";
import { paths } from "./roads/paths.ts";
import { cancelRoad, orderRoad } from "./roads/works.ts";
import { monoAction } from "./mono/actions.ts";
import { wireAction } from "./current/wires.ts";
import { savedAtlas } from "./mayor/see/atlas.ts";
import { moveMonument } from "./sites/move.ts";
import { research, restudy, stopResearch, study, unstudy, knowStart } from "./research/research.ts";
import { choosePlan, dropOrder, refusePlans, takeOrder } from "./orderActions.ts";

export { researchStatus, STUDY_LINE } from "./research/research.ts";
// World systems (fog, parts, villages, towns, launch)
import { worldAction } from "./world.ts";
import { recorded } from "./history/record.ts";
import { startHistory } from "./history/sample.ts";
import { fogOn } from "./land/fog.ts";
import type { Action, GameEvent, GameState, HarvestRule, Point, Rules, WorldView } from "./types.ts";

/** The save format. `save.ts` migrates older ones. */
import { assign, configure, dismantle, equip, free, place, work } from "./state/build.ts";
import { hitsNeeded, oreLocked } from "./state/common.ts";
import { cancel, craft } from "./state/craft.ts";
import { deposit, take } from "./state/depot.ts";
import { harvest } from "./state/harvest.ts";
import { tick } from "./state/time.ts";
import { availableBuilds, buildOf, openBuilds } from "./rules/lookup.ts";

export const STATE_VERSION = 11;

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
  knowStart(state, rules);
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

export { hitsNeeded } from "./state/common.ts";

// ---------- reduce ----------

/**
 * Routes between buildings are kept from one tick to the next, because a tick changes neither the
 * paths nor the buildings. The memory belongs to a state: it is found again from the `paths` of the
 * state that comes back from `reduce`, and only if its `placed` list is the same one. A tick and the
 * actions of KEEPS_ROUTES hand the memory on; a build, a path... start again from nothing. It only saves time: it never changes a result.
 */
const ROUTE_MEMORY = new WeakMap<object, { placed: object; routes?: Ctx["routes"]; graph?: Ctx["graph"] }>();

/** What the searches of the ways share for this very state, when it is known (graph.ts). */
export function graphOf(s: GameState): Ctx["graph"] {
  const known = ROUTE_MEMORY.get(s.paths);
  return known?.placed === s.placed ? known.graph : undefined;
}

/** The actions that change neither the path tiles nor the cells of a building: the routes kept stay true after them. */
const KEEPS_ROUTES = new Set<Action["type"]>([
  "tick", "work", "harvest", "stock", "calm", "craft", "cancel", "deposit", "take", "research", "study", "unstudy", "restudy", "stopResearch", "configure", "assign", "free", "takeOrder", "dropOrder", "choosePlan", "refusePlans", "city", "declineVisit", "siteFirst", "chooseBonus", "planSave", "planUse", "planDrop", "mayor", "mayorPlan", "road", "roadCancel", "atlas",
]);

/** The ops of the monorail that leave the track, the signals and the stations as they are. */
const monoKeepsRoutes = (a: Action) => a.type === "mono" && ["train", "removeTrain", "orders", "hold", "rename"].includes(a.op);

/** `fast: false` makes a tick copy the whole state like the other actions (the test compares the two). */
export const TICK_CLONE = { fast: true };

function ctxFor(state: GameState, action: Action, rules: Rules, view: WorldView | undefined): Ctx {
  // time changes little of the state: a tick copies only that (see clone.ts), as the setting, the stock and the work of a building; the other actions copy all but the tiles and the routes
  const c: Ctx = { s: copyFor(state, action.type), rules: rulesOn(rules, state.planet), events: [], view: withFarm(view, state) };
  convertFilters(c.s, c.rules); // an older save
  convertGrown(c.s, c.rules);
  return c;
}

/** The refusal `reduce` would answer to `action`, or null: for who only asks, as the hand does at each tile, the state it would give is not made ready. */
export function refusalOf(state: GameState, action: Exclude<Action, { type: "move" }>, rules: Rules, view?: WorldView): Extract<GameEvent, { type: "refused" }> | null {
  const c = ctxFor(state, action, rules, view);
  try {
    handle(c, action);
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    return { type: "refused", action: action.type, reason: e.code, text: say(rules, e.code, e.vars) };
  }
  return null;
}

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
    const at = { x: action.x, y: action.y }, me = action.who === "mayor" ? state.mayor?.self : undefined;
    return { state: me ? { ...state, mayor: { ...state.mayor!, self: { ...me, at } } } : { ...state, player: at }, events: [] };
  }
  const c = ctxFor(state, action, rules, view), memory = ROUTE_MEMORY.get(state.paths);
  if (memory && memory.placed === state.placed) [c.routes, c.graph] = [memory.routes, memory.graph];
  if (c.rules.settings.history.step) startHistory(c.s);
  try {
    // the hands of the mayor of a game are not the player's
    if (action.who === "mayor") withSelf(c, () => handle(c, action));
    else handle(c, action);
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    if (e.keep) {
      // this refusal taught something (an ore was touched): keep it
      updateObjectives(c);
      shareBack(state, c.s, action);
      return { state: c.s, events: [...c.events, { type: "refused", action: action.type, reason: e.code, text: say(rules, e.code, e.vars) }] };
    }
    // a refusal changes nothing: give back the state we were given
    return {
      state,
      events: [{ type: "refused", action: action.type, reason: e.code, text: say(rules, e.code, e.vars) }],
    };
  }
  updateObjectives(c);
  recorded(c, action, state);
  shareBack(state, c.s, action);
  if ((KEEPS_ROUTES.has(action.type) || monoKeepsRoutes(action)) && (c.routes || c.graph)) ROUTE_MEMORY.set(c.s.paths, { placed: c.s.placed, routes: c.routes, graph: c.graph });
  return { state: c.s, events: c.events };
}

/** The actions that change no more than time does (people sent or freed, the stock and the work of a building, the monorail): the light copy of a tick (clone.ts). */
const LIGHT = new Set<Action["type"]>(["tick", "mayorPlan", "configure", "take", "deposit", "work", "mono", "wire", "atlas"]);

function copyFor(s: GameState, type: Action["type"]): GameState {
  if (!TICK_CLONE.fast) return structuredClone(s);
  return LIGHT.has(type) ? cloneForTick(s) : cloneForHand(s);
}

/** A tick shares what it leaves as it was from the start; the other actions copy everything, then give it back. */
function shareBack(before: GameState, after: GameState, action: Action): void {
  if (action.type !== "tick" || !TICK_CLONE.fast) reshare(before, after);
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
    case "moveMonument":
      return moveMonument(c, a);
    case "levelUp":
      return levelUp(c, a.id);
    case "levelUpAll":
      return levelUpAll(c, a.build);
    case "equip":
      return equip(c, a.id);
    case "siteBring":
      return bringSite(c, a.id);
    case "siteFirst":
      return firstSite(c, a.id, a.on);
    case "riseBring":
      return bringRise(c, a.id);
    case "riseCancel":
      return cancelRise(c, a.id);
    case "work":
      return work(c, a.id, a.dt);
    case "dismantle":
      return dismantle(c, a);
    case "path":
      return paths(c, a.tiles, a.on, a.kind, a.earth, a.high);
    case "repave":
      return repave(c, a.tiles, a.kind, a.back);
    case "road":
      orderRoad(c, { tiles: a.tiles, kind: a.kind, width: a.width, flat: a.flat, by: "player", paid: true });
      return;
    case "roadCancel":
      return cancelRoad(c, a.id, a.back);
    case "growOrder":
      return growOrder(c, a.id, a.units);
    case "grown":
      return grown(c, a.id, a.answer);
    case "growFlag":
      return growFlag(c, a.id, a.at);
    case "mayor":
      return orderMayor(c, a);
    case "atlas": {
      const { atlas } = savedAtlas(a.atlas);
      if (!atlas) throw new Refusal("unknown");
      c.s.atlas = atlas;
      return;
    }
    case "mayorPlan":
      return planMayor(c, a);
    case "growRemove":
      return growRemove(c, a.id, a.units);
    case "sendAway":
      return sendAway(c, a.id, a.kind, a.n);
    case "ground":
      return ground(c, a.tool, a.tiles, a.level, a.coat);
    case "groundBack":
      return groundBack(c, a);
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
    case "configure":
      return configure(c, a.id, a.set);
    case "assign":
      return assign(c, a.citizen, a.post);
    case "bestCrew": {
      const p = placedOf(c.s, a.id);
      if (!p?.built || !bestCrew(c, p)) throw new Refusal("no_better_crew");
      return;
    }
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
    case "declineVisit":
      return declineVisit(c, a.n);
    case "search":
      return searchSpot(c, a.n);
    case "upgrade": // machines
      return upgrade(c, a.id, a.build, a.cells, (id) => openBuilds(c.s, c.rules).some((b) => b.id === id));
    case "chooseBonus":
      return chooseBonus(c, a.build, a.option);
    case "planSave":
      return planSave(c, a.id, a.name);
    case "planUse":
      return planUse(c, a.id, a.plan);
    case "planDrop":
      return planDrop(c, a.plan);
    case "growth":
      if (a.on) delete c.s.noGrowth;
      else c.s.noGrowth = true;
      return;
    case "city":
      return answerCity(c, a.give);
    case "reconvert":
      return reconvert(c, a.id, a.into, a.cells, (id) => openBuilds(c.s, c.rules).some((b) => b.id === id));
    // life systems
    case "difficulty": {
      const d = c.rules.difficulties?.find((x) => x.id === a.id);
      if (!d) throw new Refusal("unknown");
      c.s.difficulty = d.id;
      return;
    }
    case "skill":
      return takeSkill(c, a.id);
    case "mono": {
      const no = monoAction(c, a);
      if (no) throw new Refusal(no.code, no.vars);
      return;
    }
    case "wire": {
      const no = wireAction(c, a);
      if (no) throw new Refusal(no.code, no.vars);
      return;
    }
    default: {
      const no = worldAction(c, a); // World systems
      if (no === undefined) throw new Refusal("unknown");
      if (no) throw new Refusal(no.code, no.vars);
    }
  }
}

export { MAX_TICK } from "./state/time.ts";

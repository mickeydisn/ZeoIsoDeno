/** Placing, building and working the buildings and their posts, and dismantling them (moved from state.ts). */

import { carrierOffer, equipCarriers } from "../carriers/carrierGear.ts";
import { startLimit } from "../goods/limits.ts";
import { clearGround, siteRefused } from "../land/clearing.ts";
import { addTo } from "../goods/piles.ts";
import { dismiss } from "../people/leaving.ts";
import { intakeOf } from "../work/tableWork.ts";
import { giveBack, keepGrade } from "../land/gradeEarth.ts";
import { shareHands } from "../growing/parts.ts";
import { shoreTiles } from "../quarters/quarters.ts";
import { skillOf } from "../research/skills.ts";
import { payFromBag } from "../sites/builders.ts";
import { orderRise } from "../sites/rise.ts";
import { scaleCost } from "../day/difficulty.ts";
import { firesOf, isFire } from "../people/arrivals.ts";
import { dismantleWhy, refundOf, stow, withParts } from "../sites/takeDown.ts";
import { buildOn, costFactorOf } from "../sites/building.ts";
import type { Ctx } from "../ctx.ts";
import { add, count, pay } from "../goods/inventory.ts";
import { centerOf, route, tileKey } from "../roads/graph.ts";
import { hammerFactor, postOffer } from "../work/tools.ts";
import { availableBuilds, buildOf, nameOf, recipeOf, unlockOf } from "../rules/lookup.ts";
import { supplyAround } from "../goods/supply.ts";
import { campRefusal } from "../quarters/room.ts";
import { made, used } from "../goods/stats.ts";
import { extractorOf } from "../sites/levels.ts";
import { applyConf, crewOf, isOff, placesOf, usualOf, wantedOf } from "../conf.ts";
import { takesHands } from "../work/handHelp.ts";
import { bestDepotAny, callCrew, takeJob } from "../people/jobs.ts";
import { bedsOf } from "../research/effects.ts";
import { release } from "../people/leaving.ts";
import { dist, finite, give, placedOf, Refusal } from "../common.ts";
import { nearOk, nearsOf } from "../sites/move.ts";
import { closeViaduct, spanned, standing } from "../water/viaduct.ts";
import { revealed } from "../land/fog.ts";
import type { Action, BuildConfSet, BuildDef, Placed, Point } from "../types.ts";
import { oreLocked } from "./common.ts";
import { monoTaken } from "../mono/look.ts";
import { dropQuarter, refundStations } from "../mono/actions.ts";
import { newGrow } from "../growing/lookup.ts";

// ---------- tools of the posts ----------

/** Equips the carriers of a storage (carrierGear.ts), or orders for a post a spare set of the player's best tool of its family: paid like the tool, brought if lacking (rise.ts). */
export function equip(c: Ctx, id: number) {
  const { s, rules } = c;
  const p = placedOf(s, id);
  if (!p) throw new Refusal("unknown");
  // a storage with carriers: their equipment
  const gear = carrierOffer(s, rules, p);
  if (gear) return equipCarriers(c, p, gear);
  const tool = postOffer(s, rules, p);
  const bill = rules.recipes.find((r) => r.out.id === tool?.id)?.in;
  if (!tool || !bill) throw new Refusal("no_gear");
  orderRise(c, p, { kind: "equip", tool: tool.id }, bill);
}

// ---------- place and build ----------

export function place(c: Ctx, a: Extract<Action, { type: "place" }>) {
  placeOne(c, a, true);
}

/** Puts one building site on the map (`reach`: the player must be near it). Returns it. */
export function placeOne(c: Ctx, a: Extract<Action, { type: "place" }>, reach: boolean): Placed {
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
  if (cells.some((p) => taken.has(tileKey(p.x, p.y)) || s.paths[tileKey(p.x, p.y)] || monoTaken(s).has(tileKey(p.x, p.y)))) throw new Refusal("ground_taken");
  const blocked = siteRefused(c.view, c.view ? standing(rules, def.id, cells, c.view) : cells);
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
  const camp = campRefusal(s, rules, c.view, def, cells);
  if (camp) throw new Refusal(camp.code, camp.vars);
  // what grew there is gone: a post does not count what it stands on
  clearGround(s, c.view, cells);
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
    if (!nearOk(s, rules, def, spot)) throw new Refusal("near_camp", { build: def.name, of: nearsOf(s, rules, def).name, n: def.near.radius });
  }
  // a monument in stages pays only its first stage now
  const factor = costFactorOf(s, rules);
  const first = scaleCost(def.stages?.length ? def.stages[0].cost : def.cost, factor);
  // a plan is paid by deliveries alone; else the bag gives what it has and the rest is brought (builders.ts)
  const paid = a.plan ? [] : first.map((st) => ({ id: st.id, n: Math.min(st.n, count(s.inventory, st.id)) })).filter((st) => st.n > 0);
  if (paid.length) {
    s.inventory = pay(s.inventory, paid)!;
    for (const st of paid) used(c, st.id, st.n);
  }
  const owed = first.map((st) => ({ id: st.id, n: st.n - (paid.find((x) => x.id === st.id)?.n ?? 0) })).filter((st) => st.n > 0);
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
    ...(owed.length ? { due: owed } : {}),
  };
  if (def.houses && c.view?.water?.(shoreTiles(cells[0] ?? a)).length) p.shore = true;
  const over = c.view && spanned(rules, def.id, cells, s, c.view);
  if (over) p.over = over;
  if (plot) keepGrade(s, plot);
  if (def.grows) p.grow = newGrow((s.seed + p.id * 7919) >>> 0, plot?.level ?? c.view?.growLand?.(s).level(p.x, p.y) ?? 0, cells.length);
  startLimit(rules, p);
  s.placed.push(p);
  c.events.push({ type: "placed", id: p.id, build: def.id });
  return p;
}

/** The player holds E on a building site: `dt` seconds of work. */
export function work(c: Ctx, id: number, dt: number) {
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
export function configure(c: Ctx, id: number, set: BuildConfSet) {
  const { s, rules } = c;
  const p = placedOf(s, id);
  if (!p) throw new Refusal("unknown");
  const before = buildOf(rules, p.build);
  for (const id of Array.isArray(set?.recipes) ? set.recipes : []) {
    const r = recipeOf(rules, id), needs = r?.needs;
    if (needs && !s.unlocks.includes(needs)) throw new Refusal("needs_first", { name: r!.name, need: unlockOf(rules, needs)?.name ?? needs });
  }
  const no = applyConf(rules, p, set);
  if (no) throw new Refusal(no.code, no.vars);
  // all the beds open is the same as no limit
  if (p.conf?.beds !== undefined && p.conf.beds >= bedsOf(s, rules, p, true)) {
    delete p.conf.beds;
    if (!Object.keys(p.conf).length) delete p.conf;
  }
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
  if (set.crew !== undefined) shareOf(c, p);
  if (isOff(p)) {
    for (const z of s.citizens) if (z.job === p.id) release(c, z);
  } else if (set.crew !== undefined) adjustCrew(c, p);
  c.events.push({ type: "configured", id });
}

/** The crew of a workshop in a growing building changed: the places of the halls go round. */
function shareOf(c: Ctx, p: Placed) {
  const of = p.part && placedOf(c.s, p.part.of);
  if (of) shareHands(c, of);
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
  if (crew.length > want) dismiss(c, p, want);
  else if (crew.length < want) {
    for (const z of crewOf(c.s, p)) delete z.quit; // one that was leaving stays: the crew grew again
    callCrew(c, p);
  }
}

/** The player sends this citizen to work at `postId`: it keeps that job (`pinned`). */
export function assign(c: Ctx, id: number, postId: number) {
  const { s, rules } = c;
  const cit = s.citizens.find((z) => z.id === id);
  const post = placedOf(s, postId);
  const def = post && buildOf(rules, post.build);
  if (!cit || !post || !def || !post.built || placesOf(def, post) < 1 || isOff(post)) throw new Refusal("unknown");
  const crew = crewOf(s, post).filter((z) => z !== cit);
  if (crew.length >= placesOf(def, post)) throw new Refusal("post_full", { build: def.name, n: placesOf(def, post) });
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
    const normal = usualOf(def, post);
    const crewNow = crewOf(s, post).length;
    if (crewNow === normal) delete post.conf?.crew;
    else (post.conf ??= {}).crew = crewNow;
    if (post.conf && !Object.keys(post.conf).length) delete post.conf;
    shareOf(c, post);
  }
  c.events.push({ type: "assigned", citizen: id, post: postId });
}

/** The player takes this citizen off its job: it goes home, and the automatic choice may give it another. */
export function free(c: Ctx, id: number) {
  const cit = c.s.citizens.find((z) => z.id === id);
  if (!cit || cit.job === null) throw new Refusal("unknown");
  release(c, cit);
  c.events.push({ type: "freed", citizen: id });
}

/** Takes a building back, whole or not: what it cost and what it holds go to the bag, or nothing changes. */
export function dismantle(c: Ctx, { id, earth, remote, lose }: Extract<Action, { type: "dismantle" }>) {
  const { s, rules } = c;
  const p = placedOf(s, id);
  const def = p && buildOf(rules, p.build);
  if (!p || !def) throw new Refusal("unknown");
  const no = dismantleWhy(s, rules, p, { remote, lose });
  if (no) throw new Refusal(no.code, no.vars);
  // the parts of a growing building go with it, with what they hold; the bag takes it all, then the reserves
  const parts = withParts(s, p), back = refundOf(s, rules, p), put = stow(s, rules, p);
  s.inventory = put.inventory;
  for (const d of put.stores) placedOf(s, d.id)!.store = d.store;
  for (const st of back) {
    const n = st.n - (put.lost.find((x) => x.id === st.id)?.n ?? 0);
    if (n > 0) c.events.push({ type: "gain", item: st.id, n });
  }
  const fire = p.built && isFire(def);
  closeViaduct(s, p);
  refundStations(c, p.id); // its monorail stations go with it
  dropQuarter(s, p.id);
  s.placed = s.placed.filter((q) => !parts.includes(q)); // its worker sees that the post is gone and walks home
  // the ground stays flat, unless the placing is being undone
  if (earth?.every(([x, y]) => finite(x, y))) giveBack(s, earth);
  c.events.push({ type: "dismantled", id, build: p.build });
  if (fire && !firesOf(s, rules).length) c.events.push({ type: "lastFire" });
}

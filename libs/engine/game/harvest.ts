/**
 * The plants of a post and the phases of a harvester: what a post takes from around it (nearest first), and
 * gather -> toPlant -> cut -> fromPlant, until the load is full and goes to a reserve (delivery.ts).
 */
import { paceFactor, walkFactor, yieldExtra } from "./quarterBonus.ts";
import { wayFrom } from "./inside.ts";
import { limitWhy } from "./limits.ts";
import { mine } from "./cutPlants.ts";
import type { Ctx } from "./ctx.ts";
import { paceOf } from "./dayRules.ts";
import { gearFactor } from "./tools.ts";
import { crewSkill } from "./skills.ts";
import { extractorOf, levelSpeed } from "./levels.ts";
import { nightFactor } from "./light.ts";
import { needsFactor } from "./needs.ts";
import { centerOf, tileKey } from "./graph.ts";
import { regrowOf, seedComing, seedsOf } from "./nourriture.ts";
import { isOff } from "./conf.ts";
import { powerFactor } from "./power.ts";
import { buildOf, goneCode, goneWhy, nameOf, postRule } from "./rules.ts";
import { picked } from "./stats.ts";
import { takesOf, fedFactor, postsFactor, speedOf } from "./effects.ts";
import { goTo, RETRY, walk, why } from "./walking.ts";
import { placedOf } from "./kinds.ts";
import { release } from "./leaving.ts";
import { bringLoad } from "./delivery.ts";
import type { Citizen, ExtractorDef, HarvestRule, Placed, Point, WorldView } from "./types.ts";

/** The shortest cutting gesture, in game seconds (the walk is taken off the time of a piece, never more than that). */
const MIN_CUT = 0.8;

type NearPlant = ReturnType<NonNullable<WorldView["near"]>>[number];
/** A plant that can be taken now: how far from the post's middle, its pieces, when it grows back. */
type Plant = { x: number; y: number; d: number; n: number; regrow: number | null; rule: HarvestRule };

/** Game seconds of one piece at a post (the walk out, the cut and the walk back together). */
export function pieceSeconds(c: Ctx, ex: ExtractorDef, post: Placed, cit: Citizen): number {
  return 60 / (ex.perMin * postsFactor(c.s, c.rules, post) * gearFactor(c.rules, post) * levelSpeed(buildOf(c.rules, post.build), post) * crewSkill(c.s, c.rules, post) * fedFactor(c.s, c.rules) * nightFactor(c, post) * needsFactor(c.s, c.rules) * paceOf(c.rules, cit) * paceFactor(c.s, c.rules, post, [], cit));
}

/** Seconds the worker needs to walk from where it stands back to its post. */
function backSeconds(c: Ctx, cit: Citizen, post: Placed): number {
  const mid = centerOf(post);
  return Math.hypot(cit.x - mid.x, cit.y - mid.y) / (speedOf(c.s, c.rules) * paceOf(c.rules, cit) * walkFactor(c.s, c.rules, cit));
}

// ---------- the plants around a post ----------

/** What a plant is for a post: its rule when it can be taken now, "coming" when it grows back, null when it gives nothing. */
function ruleNow(c: Ctx, ex: ExtractorDef, pl: NearPlant): HarvestRule | "coming" | null {
  const rule = postRule(c.rules, ex, pl.sheet, pl.label);
  if (!rule?.gives) return null;
  const until = c.s.harvested[tileKey(pl.x, pl.y)];
  if (until !== undefined) return until !== null ? "coming" : null;
  return rule;
}

function plantOf(c: Ctx, pl: NearPlant, rule: HarvestRule, d: number): Plant {
  return { x: pl.x, y: pl.y, d, n: pl.n ?? rule.gives!.n, regrow: regrowOf(c.s, rule, tileKey(pl.x, pl.y), c.rules), rule };
}

/** The plants in reach of the post that give the post's item and are alive (the nearest first, then by place). */
function plantsOf(c: Ctx, post: Placed, ex: ExtractorDef, mid: Point = centerOf(post)) {
  const alive: Plant[] = []; // (`mid`: a big post, 3 x 3, takes from the plants around its middle)
  let coming = false;
  for (const pl of c.view?.near?.(mid.x, mid.y, ex.radius) ?? []) {
    const rule = ruleNow(c, ex, pl);
    if (rule === "coming") coming = true;
    else if (rule) alive.push(plantOf(c, pl, rule, Math.hypot(pl.x - mid.x, pl.y - mid.y)));
  }
  alive.sort((a, b) => a.d - b.d || a.x - b.x || a.y - b.y);
  return { alive, coming };
}

/** Is there water on the straight way from `mid` to `p`? */
export function crossesWater(c: Ctx, mid: Point, p: Point): boolean {
  const n = Math.ceil(Math.hypot(p.x - mid.x, p.y - mid.y));
  return !!c.view?.water?.(Array.from({ length: n }, (_, i) => ({ x: Math.round(mid.x + (p.x - mid.x) * (i + 1) / n), y: Math.round(mid.y + (p.y - mid.y) * (i + 1) / n) }))).length;
}

/** For a part that reaches far: true when the plant is close to its post, or no water lies on the straight way to it. */
function dryWay(c: Ctx, post: Placed, own: number, mid: Point) {
  return (p: Point) => !post.part || Math.hypot(p.x - mid.x, p.y - mid.y) <= own || !crossesWater(c, mid, p);
}

/**
 * The plant a worker walks to: the nearest one alive that no other worker is going to.
 * "regrow": none now but some grow back; "gone": none and none coming back.
 */
function pickPlant(c: Ctx, post: Placed, ex: ExtractorDef, cit: Citizen) {
  const taken = new Set(c.s.citizens.filter((z) => z !== cit && z.target).map((z) => tileKey(z.target!.x, z.target!.y)));
  // a part that reaches far is searched ring by ring (the near plants first, most walks are short), and nobody
  // walks across water to a plant beyond the reach of a single post
  const own = post.part ? buildOf(c.rules, post.build)!.extractor!.radius : ex.radius, mid = centerOf(post);
  const dry = dryWay(c, post, own, mid);
  let alive: Plant[] = [], coming = false, free: Plant | undefined;
  for (let radius = Math.min(own, ex.radius);; radius = Math.min(radius * 2, ex.radius)) {
    ({ alive, coming } = plantsOf(c, post, { ...ex, radius }));
    free = alive.find((p) => !taken.has(tileKey(p.x, p.y)) && dry(p));
    if (free || radius >= ex.radius) break;
  }
  if (free) return free;
  return alive.length || coming || seedComing(c, centerOf(post), ex.radius, ex.item) ? "regrow" as const : "gone" as const; // (all alive ones are being cut by others: wait)
}

/** One piece is taken from this plant: it is marked taken once all its pieces are gone (true then). */
function takePiece(c: Ctx, post: Placed, ex: ExtractorDef, plant: Plant): boolean {
  const s = c.s;
  const key = tileKey(plant.x, plant.y);
  const taken = (s.hits[key] ?? 0) + 1;
  const done = taken >= plant.n;
  if (done) {
    mine(s, "harvested")[key] = plant.regrow === null ? null : s.time + plant.regrow;
    delete mine(s, "hits")[key];
    seedsOf(c, plant.rule);
  } else mine(s, "hits")[key] = taken;
  c.events.push({ type: "plantTaken", post: post.id, x: plant.x, y: plant.y, item: ex.item, done, regrow: plant.regrow });
  return done;
}

/** Takes one piece from the plant at `at` (false: it is gone; "more": it still has pieces). The plant disappears once all its pieces are taken. */
function takeAt(c: Ctx, post: Placed, ex: ExtractorDef, at: Point): false | "more" | "last" {
  // a part that reaches far looks at that one tile, not at all it reaches again
  const mid = post.part ? at : centerOf(post);
  const best = plantsOf(c, post, post.part ? { ...ex, radius: 0 } : ex, mid).alive.find((p) => p.x === at.x && p.y === at.y);
  if (!best) return false;
  return takePiece(c, post, ex, best) ? "last" : "more";
}

/** Is a plant the post can take alive in its reach now? (a post marked gone may have one again) */
export function plantInReach(c: Ctx, post: Placed, ex: ExtractorDef): boolean {
  const mid = centerOf(post), own = post.part ? buildOf(c.rules, post.build)!.extractor!.radius : ex.radius;
  return plantsOf(c, post, ex, mid).alive.some(dryWay(c, post, own, mid));
}

/**
 * One piece for a post, taken from the nearest plant alive around it: the plant is marked taken
 * once all its pieces are gone (it grows back after its `regrow`, or never for a rock).
 *   "ok"     a piece was taken (or the world is unknown: nothing to take from, the post works);
 *   "regrow" no plant now, but some grow back or a seed is in the ground: wait;
 *   "gone"   no plant alive and none coming back: the post is dry for good.
 */
export function takeFromGround(c: Ctx, post: Placed, ex: ExtractorDef): "ok" | "regrow" | "gone" {
  const near = c.view?.near;
  if (!near) return "ok";
  let best: Plant | null = null;
  let coming = false;
  const mid = centerOf(post); // a big post (3 x 3) takes from the plants around its middle
  // (one pass for the nearest, no sorted list: called often, also by far.ts)
  for (const pl of near(mid.x, mid.y, ex.radius)) {
    const rule = ruleNow(c, ex, pl);
    if (rule === "coming") coming = true;
    if (!rule || rule === "coming") continue;
    const d = Math.hypot(pl.x - mid.x, pl.y - mid.y);
    if (!best || d < best.d || (d === best.d && (pl.x < best.x || (pl.x === best.x && pl.y < best.y)))) best = plantOf(c, pl, rule, d);
  }
  if (!best) return coming || seedComing(c, mid, ex.radius, ex.item) ? "regrow" : "gone";
  takePiece(c, post, ex, best);
  return "ok";
}

// ---------- the phases of a harvester ----------

/** The citizen's post and what it takes there; null when it has none any more (the citizen is then let go). */
function atPost(c: Ctx, cit: Citizen): { post: Placed; ex: ExtractorDef } | null {
  const post = cit.job === null ? undefined : placedOf(c.s, cit.job);
  const ex = post && extractorOf(buildOf(c.rules, post.build), post);
  if (!post || !ex || isOff(post)) {
    release(c, cit);
    return null;
  }
  return { post, ex };
}

/** At the post: takes pieces until the load is full, then brings it to a reserve. */
export function gather(c: Ctx, cit: Citizen, dt: number) {
  const at = atPost(c, cit);
  if (!at) return;
  const { post, ex } = at;
  if (cit.quit && !(cit.carry && cit.carry.n > 0)) return release(c, cit); // the crew was cut: leaves with empty hands
  if (post.supply !== null && post.supply < ex.need) {
    cit.why = why(ex.fewCode ?? "few_trees", { n: post.supply, need: ex.need });
    return;
  }
  if (powerFactor(c.s, c.rules, post) <= 0) { // machines
    cit.why = why("no_power");
    return;
  }
  const cap = takesOf(c.s, c.rules, cit, post);
  const carry = cit.carry ?? (cit.carry = { id: ex.item, n: 0 });
  // enough in the reserves: nothing more is taken (what is in the hands is brought)
  if (post.enough) {
    cit.why = limitWhy(c.rules, post);
    if (carry.n === 0) return;
  }
  // (one that must leave only takes what it carries to the reserve)
  if (carry.n < cap && !cit.quit && !post.enough && !fillHands(c, cit, post, ex, dt, cap)) return;
  bringLoad(c, cit, post, ex, dt);
}

/** Takes more pieces for hands not yet full. True when the load is to be brought to a reserve now. */
function fillHands(c: Ctx, cit: Citizen, post: Placed, ex: ExtractorDef, dt: number, cap: number): boolean {
  const carry = cit.carry!;
  cit.why = null;
  if (!c.view?.near) takeOnTheSpot(c, cit, post, ex, dt, cap);
  else if (goToPlant(c, cit, post, ex, dt)) return false;
  if (carry.n < cap && !post.empty) return false;
  // a worker just arrived at a post marked gone looks round once (RETRY) before it leaves: plants may be back
  if (post.empty === goneCode(ex) && !ex.restPerMin && cit.timer > 0 && cit.timer < RETRY) return false;
  if (post.empty && !nothingLeft(c, cit, post.empty, ex)) return false;
  cit.timer = RETRY; // choose a depot now
  return true;
}

/** No world to walk in (a test without plants): the piece comes at once, the worker stays at the post. */
function takeOnTheSpot(c: Ctx, cit: Citizen, post: Placed, ex: ExtractorDef, dt: number, cap: number) {
  const carry = cit.carry!;
  cit.timer += dt;
  const unit = pieceSeconds(c, ex, post, cit);
  while (cit.timer >= unit && carry.n < cap) {
    const took = takeFromGround(c, post, ex);
    if (took !== "ok") {
      post.empty = took === "gone" ? goneCode(ex) : "plants_regrow";
      cit.timer = unit - RETRY; // look again in a second
      break;
    }
    delete post.empty;
    cit.timer -= unit;
    taken(c, carry, ex.item, post);
  }
}

/** One piece in the hands, with what the yield bonus of the quarter adds. */
export function taken(c: Ctx, carry: { n: number }, item: string, post: Placed): void {
  const n = 1 + yieldExtra(c.s, c.rules, post, 1);
  carry.n += n;
  for (let i = 0; i < n; i++) picked(c, item, post.id);
}

/**
 * The worker walks to the nearest plant alive in reach, cuts it, and brings the piece back (phases toPlant, cut,
 * fromPlant). True when it left; a post found empty looks again after RETRY.
 */
function goToPlant(c: Ctx, cit: Citizen, post: Placed, ex: ExtractorDef, dt: number): boolean {
  cit.timer += dt;
  if (post.empty && cit.timer < RETRY) return false;
  const pick = pickPlant(c, post, ex, cit);
  if (typeof pick !== "string") {
    delete post.empty;
    cit.target = { x: pick.x, y: pick.y };
    // out of a growing building by its paths
    const out = wayFrom(c.s, post, centerOf(post), pick, false);
    goTo(c, cit, "toPlant", [{ x: cit.x, y: cit.y }, ...out?.slice(1) ?? [], { x: pick.x, y: pick.y }]);
    return true;
  }
  post.empty = pick === "gone" ? goneCode(ex) : "plants_regrow";
  cit.timer = 0;
  return false;
}

/** The post has nothing to give: says why. True when a partial load is in hand, to carry to the depot rather than keep. */
function nothingLeft(c: Ctx, cit: Citizen, code: string, ex: ExtractorDef): boolean {
  cit.why = code === goneCode(ex) ? goneWhy(c.rules, ex) : why(code, { item: nameOf(c.rules, ex.item) });
  if (cit.carry!.n > 0) return true;
  // nothing in hand: a post whose plants will never come back lets its worker go
  // a slow seam keeps its worker: its pockets come back (`restPerMin`)
  if (code === goneCode(ex) && !ex.restPerMin) release(c, cit);
  return false;
}

export function toPlant(c: Ctx, cit: Citizen, dt: number) {
  const at = atPost(c, cit);
  if (!at) return;
  cit.timer += dt;
  if (!walk(c, cit, dt)) return;
  // arrived: the cut lasts what is left of the piece's time once the way back is taken off (at least MIN_CUT)
  cit.phase = "cut";
  cit.timer = Math.min(cit.timer, pieceSeconds(c, at.ex, at.post, cit) - backSeconds(c, cit, at.post) - MIN_CUT);
}

export function cut(c: Ctx, cit: Citizen, dt: number) {
  const at = atPost(c, cit);
  if (!at) return;
  const { post, ex } = at;
  cit.timer += dt;
  if (cit.timer < pieceSeconds(c, ex, post, cit) - backSeconds(c, cit, post)) return;
  // the piece is taken from the plant (if another taker or a regrow did not remove it meanwhile), and carried back
  const got = cit.target ? takeAt(c, post, ex, cit.target) : false;
  if (got) {
    const carry = cit.carry ?? (cit.carry = { id: ex.item, n: 0 });
    taken(c, carry, ex.item, post);
    // the plant still has pieces and the hands are not full: cut again before walking back (the walk is shared by the pieces)
    if (got === "more" && carry.n < takesOf(c.s, c.rules, cit, post) && !cit.quit) {
      cit.timer -= pieceSeconds(c, ex, post, cit);
      return;
    }
  }
  delete cit.target;
  const into = wayFrom(c.s, post, centerOf(post), cit, false)?.reverse();
  goTo(c, cit, "fromPlant", [{ x: cit.x, y: cit.y }, ...into ?? [centerOf(post)]]);
}

export function fromPlant(c: Ctx, cit: Citizen, dt: number) {
  const post = cit.job === null ? undefined : placedOf(c.s, cit.job);
  if (!post || isOff(post)) return release(c, cit);
  if (!walk(c, cit, dt)) return;
  cit.phase = "gather";
  cit.timer = (cit.carry?.n ?? 0) >= takesOf(c.s, c.rules, cit, post) ? RETRY : 0; // a full load looks for a depot at once
}

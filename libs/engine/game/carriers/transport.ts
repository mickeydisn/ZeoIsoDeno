/**
 * The transporter (`BuildDef.carry`): one person at a block of a mining or harvest quarter who only takes what the posts
 * of that quarter got out to the nearest reserve with room. He works as the carriers of that reserve do (their load,
 * the equipment of their storage, its stables, the researches), then faster (`carry.speed`) and with more (`carry.load`).
 * He walks the loop of porters.ts: toWork (the post) -> handle (load) -> toStore -> handle (drop).
 */
import type { Ctx } from "../ctx.ts";
import { isOff } from "../conf.ts";
import { beltDrains } from "../machines/belts.ts";
import { bestStoreDepot, noStoreWhy } from "../goods/destinations.ts";
import { capLoad, carryOf } from "../research/effects.ts";
import { haulOf } from "../work/herds.ts";
import { builtOf, ofKind, placedOf } from "../kinds.ts";
import { release } from "../people/leaving.ts";
import { reachable } from "../roads/links.ts";
import { go, waitHere } from "./loading.ts";
import { stockTotal, takeFrom } from "../goods/piles.ts";
import { pickedAt } from "./promised.ts";
import { partBonus } from "../quarters/bonus.ts";
import { routeSpan } from "../roads/graph.ts";
import { quayTimes } from "../mono/pickup.ts";
import { trainRoom } from "../mono/waits.ts";
import { buildOf } from "../rules/lookup.ts";
import { made } from "../goods/stats.ts";
import { putAway } from "./tripChoice.ts";
import { vigourOf } from "../day/rules.ts";
import { why } from "../people/walking.ts";
import type { CarryDef, Citizen, GameState, Placed, Rules } from "../types.ts";

/** A transporter leaves this many of his loads wait at a post; above, the workers carry again. */
const LOADS_WAITING = 2;

const carryDef = (rules: Rules, p: Placed): CarryDef => buildOf(rules, p.build)!.carry!;

/** A relay of the quarter of `depot` (its carriers have the bonuses the transporter takes), else the reserve itself. */
function mateOf(s: GameState, rules: Rules, depot: Placed): Placed {
  const quarter = depot.part?.of ?? depot.id;
  return ofKind(s, rules, "relay").find((q) => q.built && q.part?.of === quarter) ?? depot;
}

/** How many times the speed of a walk the transporter goes, on a trip to `depot`. */
export function carterSpeed(s: GameState, rules: Rules, relay: Placed, depot?: Placed): number {
  return carryDef(rules, relay).speed * (depot ? haulOf(s, rules, mateOf(s, rules, depot).id).speed : 1);
}

/** What a carrier of `depot` takes (with the bonus of the transporter's own camp), before `carry.load`. */
function depotLoad(s: GameState, rules: Rules, relay: Placed, depot?: Placed): number {
  const mate = depot ? mateOf(s, rules, depot) : relay;
  const own = rules.settings.quarters ? partBonus(s, rules, relay, "carry") : 0;
  // with `settings.haul` his own bonus counts inside the cap of the bonuses
  const load = rules.settings.haul ? carryOf(s, rules, mate, own) : carryOf(s, rules, mate) * (1 + own);
  return load * (depot ? haulOf(s, rules, mate.id).load : 1);
}

/** The pieces the transporter takes at once on a trip to `depot`. `z`: him, hungry or rested. */
export function carterLoad(s: GameState, rules: Rules, relay: Placed, depot?: Placed, z?: Citizen): number {
  return capLoad(rules, Math.max(1, Math.round(depotLoad(s, rules, relay, depot) * carryDef(rules, relay).load * (z ? vigourOf(rules, z) : 1))));
}

/** The pieces that may wait at `post` for a train and for its transporter; null: neither serves it. */
export function postRoom(c: Ctx, worker: Citizen, post: Placed, item: string, any = false): number | null {
  const train = trainRoom(c.s, c.rules, post, item), carter = carterRoom(c, worker, post, item, any);
  return train || carter !== null ? train * quayTimes(c.s, c.rules, post.part?.of ?? post.id, item) + (carter ?? 0) : null;
}

/** Those that wait for its transporter; null: none serves it (nobody there, no way, no room). */
function carterRoom(c: Ctx, worker: Citizen, post: Placed, item: string, any: boolean): number | null {
  if (!post.part) return null;
  const carters = ofKind(c.s, c.rules, "carter").filter((p) => p.built && !isOff(p) && p.part?.of === post.part!.of);
  if (!carters.length) return null;
  const linked = reachable(c, post.id);
  const carter = carters.find((p) => linked.has(p.id) && c.s.citizens.some((z) => z.job === p.id && !z.quit && !z.stuck));
  const depot = carter && bestStoreDepot(c, worker, post.id, item, any);
  return carter && depot ? LOADS_WAITING * carterLoad(c.s, c.rules, carter, depot) : null;
}

/** The posts of the quarter of this transporter, the fullest first. */
const postsOf = (s: GameState, rules: Rules, relay: Placed): Placed[] =>
  s.placed.filter((q) => q.built && !!relay.part && q.part?.of === relay.part.of && !!buildOf(rules, q.build)?.extractor)
    .sort((a, b) => stockTotal(b) - stockTotal(a) || a.id - b.id);

/** The next trip: to the fullest post that has half a load (or anything, when nobody works there). */
export function planCarter(c: Ctx, cit: Citizen, relay: Placed): void {
  if (cit.quit && !cit.carry) return release(c, cit);
  const at = cit.at ?? relay.id;
  if (cit.carry) return putAway(c, cit, at);
  let blocked: { post: number; item: string } | null = null;
  for (const post of postsOf(c.s, c.rules, relay)) {
    // what waits for a train is left to it
    const item = post.store[0]?.id, left = item ? stockTotal(post) - pickedAt(c, cit, post.id) - trainRoom(c.s, c.rules, post, item) : 0;
    if (left <= 0 || beltDrains(c.s, c.rules, post)) continue;
    const depot = bestStoreDepot(c, cit, post.id, item);
    if (!depot) {
      blocked = { post: post.id, item };
      continue;
    }
    if (left * 2 < carterLoad(c.s, c.rules, relay, depot, cit) && c.s.citizens.some((z) => z.job === post.id)) continue;
    cit.depot = depot.id;
    cit.trip = { work: post.id, source: null, item: null };
    cit.why = null;
    if (at === post.id) {
      cit.phase = "handle";
      cit.timer = 0;
      return;
    }
    if (go(c, cit, "toWork", at, post.id)) return;
    delete cit.trip;
  }
  cit.why = blocked ? noStoreWhy(c, blocked.post, blocked.item) : why("nothing_to_carry");
  waitHere(cit, at);
}

/** At the post: takes a load and walks to the nearest reserve with room. */
export function takeAtPost(c: Ctx, cit: Citizen, relay: Placed, post: Placed): void {
  const st = post.store[0];
  const depot = st && bestStoreDepot(c, cit, post.id, st.id);
  if (!st || !depot) {
    waitHere(cit, post.id);
    cit.why = st ? noStoreWhy(c, post.id, st.id) : null;
    return;
  }
  const id = st.id, n = Math.min(st.n - trainRoom(c.s, c.rules, post, st.id), carterLoad(c.s, c.rules, relay, depot, cit));
  if (n <= 0) return waitHere(cit, post.id);
  takeFrom(post.store, id, n);
  cit.carry = { id, n };
  cit.from = post.id;
  cit.depot = depot.id;
  delete cit.trip;
  made(c, id, n, post.id, false); // picked at the post, counted as produced once taken (a belt never comes here)
  if (!go(c, cit, "toStore", post.id, depot.id)) waitHere(cit, post.id);
}

// ---------- for the windows ----------

export interface CarterSeat {
  /** The part he works from. */
  part: Placed;
  who: Citizen | null;
  /** The reserve he serves now (that of the fullest post), and the tiles of the way from that post. */
  depot: Placed | null;
  tiles: number | null;
  /** Times a walk, and pieces a trip. */
  speed: number;
  load: number;
  /** Of that: what a carrier of the reserve takes and does, and what the transporter adds. */
  base: number;
  bonus: CarryDef;
}

/** The transporters of the quarter `of`, and what waits at its posts. */
export function transportOf(s: GameState, rules: Rules, of: Placed): { seats: CarterSeat[]; waiting: { post: Placed; item: string; n: number }[] } {
  const mine = s.placed.filter((p) => p.built && p.part?.of === of.id);
  const posts = mine.filter((p) => !!buildOf(rules, p.build)?.extractor).sort((a, b) => stockTotal(b) - stockTotal(a) || a.id - b.id);
  const seats = mine.filter((p) => !!buildOf(rules, p.build)?.carry).map((part): CarterSeat => {
    const who = s.citizens.find((z) => z.job === part.id) ?? null;
    let depot: Placed | null = who?.depot === null || who?.depot === undefined ? null : placedOf(s, who.depot) ?? null;
    const from = posts[0] ?? part;
    let tiles: number | null = null;
    for (const d of depot ? [depot] : builtOf(s, rules, "depot")) {
      const span = routeSpan(s, from.id, d.id, rules);
      if (span !== null && (tiles === null || span < tiles)) tiles = span, depot = d;
    }
    const d = depot ?? undefined;
    return { part, who, depot, tiles: tiles === null ? null : Math.round(tiles), speed: carterSpeed(s, rules, part, d), load: carterLoad(s, rules, part, d), base: Math.round(depotLoad(s, rules, part, d)), bonus: carryDef(rules, part) };
  });
  const waiting = posts.flatMap((post) => post.store.filter((x) => x.n > 0).map((x) => ({ post, item: x.id, n: x.n })));
  return { seats, waiting };
}

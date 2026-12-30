/** What the city makes and keeps: what comes too slowly for the age, room for each thing, those who carry it, power, nurseries. */
import { placesOf, wantedOf } from "../../conf.ts";
import { itemAge } from "../../sites/levels.ts";
import type { Act } from "../act/option.ts";
import { HABITS, byAge } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import type { Link } from "../know/outlook.ts";
import { reserve } from "../know/reserve.ts";
import { outs } from "../../rules/lookup.ts";
import { relay } from "../lever/carriers.ts";
import { larder, unserved } from "../lever/larders.ts";
import { Means } from "../lever/means.ts";
import { camped, nursery } from "../lever/nurseries.ts";
import { trade } from "../lever/posts.ts";
import { power as grids } from "../lever/power.ts";
import { store } from "../lever/stores.ts";
import { weighed, type Wisher } from "./wish.ts";
import { WORTH } from "./worth.ts";
import { dist } from "../../common.ts";
import { THINGS } from "../know/daily.ts";


/** Places every city should have for each thing it makes. */
const roomy = (k: Knowledge) => byAge(HABITS.stock.roomy, k.age);

/** Room for each thing the city makes: some blocks hold only what they list. */
export const room: Wisher = function* ({ k }) {
  // (room for what is kept for a line too)
  const { p } = k, kept = new Map(reserve(k).map((c) => [c.id, c.n])), items = new Set([...k.bill.need.keys(), ...kept.keys()]);
  const full = [...items].filter((item) => itemAge(p.rules, item) <= k.age && p.roomOf(item) < Math.max(roomy(k), (kept.get(item) ?? 0) - p.have(item)));
  for (const item of full.sort((a, b) => p.roomOf(a) - p.roomOf(b)).slice(0, HABITS.wish.rooms)) yield { topic: "room", why: `room for ${item}`, worth: WORTH.room(1 - p.roomOf(item) / roomy(k)), act: () => store(k, item) };
};

/** What comes too slowly for the age, the slowest first, with whatever can be done for it. */
export const late: Wisher = function* ({ k, needs }) {
  const { outlook } = k;
  if (!outlook) return;
  const free = k.free(), costs = new Map<string, number>();
  // what somebody waits for today weighs as much as the time it costs them
  for (const n of k.daily.note.needs) if (n.item && THINGS.has(n.kind)) costs.set(n.item, Math.max(costs.get(n.item) ?? 0, n.share));
  // what a whole line waits for; what stands, has its people and gives nothing: neither may wait for its turn
  const still = (l: Link) => l.real === 0 && l.have < l.keep && ["input", "power", "carriers", "spent", "cut", "room"].includes(l.cause);
  const list = outlook.links.map((l) => ({ l, worth: Math.max(WORTH.late(Means.late(l, outlook.best, k.goals.length), l, free), l.cause === "enough" ? 0 : WORTH.key(l.holds ?? 0), still(l) ? WORTH.still() : 0, costs.get(l.item) ?? 0) }));
  // (all of them are weighed, wished for or not: what was done for them is judged by it)
  for (const { l, worth } of list) k.lessons.weigh(weighed({ topic: "late", why: "", item: l.item })!, worth);
  for (const { l, worth } of list.filter((x) => x.worth > 0).sort((a, b) => b.worth - a.worth).slice(0, HABITS.wish.links)) {
    // one more place without anybody for it gives nothing
    if (free <= HABITS.act.free && (l.cause === "places" || l.cause === "spent") && !costs.has(l.item)) continue;
    yield { topic: "late", why: `late ${l.item} (${l.cause})`, item: l.item, worth, act: () => needs.means.act(l.item, l.minutes / outlook.best) };
  }
  // what makes no piece of its own (an engine), or only beside another one
  for (const def of k.bill.missing.values()) if (!outlook.links.some((l) => outs(def, l.item) > 0)) yield { topic: "trade", why: "trade", worth: WORTH.trade(), act: () => trade(k, def, def.extractor ? 4 : 1) };
};

export const carriers: Wisher = function* ({ k, x, people }) {
  const { p } = k, shops = p.s.placed.filter((q) => (p.def(q.build).workshop || p.def(q.build).extractor) && !q.conf?.off && !p.land.isOutpost(q)).length;
  if (k.age < 2 || !shops) return;
  const porters = p.s.placed.reduce((n, q) => n + (p.def(q.build).role === "relay" && !p.def(q.build).carry && !p.land.isOutpost(q) ? placesOf(p.def(q.build), q) : 0), 0) + p.quarters.coming((kind) => kind.gives?.work && p.def(kind.gives.work.build).role === "relay" ? 1 : 0);
  // the places that stand want people first: one more would stay empty too
  const empty = p.role("relay").filter((q) => q.built && !p.def(q.build).carry && !p.land.isOutpost(q)).reduce((n, q) => n + Math.max(0, wantedOf(p.def(q.build), q) - k.crew(q)), 0);
  if (empty >= HABITS.lever.emptyPlaces) return;
  // by what the city moves and how far (hauls.ts), as soon as it was watched; an army that walks about serves nothing
  const flow = k.hauls.needed(), crewed = Math.max(2, Math.min(shops * k.porters, people * HABITS.act.porterShare, flow === undefined ? Infinity : Math.max(4, flow * HABITS.act.porterRoom)));
  // what the goals wait for lies in the workshops, more than was carried in an eighth of a day: too few carriers
  const stuck = k.outlook?.links.filter((l) => l.have < l.keep && l.shops > 0) ?? [], jam = stuck.reduce((n, l) => n + k.hauls.jam(l.item), 0) / Math.max(1, stuck.length);
  x.carriers = Math.max(0, crewed - porters, jam > HABITS.wish.jammed && porters < people * HABITS.wish.jamShare && !k.memory.rests("carriers", HABITS.wish.jamAgain) ? crewed * jam : 0) / crewed;
  const starve = () => k.age >= HABITS.wish.starvesFrom && k.starved() > porters / HABITS.wish.starves && porters < people / 2 && !k.memory.rests("carriers", HABITS.wish.starveAgain);
  if (k.unladen() || (!x.carriers && !starve())) return;
  yield { topic: "carriers", why: "carriers", worth: porters ? WORTH.carriers(x) : WORTH.quest(x), act: () => {
    // beside the workshops that have no carriers near
    const far = p.s.placed.filter((q) => q.grow?.grown.length && !p.land.isOutpost(q) && p.parts(q.id).some((y) => p.def(y.build).workshop) && !p.role("relay").some((r) => dist(r, q) < HABITS.lever.relayReach));
    const act = relay(k, far.sort((q, r) => dist(q, p.land.camp) - dist(r, p.land.camp))[0]);
    return act?.do === "pay" ? { ...act, run: () => (k.memory.mark("carriers"), act.run()) } : act;
  } };
};

/** A pile beside the workshop that waits the most for what the reserves hold far away. */
export const larders: Wisher = function* ({ k }) {
  const want = k.age < 2 ? undefined : k.dry.list().find((w) => w.share >= HABITS.know.dryAt && unserved(k, w));
  if (want) yield { topic: "larder", why: `larder for ${want.item}`, item: want.item, worth: WORTH.larder(want.share), act: () => larder(k, want) };
};

/** A machine without power makes nothing: before one more trade. */
export const power: Wisher = function* ({ k }) {
  const { p } = k, still = p.s.citizens.filter((z) => z.why?.code === "no_power").length;
  for (const act of grids(p)) yield { topic: "power", why: "power", worth: WORTH.power(still), act: () => act };
};

/** Nurseries where the city cuts what its reserves lack. */
export const nurseries: Wisher = function* ({ k }) {
  const { p } = k;
  if (k.age < HABITS.wish.plantsFrom) return;
  const items = new Set(p.rules.builds.flatMap((def) => def.planter && def.age <= k.age ? k.grown(def) ?? [] : [])), enough = byAge(HABITS.stock.floor, k.age) * HABITS.wish.treesAhead;
  for (const item of items) if (p.have(item) < enough) yield { topic: "nursery", why: `nursery for ${item}`, worth: WORTH.trees(1 - p.have(item) / enough), act: (): Act | null => {
    const act = nursery(k, item, p.have("tablet") >= HABITS.wish.spareTablets);
    // no quarter takes a field before a level that may be long to pay: where there is none at all, another quarter
    return act?.do === "wait" && !p.s.placed.some((q) => p.def(q.build).planter && k.grown(p.def(q.build)) === item) ? camped(k, item) ?? act : act;
  } };
};

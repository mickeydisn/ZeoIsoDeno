/**
 * The workshops at work. A workshop turns its inputs into its outputs while a citizen is at it:
 *
 *   idle -> (every input there, room in the output) -> a batch runs for `seconds` -> outputs
 *
 * The inputs are used when the batch starts, the outputs appear when it ends. The leftover time of
 * a step starts the next batch at once, so the pace does not depend on the size of the steps.
 * `workshopWhy` says in a code of the rules' texts why a workshop stands still (nobody, no path,
 * no carrier, nothing to work on, output full), or null when it works.
 */
import { paceFactor, yieldExtra } from "../quarters/bonus.ts";
import { ageWhy, roomFor as storeRoom, takes } from "../goods/stacks.ts";
import { crewPace } from "../day/rules.ts";
import { crewSkill } from "../research/skills.ts";
import { handsAt } from "./handHelp.ts";
import { openShops } from "../roads/street.ts";
import { levelSpeed } from "../sites/levels.ts";
import { bred, headsOf, herdFactor, PAIR } from "./herds.ts";
import { cityBoost } from "../towns/city.ts";
import { beltFeeds } from "../machines/belts.ts";
import type { Ctx } from "../ctx.ts";
import { powerFactor, powerWhy } from "../machines/power.ts";
import { route } from "../roads/graph.ts";
import { builtOf, ofKind } from "../kinds.ts";
import { buildOf } from "../rules/lookup.ts";
import { made, used } from "../goods/stats.ts";
import { carriers, crewFactor, isOff, keptOf } from "../conf.ts";
import { growMissing } from "../growing/pay.ts";
import { nextTurn, turnOrder } from "./tableWork.ts";
import { limitWhy, pileLimit, stockFor, updateLimits } from "../goods/limits.ts";
import { nightFactor } from "../day/light.ts"; // life: night work and needs
import { needsFactor } from "../people/needs.ts";
import { addTo, amountOf, stockTotal } from "../goods/piles.ts";
import { auraOf, boostOf, fedFactor } from "../research/effects.ts";
import { fullWhy, why } from "../people/walking.ts";
import { reachable } from "../roads/links.ts";
import type { BuildDef, Citizen, GameState, Placed, Point, Rules, Stack, WorkshopDef, Why } from "../types.ts";

/** The by-products: the outputs after the first one, when the workshop gives them their own heap (`byCap`). */
const byProducts = (w: WorkshopDef) => (w.byCap === undefined ? [] : w.out.slice(1));

/** The share of a heap from which the player is warned. */
const NEAR = 0.8;

/** Has the player built a workshop that uses this by-product? Without one, there is nothing to warn of. */
function hasOutlet(s: GameState, rules: Rules, item: string): boolean {
  return s.placed.some((p) => p.built && !isOff(p) && buildOf(rules, p.build)?.workshop?.aux?.item === item);
}

/** Is there room for one more batch? The by-products are apart: a full heap never stops a chain, what is over is lost (see `heap`). */
export function outputRoom(p: Placed, w: WorkshopDef): boolean {
  if (w.each) return w.out.every((o) => amountOf(p.store, o.id) + o.n <= w.outCap);
  const main = w.byCap === undefined ? w.out : w.out.slice(0, 1);
  return stockTotal(p) + main.reduce((n, o) => n + o.n, 0) <= w.outCap;
}

/** The inputs one batch takes now: with enough of the extra input (`aux`), it replaces one piece of another. */
function batchOf(p: Placed, w: WorkshopDef): Stack[] {
  const x = w.aux;
  if (!x || amountOf(p.input, x.item) < x.n) return w.in;
  return [...w.in.map((i) => i.id === x.saves ? { id: i.id, n: i.n - 1 } : i), { id: x.item, n: x.n }].filter((i) => i.n > 0);
}

/** The first input the workshop lacks for a batch, or null when it has them all. */
export function missingInput(p: Placed, w: WorkshopDef): string | null {
  for (const need of batchOf(p, w)) if (amountOf(p.input, need.id) < need.n) return need.id;
  return null;
}

/** How many people work at the building now (at their place, not on their way). */
export const workingCount = (s: GameState, p: Placed): number => s.citizens.filter((z) => z.job === p.id && z.phase === "work").length;

/** A workshop (or school) that is built and has someone at work. */
export function isWorking(s: GameState, p: Placed): boolean {
  return workingCount(s, p) > 0;
}

/** The people of each building, at work or on their way. */
function crewsOf(s: GameState): Map<number, Citizen[]> {
  const crews = new Map<number, Citizen[]>();
  for (const z of s.citizens) {
    if (z.job === null) continue;
    const crew = crews.get(z.job);
    if (crew) crew.push(z);
    else crews.set(z.job, [z]);
  }
  return crews;
}

/** How fast the batch goes (1: its `seconds`). `people`: its crew, of which `crew` are at work; `hands`: the player helps. */
function paceAt(c: Ctx, p: Placed, people: readonly Citizen[], crew: number, hands: boolean, cafes: number): number {
  const { s, rules } = c, hand = hands && crew ? rules.settings.handHelp?.times ?? 1 : 1;
  // a fed village and a water wheel near make the batch go faster
  const around = 1 + boostOf(s, rules, p) + auraOf(s, rules, p) + cityBoost(s, rules, p, cafes);
  return fedFactor(s, rules) * paceFactor(s, rules, p, people) * around * crewFactor(Math.max(1, crew)) * hand * powerFactor(s, rules, p) * nightFactor(c, p) * needsFactor(s, rules) *
    levelSpeed(buildOf(rules, p.build), p) * crewSkill(s, rules, p, people) * crewPace(s, rules, p, people);
}

/** Starts a batch: everything must be there, and room for the result. Null: it cannot start. */
function startBatch(c: Ctx, p: Placed, w: WorkshopDef): WorkshopDef | null {
  if (p.enough) return null; // enough in the reserves: no new batch (the one that runs is finished)
  const canRun = (w: WorkshopDef) => missingInput(p, w) === null && outputRoom(p, w);
  if (w.each) {
    // a table part takes the first ticked recipe, from the one whose turn it is, that can run
    const next = turnOrder(c.rules, p).find((b) => !p.stopped?.includes(b.workshop!.out[0].id) && canRun(b.workshop!));
    if (!next) return null;
    p.build = next.id;
    w = next.workshop!;
  } else if (!canRun(w)) return null;
  for (const need of batchOf(p, w)) {
    p.input = p.input.map((x) => x.id === need.id ? { id: x.id, n: x.n - need.n } : x).filter((x) => x.n > 0);
    used(c, need.id, need.n, p.id);
  }
  p.cycle = 0;
  return w;
}

/** The batch is done: its pieces go to the output, its by-products on their heaps. */
function endBatch(c: Ctx, p: Placed, w: WorkshopDef, def: BuildDef) {
  delete p.cycle;
  bred(c, p, def);
  for (const out of w.out) {
    // the yield bonus of its quarter: more of the first product, for the same inputs
    const n = out === w.out[0] ? out.n + yieldExtra(c.s, c.rules, p, out.n) : out.n;
    // a by-product the reserves hold enough of is not kept
    const kept = out === w.out[0] || !enoughOf(c, p, out.id);
    if (kept && byProducts(w).includes(out)) heap(c, p, w, out);
    else if (kept) addTo(p.store, out.id, n);
    made(c, out.id, n, p.id);
    c.events.push({ type: "workshopMade", id: p.id, item: out.id, n });
  }
  if (w.each) nextTurn(c.rules, p);
}

function enoughOf(c: Ctx, p: Placed, item: string): boolean {
  const linked = (a: number, b: number) => reachable(c, a).has(b);
  return stockFor(c.s, c.rules, p, item, linked) >= pileLimit(c.s, c.rules, item, linked);
}

/** The workshops make what they can during `dt` seconds. */
export function stepWorkshops(c: Ctx, dt: number) {
  // nobody comes or goes during this step: who is at work, and the cafés, are counted once for all the workshops
  const crews = crewsOf(c.s), cafes = c.s.city ? openShops(c.s, c.rules).cafe : 0;
  for (const p of c.s.placed) {
    if (!p.built) continue;
    // the production limits (limits.ts), of the workshops and of the harvest posts
    if (!isOff(p)) {
      const linked = (a: number, b: number) => reachable(c, a).has(b);
      updateLimits(c.rules, p, (item) => stockFor(c.s, c.rules, p, item, linked), c.s, linked);
    }
    const def = buildOf(c.rules, p.build), hands = handsAt(c.s, p), people = crews.get(p.id) ?? [];
    const crew = people.filter((z) => z.phase === "work").length;
    if (p.helped !== undefined && !hands) delete p.helped;
    if (!def?.workshop || isOff(p) || (!crew && !hands)) continue;
    const herd = herdFactor(def, p), pace = paceAt(c, p, people, crew, hands, cafes) * herd;
    let left = powerFactor(c.s, c.rules, p) > 0 && herd > 0 ? dt : 0; // machines: no power, no work
    let w = def.workshop;
    for (let guard = 0; guard < 50 && left > 1e-9; guard++) {
      if (p.cycle === undefined) {
        const started = startBatch(c, p, w);
        if (!started) break;
        w = started;
      }
      const use = Math.min(left * pace, w.seconds - p.cycle!);
      p.cycle! += use;
      left -= use / pace;
      if (p.cycle! < w.seconds - 1e-9) break;
      endBatch(c, p, w, def);
    }
  }
}

/** Puts a by-product on its heap (what does not fit is lost) and warns once as it gets nearly full. */
function heap(c: Ctx, p: Placed, w: WorkshopDef, out: Stack) {
  const held = amountOf(p.by ?? [], out.id);
  const put = Math.min(out.n, w.byCap! - held);
  if (put <= 0) return;
  addTo(p.by ??= [], out.id, put);
  const near = Math.ceil(w.byCap! * NEAR);
  if (held < near && held + put >= near && hasOutlet(c.s, c.rules, out.id)) c.events.push({ type: "byproductNear", id: p.id, item: out.id });
}

/** The reserves (built depots) a path links to the building `id`. */
function linkedDepots(s: GameState, rules: Rules, id: number, routeOf: RouteFn): Placed[] {
  return builtOf(s, rules, "depot").filter((d) => routeOf(s, id, d.id));
}

export type RouteFn = (s: GameState, a: number, b: number) => Point[] | null;

/**
 * Why a workshop does not work now, or null when it works (or is about to: its worker is on the way).
 * Same order as a person would look: someone to work, room for the output, then the inputs
 * (a path to a reserve, a relay, carriers, then the stock itself). `there`: one known to be at work in it.
 */
export function workshopWhy(s: GameState, rules: Rules, p: Placed, routeOf: RouteFn = route, there?: Citizen): Why | null {
  let def: BuildDef | undefined = buildOf(rules, p.build);
  // a table part is judged on the ticked recipe it could make next
  if (def?.tableOf && p.cycle === undefined) {
    const open = turnOrder(rules, p).filter((b) => !p.stopped?.includes(b.workshop!.out[0].id)), room = open.filter((b) => outputRoom(p, b.workshop!));
    def = room.find((b) => missingInput(p, b.workshop!) === null) ?? room[0] ?? open[0] ?? def;
  }
  const w = def?.workshop;
  if (!def || !w) return null;
  if (isOff(p)) return why("switched_off");
  const worker = there ?? s.citizens.find((z) => z.job === p.id && z.phase === "work") ?? s.citizens.find((z) => z.job === p.id);
  if (!worker) {
    // a part of a growing building whose people are all at its other parts
    // the first citizen without a job tells why (no path to a hut...), else nobody lives here yet
    const idle = s.citizens.find((z) => z.job === null && z.why);
    return idle?.why ?? why("no_citizen");
  }
  if (worker.phase !== "work") return null; // on its way
  const dark = powerWhy(s, rules, p);
  if (dark?.code === "no_power") return dark;
  if (p.cycle !== undefined) return null; // a batch is running
  if (p.enough) return limitWhy(rules, p, s);
  if (def.herd && headsOf(p, def.herd) < PAIR) return why("no_beasts");
  if (!outputRoom(p, w)) return outputWhy(s, rules, p, routeOf);
  const lacking = missingInput(p, w);
  return lacking === null ? null : inputWhy(s, rules, p, def, lacking, routeOf);
}

/** Its output is full: because no linked reserve takes what it makes, or only because the carriers are late. */
function outputWhy(s: GameState, rules: Rules, p: Placed, routeOf: RouteFn): Why {
  const linked = linkedDepots(s, rules, p.id, routeOf), waiting = p.store;
  if (linked.length && waiting.every((st) => !linked.some((d) => takes(rules, d, st.id)))) return (waiting[0] && ageWhy(rules, linked, waiting[0].id)) ?? why("nowhere_to_store");
  // the reserves that take it are all full: say what fills the first of them
  const taking = linked.filter((d) => waiting.some((st) => takes(rules, d, st.id)));
  if (taking.length && taking.every((d) => waiting.every((st) => !takes(rules, d, st.id) || storeRoom(rules, d, st.id) <= 0))) return fullWhy(rules, taking[0], waiting.find((st) => takes(rules, taking[0], st.id))?.id);
  return why("output_full");
}

/** Where the last carrier was found among the citizens: looked at first the next time. */
let porterAt = 0;
/** Does somebody work at one of these relays? */
function hasPorter(s: GameState, relays: ReadonlySet<number>): boolean {
  const all = carriers(s), carries = (z?: Citizen) => !!z && z.job !== null && relays.has(z.job);
  if (carries(all[porterAt])) return true;
  const at = all.findIndex(carries);
  if (at >= 0) porterAt = at;
  return at >= 0;
}

/** What keeps the input `lacking` from coming: a path to a reserve, a relay, carriers, then the stock itself. */
function inputWhy(s: GameState, rules: Rules, p: Placed, def: BuildDef, lacking: string, routeOf: RouteFn): Why {
  const item = rules.items.find((i) => i.id === lacking)?.name ?? lacking;
  if (beltFeeds(s, rules, p)) return why("input_empty", { item }); // a belt or an arm brings it: no carrier needed
  const picker = missingPicker(s, rules, lacking);
  if (picker) return why("no_picker", { item, build: picker });
  // a worked table with no relay yet (age 1): only the player's hands bring it
  if (def.tableOf && !builtOf(s, rules, "relay").length) return why("table_bring", { item });
  const depots = builtOf(s, rules, "depot");
  if (!depots.length) return why("no_depot_built");
  const linked = linkedDepots(s, rules, p.id, routeOf);
  if (!linked.length) return why("no_path_reserve");
  const relays = builtOf(s, rules, "relay");
  if (!relays.length) return why("no_relay", { item });
  if (!hasPorter(s, new Set(relays.map((r) => r.id)))) return why("no_porter", { item });
  // a reserve holds it, but no path links that reserve to this workshop: say so, the stock is not lost (unless a linked one holds it too)
  const apart = linked.some((d) => amountOf(d.store, lacking) > 0) ? undefined : depots.find((d) => amountOf(d.store, lacking) > 0 && !routeOf(s, p.id, d.id));
  if (apart) return why("reserve_not_linked", { item, build: buildOf(rules, apart.build)?.name ?? "" });
  return why("input_empty", { item });
}

/**
 * Why nothing comes to a growing building that waits for resources, null when the carriers bring them (or nothing
 * lacks): `no_depot_built`, `no_path_reserve`, `no_relay`, `no_porter`, `no_path_relay`, `not_stocked`.
 */
export function orderWhy(s: GameState, rules: Rules, p: Placed, routeOf: RouteFn = (s, a, b) => route(s, a, b, rules)): Why | null {
  const missing = growMissing(rules, p, p.input);
  if (!missing.length) return null;
  if (!builtOf(s, rules, "depot").length) return why("no_depot_built");
  const linked = linkedDepots(s, rules, p.id, routeOf);
  if (!linked.length) return why("no_path_reserve");
  const relays = builtOf(s, rules, "relay");
  if (!relays.length) return why("no_relay");
  const porters = carriers(s).filter((z) => relays.some((r) => r.id === z.job));
  if (!porters.length) return why("no_porter");
  if (!relays.some((r) => routeOf(s, r.id, p.id))) return why("no_path_relay");
  const inStore = (id: string) => linked.some((d) => amountOf(d.store, id) > keptOf(d, id));
  return porters.some((z) => z.trip?.work === p.id) || missing.some((m) => inStore(m.id)) ? null : why("not_stocked");
}

const MAKERS = new WeakMap<Rules["builds"], Map<string, ReadonlySet<string>>>();
/** The posts and the workshops that give this item. */
function makersOf({ builds }: Rules, item: string): ReadonlySet<string> {
  let known = MAKERS.get(builds);
  if (!known) MAKERS.set(builds, known = new Map());
  let ids = known.get(item);
  if (!ids) known.set(item, ids = new Set(builds.filter((b) => b.extractor?.item === item || b.workshop?.out.some((o) => o.id === item)).map((b) => b.id)));
  return ids;
}

/** Nothing brings this item at all (no stock, no post, no workshop): the name of the post to place, or null. */
function missingPicker(s: GameState, rules: Rules, item: string): string | null {
  const held = (q: Placed) => amountOf(q.store, item) > 0, makers = makersOf(rules, item);
  // (a reserve most often has some: the whole village is looked at last)
  if (ofKind(s, rules, "depot").some(held) || s.placed.some((q) => makers.has(q.build)) || s.placed.some(held)) return null;
  // the post of the latest research wins (the better one)
  const opened = rules.unlocks.filter((u) => !u.start && s.unlocks.includes(u.id)).flatMap((u) => u.effects.builds ?? []).reverse();
  const post = opened.map((id) => buildOf(rules, id)).find((b) => b?.extractor?.item === item);
  return post?.name ?? null;
}

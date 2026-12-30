/**
 * What runs short, as a table: for each sort, how to free it from who holds it for less, how to have more of it and how
 * to get it from farther. The same table says who holds something for nothing (act/unstick.ts). More of a thing is
 * asked of the levers (means.ts, ways.ts): there is no second list of answers. No thing and no building has a rule here.
 */
import { placesOf } from "../../conf.ts";
import { inCapOf } from "../../goods/workshopStock.ts";
import { outs } from "../../rules/lookup.ts";
import type { BuildConfSet, Placed, Stack } from "../../types.ts";
import { takesHands } from "../../work/handHelp.ts";
import { missingInput } from "../../work/workshops.ts";
import { spent } from "../know/chain.ts";
import { makersOf } from "../know/forecast.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import type { Cause } from "../know/outlook.ts";
import type { Means } from "../lever/means.ts";
import { WIDEST } from "../place/landConfig.ts";
import { nearest } from "../see/atlas.ts";
import { Hands } from "./hands.ts";
import type { Outposts } from "./outposts.ts";
import type { Act } from "./option.ts";
import type { Steps } from "./steps.ts";

export type Scarce = "goods" | "room" | "shop" | "hands" | "beds" | "ground" | "ore" | "power" | "carriers" | "knowledge";

/** What runs short when a thing does not come for this cause (forecast.ts). */
export const OF_CAUSE: Record<Cause, Scarce> = {
  nobody_makes: "shop", research: "knowledge", site: "shop", input: "goods", power: "power", carriers: "carriers", spent: "ore", cut: "ore",
  hands: "hands", seats: "hands", places: "shop", room: "room", enough: "goods",
};

/** One thing that runs short. `build`: the building a quest wants it for. */
export interface Short {
  kind: Scarce;
  item?: string;
  n: number;
  build?: string;
}

/** One way out: `key` names it, `on` is what it depends on (failed, it waits for that to change), `gauge` rises when it helps. */
export interface Move {
  key: string;
  what: string;
  on: string;
  run: () => Steps<boolean>;
  gauge: () => number;
}

export interface Ways {
  b: Knowledge;
  means: Means;
  out: Outposts;
  /** May it take down what stands (not on orders: the player's own stays)? */
  free: () => boolean;
}

type Lever = (w: Ways, s: Short) => Generator<Move>;

const name = ({ b }: Ways, id: string) => b.p.rules.items.find((x) => x.id === id)?.name ?? id;

// deno-lint-ignore require-yield
function* now(done: boolean): Steps<boolean> {
  return done;
}

/** The settings of these buildings for a while: who shares the people (crews.ts) respects them. */
function hold({ b }: Ways, key: string, what: string, list: Placed[], set: (q: Placed) => BuildConfSet, seconds: number, gauge: () => number): Move {
  return {
    key,
    what,
    on: list.map((q) => q.id).join(),
    gauge,
    run: () => {
      for (const q of list) b.holds.set(q.id, { set: set(q), until: b.p.s.time + seconds }), b.setting(q.id, {});
      return now(true);
    },
  };
}

/** What was found stays in the bag until what waits for it is paid. */
function* keep({ b }: Ways, item: string, n: number, work: () => Steps<unknown>): Steps<boolean> {
  const { p } = b, before = p.held(item);
  yield* p.empty([{ id: item, n }]);
  yield* work();
  if (p.held(item) <= before) return false;
  p.saves = [{ id: item, n }];
  return true;
}

// ---------- 1. free it ----------

/** A place of it he shut himself: opened before anything else. */
const closed: Lever = function* (w, { item }) {
  const { b } = w, { p } = b;
  if (!item || !w.free()) return;
  const list = makersOf(b, item).filter((q) => q.built && q.conf?.off && !b.demand.full(q));
  const there = () => list.reduce((n, q) => n + b.atWork(q), 0);
  if (list.length) yield hold(w, `open ${item}`, `rouvre ce qui fait ${name(w, item)}`, list, (q) => ({ off: false, crew: placesOf(p.def(q.build), q), priority: 2 }), HABITS.act.wayProof, there);
};

/** It lies somewhere, somebody holds it far away, it is promised to others, others eat it. */
const holders: Lever = function* (w, { item, n }) {
  if (!item) return;
  const { b } = w, { p } = b, have = () => p.have(item), want = Math.max(n, 2);
  const lies = p.s.placed.filter((q) => q.built && Hands.in(q.store, item) > 0 && !p.depots().includes(q));
  if (lies.length) yield { key: `fetch ${item}`, what: `va chercher ${name(w, item)}`, on: lies.map((q) => q.id).join(), gauge: () => Math.max(p.held(item), have()), run: () => keep(w, item, want, () => p.take(item, want, lies)) };
  const pickers = makersOf(b, item).filter((q) => q.built && p.def(q.build).extractor && p.crew(q.id).some((z) => z.carry?.id === item));
  if (pickers.length) yield hold(w, `call ${item}`, `rappelle ceux qui portent ${name(w, item)}`, pickers, () => ({ off: true }), HABITS.act.wayCall, have);
  const orders = p.s.placed.filter((q) => q.grow?.order && !q.grow.order.paid?.length && q.grow.grown.length > 0 && owes(w, q, item));
  const saved = [...b.memory.savings].filter(([, s]) => s.cost.some((c) => c.id === item));
  if (orders.length || saved.length) {
    yield {
      key: `release ${item}`,
      what: `annule ce qui réserve ${name(w, item)}`,
      on: [...saved.map(([k]) => k), ...orders.map((q) => q.id)].join(),
      gauge: have,
      run: () => {
        for (const [k] of saved) b.memory.savings.delete(k);
        for (const q of orders) p.send({ type: "growOrder", id: q.id, units: [] });
        return now(true);
      },
    };
  }
  const rivals = p.s.placed.filter((q) => q.built && !q.conf?.off && p.def(q.build).workshop?.in.some((c) => c.id === item) && !outs(p.def(q.build), item));
  if (rivals.length) yield hold(w, `rivals ${item}`, `arrête ceux qui prennent ${name(w, item)}`, rivals, () => ({ off: true }), HABITS.act.wayProof, have);
};

/** Does the order of this quarter wait for it? */
const owes = ({ b }: Ways, q: Placed, item: string): boolean =>
  q.grow!.order!.units.some((u) => b.p.def(q.build).grows!.kinds.find((k) => k.id === u.kind)?.cost?.some((c) => c.id === item));

/** Posts that go on although the city keeps all it may of what they make: their hands, room, power and carriers are held for nothing. */
const gluts: Lever = function* (w) {
  const { b } = w, list = b.p.s.placed.filter((q) => q.built && !q.conf?.off && b.p.crew(q.id).length > 0 && b.demand.full(q));
  if (list.length) yield hold(w, "gluts", "arrête ceux qui font ce qui déborde", list, () => ({ off: true }), HABITS.know.review, () => b.free());
};

/** Quarters that never started and have nothing on order: their ground is held for nothing. */
const hollow: Lever = function* (w) {
  const { b } = w, { p } = b;
  if (!w.free()) return;
  for (const q of p.s.placed.filter((x) => x.built && x.grow && !x.part && !p.quarters.state(x).started && !p.quarters.state(x).ordered && !p.land.isOutpost(x))) {
    yield { key: `hollow ${q.id}`, what: `enlève un quartier qui ne sert à rien (${p.def(q.build).name})`, on: `${q.id}`, gauge: () => -p.s.placed.length, run: () => now(!p.send({ type: "dismantle", id: q.id }).some((e) => e.type === "refused")) };
  }
};

/** Beds the mayor closed. */
const shut: Lever = function* (w) {
  const { b } = w, { p } = b, list = p.s.placed.filter((q) => b.daily.note.shut[q.id] !== undefined);
  if (list.length) yield hold(w, "beds", "rouvre les lits fermés", list, () => ({ beds: null }), HABITS.know.review, () => b.beds());
};

// ---------- 2. more of it ----------

/** What the levers answer for the thing that lacks. */
const answer: Lever = function* (w, { item }) {
  if (!item) return;
  const { b, means } = w, act = means.act(item);
  const move = act && run(w, act, `more ${item}`);
  if (move) yield move;
};

/** An act of a lever or a wish as a way out: paid out of all there is, whatever it was promised to. */
export function run({ b }: Ways, act: Act, key: string): Move | null {
  const { p } = b, built = () => p.s.placed.length + p.s.placed.reduce((n, q) => n + (q.grow?.order?.units.length ?? 0) + (q.grow?.grown.length ?? 0), 0) + p.s.unlocks.length;
  if (act.do === "study") {
    const gates = act.gates.filter((u) => !b.prepared.includes(u));
    return gates.length ? { key: `${key} study`, what: `recherche ${gates.map((u) => u.id).join(", ")}`, on: gates.map((u) => u.id).join(), gauge: built, run: () => (b.prepared.push(...gates), now(true)) } : null;
  }
  if (act.do !== "pay" || p.lacks(act.cost)) return null;
  return { key: `${key} ${act.what}`, what: act.what, on: `${b.memory.note.failed?.[`place ${act.what} ${act.item ?? ""}`] ?? ""} ${p.s.unlocks.length} ${p.land.wide}`, gauge: built, run: act.run };
}

/** By hand: pick it, make it, feed or help its workshop, put people where it is made. */
const hands: Lever = function* (w, { item, n }) {
  if (!item) return;
  const { b } = w, { p } = b, want = Math.max(n, 2), have = () => p.have(item), made = () => p.s.stats.produced[item] ?? 0;
  if (p.world.of(item).length) yield { key: `pick ${item}`, what: `ramasse ${name(w, item)}`, on: `${p.s.unlocks.length}`, gauge: have, run: () => keep(w, item, want, () => p.pick(item, want)) };
  const r = p.recipe(item), times = r ? Math.ceil(want / r.out.n) : 0;
  if (r && !p.lacks(r.in.map((c) => ({ id: c.id, n: c.n * times })))) yield { key: `craft ${item}`, what: `fabrique ${name(w, item)}`, on: r.id, gauge: have, run: () => keep(w, item, want, () => p.craft(r.id, times)) };
  const live = makersOf(b, item).filter((q) => q.built && !spent(p, q)), shops = live.filter((q) => p.def(q.build).workshop);
  const dry = shops.flatMap((q) => {
    const no = missingInput(q, p.def(q.build).workshop!);
    return no && p.have(no) > 0 ? [{ q, no }] : [];
  })[0];
  if (dry) yield { key: `feed ${item}`, what: `nourrit ${p.def(dry.q.build).name}`, on: `${dry.q.id} ${dry.no}`, gauge: made, run: () => feed(w, dry.q, dry.no) };
  const slow = shops.find((q) => takesHands(p.rules, p.def(q.build), q) && !missingInput(q, p.def(q.build).workshop!));
  if (slow) yield { key: `help ${item}`, what: `aide ${p.def(slow.build).name}`, on: `${slow.id}`, gauge: made, run: () => p.help(slow, HABITS.every.help) };
  const thin = live.filter((q) => q.conf?.off || b.crew(q) < placesOf(p.def(q.build), q) || q.enough);
  const stop = (q: Placed) => p.def(q.build).workshop || p.def(q.build).extractor ? { stopAt: Math.max(q.conf?.stopAt ?? 0, 2 * have() + want) } : {};
  if (thin.length) yield hold(w, `staff ${item}`, `met du monde pour ${name(w, item)}`, thin, (q) => ({ off: false, crew: placesOf(p.def(q.build), q), priority: 2, ...stop(q) }), HABITS.act.wayProof, made);
};

function* feed({ b }: Ways, q: Placed, item: string): Steps<boolean> {
  const { p } = b, n = inCapOf(p.s, p.rules, q, item) - Hands.in(q.input, item);
  yield* p.empty([{ id: item, n }]);
  yield* p.take(item, n);
  if (!p.held(item)) return false;
  yield* p.walkTo(q, 2);
  return p.send({ type: "deposit", id: q.id, item, n: Math.min(n, p.held(item)) }).some((e) => e.type === "deposited");
}

// ---------- 3. from farther ----------

/** The nearest patch of the atlas: an outpost there, dug by hand. */
const patch: Lever = function* (w, { item, n }) {
  const { b, out } = w, { p } = b, at = item && b.wild(item) ? nearest(p.s, item, p.land.camp) : undefined;
  if (!item || !at || at.study || !p.rules.builds.some((d) => d.extractor?.item === item)) return;
  const need = Math.max(n, b.bill.need.get(item) ?? 0, b.keep(item));
  yield { key: `far ${item}`, what: `va chercher ${name(w, item)} à ${Math.round(at.d)} cases`, on: `${at.x},${at.y} ${p.s.unlocks.length}`, gauge: () => p.have(item) + p.held(item), run: function* () {
    yield* out.trip(item, at, need);
    return p.held(item) > 0;
  } };
};

/** A quarter that digs has no deposit in reach: it is founded by the nearest one of the atlas, with its homes. */
const seat: Lever = function* (w, { item, build }) {
  const { b } = w, { p } = b, afar = p.quarters.afar;
  if (!item || !build || !afar || p.land.source(item, true)) return;
  const def = p.def(build), at = nearest(p.s, item, p.land.camp), cost: Stack[] = afar.price(def, item);
  if (!at || at.study) return;
  yield { key: `seat ${item}`, what: `fonde ${def.name} à ${Math.round(at.d)} cases pour ${name(w, item)}`, on: `${at.x},${at.y} ${p.lacks(cost)}`, gauge: () => p.all(build).length, run: function* () {
    p.land.seekFar(item);
    return yield* afar.found(def, item);
  } };
};

/** The city goes farther out. */
const wider: Lever = function* ({ b }) {
  const { land, s } = b.p;
  if (land.wide < WIDEST) yield { key: "wider", what: "laisse la ville aller plus loin", on: `${s.age} ${land.wide}`, gauge: () => land.wide, run: () => (land.wide++, now(true)) };
};

/** For each sort: free it, more of it, from farther. */
export const SCARCE: Record<Scarce, { name: string; ladder: [Lever[], Lever[], Lever[]] }> = {
  goods: { name: "matière", ladder: [[closed, holders], [hands, answer], [patch]] },
  room: { name: "place en réserve", ladder: [[gluts], [answer], [wider]] },
  shop: { name: "place d'atelier", ladder: [[closed, hollow], [answer], [wider]] },
  hands: { name: "bras", ladder: [[closed, gluts], [hands, answer], []] },
  beds: { name: "lits", ladder: [[shut], [answer], [wider]] },
  ground: { name: "terrain", ladder: [[hollow], [], [wider]] },
  ore: { name: "gisement", ladder: [[], [answer], [seat, patch]] },
  power: { name: "courant", ladder: [[gluts], [answer], [wider]] },
  carriers: { name: "porteurs", ladder: [[gluts], [answer], []] },
  knowledge: { name: "savoir", ladder: [[holders], [answer], []] },
};

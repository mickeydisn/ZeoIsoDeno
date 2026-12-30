/** Why a thing does not come faster (know/forecast.ts), and the levers that answer it, the best first. */
import type { BuildDef } from "../../types.ts";
import type { Act } from "../act/option.ts";
import { spent } from "../know/chain.ts";
import { makersOf } from "../know/forecast.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import type { Cause } from "../know/outlook.ts";
import { wayTo } from "../know/plan.ts";
import { outs } from "../../rules/lookup.ts";
import { camp } from "./camps.ts";
import { serve } from "./carriers.ts";
import { homes } from "./homes.ts";
import type { Lever } from "./lever.ts";
import { nursery, paired, sown } from "./nurseries.ts";
import { farPile, pit, trade } from "./posts.ts";
import { power, warm } from "./power.ts";
import { halls, store, storeBy } from "./stores.ts";

type Way = Lever<Act | null>;

/** Places of one trade looked for at once: more for what is made than for what is dug. */
const wide = (def: BuildDef): number => def.extractor ? 4 : 2;

/** All that makes it at this age, what stands first, then what brings the most: a mine and a picker of the same thing. `closed`: those a research has still to open. */
function others({ p }: Knowledge, def: BuildDef, item: string, closed = false): BuildDef[] {
  return p.rules.builds.filter((d) => d !== def && !d.tableOf && d.age <= p.s.age && outs(d, item) > 0 && !!wayTo(p, d) && wayTo(p, d)!.gates.length > 0 === closed).sort((a, b) => outs(b, item) - outs(a, item));
}

/** What the land gives: where there is still some, however far; else what makes it grow again. */
const land: Way = function* (k, { def, item }) {
  const far = k.p.s.age >= HABITS.lever.farFrom;
  // (a camp that asks for the very thing nobody has any more opens nothing: it is sown first)
  const farther = camp(k, item!), closed = farther?.do === "pay" && k.p.lacks(farther.cost) === item;
  if (far && !closed) yield farther;
  yield nursery(k, item!, true, HABITS.lever.replant);
  // (nothing is left about any of those who pick it: a field of its own before one more of them)
  if (!far && !closed && makersOf(k, item!).every((q) => spent(k.p, q))) yield farther;
  yield trade(k, def!, 4);
  yield pit(k, def!);
  if (!far && !closed) yield farther;
  yield sown(k, item!);
};

const landIfDug: Way = function* (k, want) {
  if (want.def!.extractor) yield* land(k, want);
};

/** Nearer, when the far piles are full of it and the city has none. */
const nearer: Way = function* (k, want) {
  const { def, item } = want;
  if (!def!.extractor || !k.low(item!)) return;
  yield* land(k, want);
  for (const d of others(k, def!, item!)) yield trade(k, d, 4);
};

/** Farther, from the age that goes far, when the city has none. */
const farIfLow: Way = function* (k, want) {
  if (want.def!.extractor && k.low(want.item!) && k.p.s.age >= HABITS.lever.farFrom) yield* land(k, want);
};

const workshop: Way = function* (k, { def }) {
  yield trade(k, def!, wide(def!));
};

const otherMakers: Way = function* (k, { def, item }) {
  for (const d of others(k, def!, item!)) yield trade(k, d, d.extractor ? 4 : 2);
};

/** (the usual way finds no place, or came to nothing: any other that makes it, its research too) */
const anyMaker: Way = function* (k, { def, item }) {
  for (const d of [...others(k, def!, item!), ...others(k, def!, item!, true)]) yield trade(k, d, d.extractor ? 4 : 2);
};

const research: Way = function* (k, { def, up }) {
  const { p } = k, gates = wayTo(p, def!)?.gates ?? [], first = gates.find((u) => (u.needs ?? []).every((n) => p.s.unlocks.includes(n))) ?? gates[0];
  // when nothing here gives what it costs, that first
  const no = first?.cost.find((c) => p.have(c.id) < c.n && !p.recipe(c.id) && !p.world.of(c.id).length && !makersOf(k, c.id).some((q) => q.built));
  yield no ? up!(no.id) : gates.length ? { do: "study", gates } : null;
};

const input: Way = function* (_, { by, up }) {
  yield up!(by!);
};

const engines: Way = function* (k) {
  yield* power(k.p);
};

const poweredQuarter: Way = function* (k, { def }) {
  yield* warm(k.p, def!);
};

/** No engine finds its place beside them: the machine again, in a quarter that has room for both. */
const machineAgain: Way = function* (k, { def }) {
  yield trade(k, def!, HABITS.lever.sorts);
};

const carriersNear: Way = function* (k, { by, fresh }) {
  yield serve(k, by!, fresh!);
};

const farReserve: Way = function* (k, { item }) {
  yield farPile(k, item!);
};

const reserveBy: Way = function* (k, { item }) {
  yield storeBy(k, item!);
};

const reserve: Way = function* (k, { item }) {
  yield store(k, item!);
};

/** The people who are free go first (crews.ts); nobody is: more of them. */
const morePeople: Way = function* (k) {
  if (k.free() <= HABITS.act.free && k.beds() <= k.people()) yield homes(k, k.farthest());
};

const pairs: Way = function* (k, { item }) {
  yield paired(k, item!);
};

/** More places at once when many are free. */
const crowdPlaces: Way = function* (k, { def }) {
  yield trade(k, def!, Math.max(wide(def!), k.free() >= HABITS.lever.crowd ? HABITS.lever.crowdPlaces : 0));
};

/** No quarter takes one more: more hands at those there are. */
const moreHands: Way = function* (k) {
  yield halls(k);
};

/** Another deposit the streets reach, or another maker, while the train home is laid (lever/trains.ts). */
const elsewhere: Way = function* (k, want) {
  const { def, item } = want;
  if (def!.extractor) yield camp(k, item!), yield pit(k, def!);
  yield* otherMakers(k, want);
};

export const WAYS: Record<Cause, Way[]> = {
  site: [], // its pieces are links of their own (plan.ts counts what each order waits for)
  enough: [],
  cut: [elsewhere],
  nobody_makes: [workshop, landIfDug, anyMaker],
  research: [research],
  input: [input],
  power: [engines, poweredQuarter, machineAgain],
  carriers: [carriersNear],
  room: [farReserve, reserveBy, reserve, nearer],
  hands: [morePeople],
  seats: [], // crews.ts fills them when it is late
  spent: [pairs, land, workshop, otherMakers],
  places: [farReserve, pairs, farIfLow, crowdPlaces, landIfDug, otherMakers, moreHands],
};

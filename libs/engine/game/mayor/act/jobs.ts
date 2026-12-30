/** The jobs of the hands, in their order: the first that does something is the decision, and its name goes to the journal. */
import type { Placed } from "../../types.ts";
import { inCapOf } from "../../goods/workshopStock.ts";
import { Hands } from "./hands.ts";
import type { Arbiter } from "../choose/arbiter.ts";
import { EIGHTH } from "../know/hauls.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import type { Chores } from "./chores.ts";
import type { Hamlets } from "./hamlets.ts";
import type { Outposts } from "./outposts.ts";
import type { Steps } from "./steps.ts";

export interface Job {
  name: string;
  run: () => Steps<boolean>;
}

/** Those the jobs are done with. */
export interface Crew {
  know: Knowledge;
  arbiter: Arbiter;
  chores: Chores;
  out: Outposts;
  hamlets: Hamlets;
}

export function jobs(c: Crew): Job[] {
  const { chores, out, know: { p, memory } } = c;
  return [
    { name: "aside", run: () => chores.aside() },
    // with no seed left nothing grows back: a few minutes of its hands save days
    { name: "seeds", run: () => chores.seeds() },
    // what a workshop needs to start at all (its first beasts) passes before every other job
    { name: "herds", run: () => each(c, (q) => !!p.def(q.build).herd && !memory.rests(`herd ${q.id}`, HABITS.every.herdAgain), (q) => (memory.mark(`herd ${q.id}`), p.herd(q))) },
    // what the coin is made of is brought to its workshops before any site is served
    { name: "coin", run: () => each(c, (q) => !!p.def(q.build).workshop && q.built && !p.land.isOutpost(q), (q) => coin(c, q)) },
    // what holds the age back and lies far away comes before the pieces of the quarters
    { name: "haul for the age", run: () => out.haul(true) },
    { name: "dig", run: () => chores.dig() },
    { name: "sites", run: () => sites(c) },
    // where no carrier comes the full workshops stop until the hands take what they hold: that comes before one more delivery
    { name: "relieve", run: () => relieve(c) },
    { name: "overdue", run: () => overdue(c) },
    { name: "grow", run: () => chores.grow() },
    { name: "hamlets", run: () => c.hamlets.tend() },
    { name: "rises", run: () => each(c, (q) => !!q.rise?.due.length && !p.land.isOutpost(q), (q) => p.bringRise(q)) },
    { name: "haul", run: () => out.haul() },
    { name: "sow", run: () => chores.sow() },
    { name: "rope", run: () => chores.rope() },
    { name: "build", run: () => build(c) },
    { name: "world", run: () => chores.world() },
  ];
}

/** The first building of this sort where the work does something. */
function* each({ know: { p } }: Crew, which: (q: Placed) => boolean, work: (q: Placed) => Steps<boolean>): Steps<boolean> {
  for (const q of p.s.placed) if (which(q) && (yield* work(q))) return true;
  return false;
}

/** A workshop on the way to the coin that waits for its matter is given a few rounds of it, when the city has it. */
function* coin({ know }: Crew, q: Placed): Steps<boolean> {
  const { p, coin } = know, w = p.def(q.build).workshop!, inside = (id: string) => Hands.in(p.at(q.id)!.input, id);
  if (!w.out.some((o) => coin.pieces.has(o.id) || p.have(o.id) < (coin.chain.get(o.id) ?? 0))) return false;
  const short = w.in.filter((c) => inside(c.id) < c.n).map((c) => ({ id: c.id, n: Math.min(c.n * HABITS.act.coinRounds, inCapOf(p.s, p.rules, q, c.id)) - inside(c.id) }));
  if (!short.length || p.lacks(short)) return false;
  const before = short.map((c) => inside(c.id));
  for (const c of short) yield* p.fetch(c.id, c.n);
  yield* p.deliver(q, short);
  return short.some((c, i) => inside(c.id) > before[i]);
}

/** The buildings under work: what they wait for, then the work itself. */
function* sites({ chores, know: { p, memory } }: Crew): Steps<boolean> {
  for (const site of p.s.placed.filter((q) => !q.built && !p.def(q.build).salvage)) {
    const before = `${site.progress} ${JSON.stringify(site.due)}`, key = `site ${site.id}`, far = p.land.isOutpost(site);
    yield* chores.monument(site);
    // far away: only with all it waits for
    if (far && ((site.due && p.lacks(site.due)) || memory.rests(key, HABITS.every.siteAgain))) continue;
    memory.mark(key);
    if (far) for (const c of site.due ?? []) yield* p.fetch(c.id, c.n);
    yield* p.work(site.id);
    const now = p.at(site.id);
    if (!now || now.built || `${now.progress} ${JSON.stringify(now.due)}` !== before) return true;
  }
  return false;
}

/** Does this thing stay in the workshops, with nobody to take it away? */
const left = ({ know: { p, hauls } }: Crew) => (item: string): boolean => !p.role("relay").length || hauls.moved(item, EIGHTH, "out") === 0;

function* relieve(c: Crew): Steps<boolean> {
  const { arbiter: { first }, know: { p, memory } } = c;
  if (!first || memory.rests("relieve", HABITS.every.relieve) || !(yield* p.relieve(first, left(c)))) return false;
  memory.mark("relieve");
  return true;
}

/** The deliveries never end in a large city: what waits to be founded takes its turn. */
function* overdue(c: Crew): Steps<boolean> {
  return c.arbiter.overdue() && (yield* build(c));
}

/** What is wanted most; when nothing could be paid, what the first wish waits for may be held in a full workshop. */
function* build(c: Crew): Steps<boolean> {
  const { arbiter, know: { p, daily } } = c;
  if (yield* arbiter.round()) return true;
  if (arbiter.first && (yield* p.relieve(arbiter.first, left(c)))) return true;
  for (const q of p.s.placed) {
    if (q.built && q.grow && !q.grow.grown.length && q.grow.order?.asked) daily.asides.put(`quartier ${q.id}`, "no start", "son départ n'a pas de place, rien n'y pousse");
  }
  for (const [id, why] of p.land.stuck) daily.asides.put(`place ${id}`, "no room", why);
  return false;
}

/**
 * What makes everybody faster: the researches of tools and carts, the bonus blocks of each quarter chosen for what its
 * people do (tools by the cutters, a pump at the mine, a turret or a lift at home), the level that lets a reserve
 * equip its carriers better. Weighed by how many people it helps, and first where the city lacks what is made there.
 */
import { carrierOffer } from "../../carriers/carrierGear.ts";
import { carryOf, postsFactor, speedOf } from "../../research/effects.ts";
import { comfortOf } from "../../quarters/bonus.ts";
import type { GrowKind } from "../../growing/types.ts";
import type { Placed } from "../../types.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { upstream } from "../know/chain.ts";
import { HABITS } from "../know/habits.ts";
import { outs } from "../../rules/lookup.ts";
import type { Act } from "../act/option.ts";
import { chain, studyAge } from "../place/gates.ts";
import { idleCarters } from "./carriers.ts";
import { planted } from "./nurseries.ts";
import { served } from "./trains.ts";
import { dist } from "../../common.ts";

/** What one % counts, beside the share of the people it helps: for the whole of their time. */
const PART: Record<string, number> = { speed: 0.4, yield: 0.4, carry: 0.3, work: 0.4, workshops: 0.2, harvest: 0.2, walk: 0.3, food: 0.1, research: 0.05, capacity: 0.02 };


export interface Better {
  act: Act;
  worth: number;
  why: string;
  /** For those who live there. */
  home?: boolean;
}

/** The researches that make the posts, the walks and the loads better. */
function* tools(brain: Knowledge): Generator<Better> {
  const { p } = brain;
  for (const u of p.rules.unlocks) {
    const e = u.effects, share = (e.posts ?? 0) * PART.speed + (e.walk ?? 0) * PART.walk + (e.carry ? 0.05 : 0);
    if (!share || u.auto || p.s.unlocks.includes(u.id) || studyAge(p.rules, u) > p.s.age) continue;
    const gates = chain(p, u.id);
    if (gates?.length && !gates.some(brain.early)) yield { why: `better ${u.id}`, worth: Math.min(HABITS.lever.bonusMost, share * 0.6), act: { do: "study", gates } };
  }
}

/** The blocks of bonus of each quarter, by what its people do. */
function* blocks(brain: Knowledge, dry: ReadonlySet<string>): Generator<Better> {
  const { p } = brain, { s, rules } = p, set = comfortOf(s, rules), all = Math.max(1, s.citizens.length);
  if (!set) return;
  // the time people really walk and work, as seen lately
  const { doing } = brain.daily.note, time = Object.entries(doing).reduce((n, [k, v]) => n + (k === "free" ? 0 : v), 0);
  const part = (on: string) => time && on === "walk" ? doing.walk / time : PART[on] ?? 0;
  // one carter holds a place: he is worth what he frees beyond himself
  const still = idleCarters(brain), rides = served(s); // (a train empties the mine already)
  /** What a research would open, for all the quarters together. */
  const opens = new Map<string, Better>();
  const works = new Map<number, number>(), lives = new Map<number, number>(), placed = new Map(s.placed.map((q) => [q.id, q]));
  for (const z of s.citizens) {
    if (z.job !== null) works.set(z.job, (works.get(z.job) ?? 0) + 1);
    const h = placed.get(z.home), id = h?.part?.of ?? h?.id;
    if (id !== undefined) lives.set(id, (lives.get(id) ?? 0) + 1);
  }
  for (const q of s.placed) {
    if (!q.grow?.grown.length || !q.built || q.grow.order || q.rise || p.quarters.leaving === q.id || p.land.beyond(q) || p.quarters.saves(q) || (p.land.isOutpost(q) && !p.quarters.digs(q))) continue;
    const g = p.def(q.build).grows!, parts = s.placed.filter((x) => x.part?.of === q.id && x.built);
    const branch = (x: Placed) => g.kinds.find((k) => k.id === x.part!.kind)?.branch;
    const count = new Map<string, number>();
    for (const d of q.grow.done) {
      const k = g.kinds.find((x) => x.id === d.kind);
      if (k?.branch && !k.role) count.set(k.branch, (count.get(k.branch) ?? 0) + d.n);
    }
    const main = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
    const owned = g.kinds.filter((k) => k.bonus && q.grow!.done.some((d) => d.kind === k.id));
    const cap = ["harvest", "mine", "farm"].includes(g.family ?? "") ? set.caps.land : set.caps.bonus;
    /** The share of the time of all that this block would give, and whether the city lacks what is made there. */
    const gain = (k: GrowKind) => {
      let share = 0, lacks = false;
      for (const b of k.bonus ?? []) {
        const has = owned.reduce((n, o) => n + (o.bonus ?? []).reduce((m, x) => m + (x.on === b.on ? x.n : 0), 0), 0), more = Math.max(0, Math.min(b.n, cap - has)) / 100 * part(b.on);
        if (g.family === "home") share += more * (lives.get(q.id) ?? 0) / all;
        else if (g.family === "research") share += more;
        else {
          const own = parts.filter((x) => (p.def(x.build).workshop || p.def(x.build).extractor || p.def(x.build).role === "relay") && (!b.for || b.for.includes(branch(x) ?? "") || (b.for.includes("main") && branch(x) === main)));
          share += more * own.reduce((n, x) => n + (works.get(x.id) ?? 0), 0) / all;
          if (more && b.on !== "capacity" && own.some((x) => works.get(x.id) && [...dry].some((i) => outs(p.def(x.build), i) > 0))) lacks = true;
        }
      }
      if (HABITS.lever.carters && k.gives?.work && p.def(k.gives.work.build).carry) share += still || rides.has(q.id) ? 0 : Math.max(0, hauled(brain, parts, works) - 1) / all;
      return { share, lacks };
    };
    if (owned.filter((k) => !k.gives?.work || !p.def(k.gives.work.build).carry).length >= (g.family === "home" ? HABITS.lever.homeBonuses : HABITS.lever.bonuses)) continue;
    let best: Better | null = null;
    for (const k of g.kinds) {
      if (k.role !== "bonus" || !k.bonus || owned.includes(k)) continue;
      // one garden is enough at home: the places left are for the turret, the lift, the cab
      if (g.family === "home" && feeds(k) && owned.some(feeds)) continue;
      const { share, lacks } = gain(k);
      if (share < HABITS.lever.bonusLeast && !lacks) continue;
      const locked = !!k.unlock && !s.unlocks.includes(k.unlock), gates = locked ? chain(p, k.unlock!) : null;
      if (locked && (!gates?.length || gates.some(brain.early))) continue;
      const home = g.family === "home", worth = Math.min(HABITS.lever.bonusMost, share * (home ? HABITS.lever.homeGain : HABITS.lever.bonusGain) + (lacks ? HABITS.lever.bonusLacks : 0));
      if (gates) {
        const was = opens.get(k.id);
        opens.set(k.id, { act: { do: "study", gates }, worth: Math.min(HABITS.lever.studyWorth, (was?.worth ?? 0) + worth * 0.7), why: `bonus ${k.id}`, home });
        continue;
      }
      const act = p.quarters.within(q, [k.id]);
      if (act && act.do !== "wait" && (!best || worth > best.worth)) best = { act, worth, why: `bonus ${k.id}`, home };
    }
    if (best) yield best;
  }
  yield* opens.values();
}

/** The people of these posts that carters would free: the share of their time they walk to the reserve and back with what they dug or cut. */
function hauled(brain: Knowledge, parts: readonly Placed[], works: ReadonlyMap<number, number>): number {
  const { p } = brain, { s, rules } = p, stores = p.depots();
  return parts.reduce((n, x) => {
    const ex = p.def(x.build).extractor, crew = works.get(x.id) ?? 0;
    if (!ex || !crew || !stores.length) return n;
    const walk = 2 * Math.min(...stores.map((q) => dist(q, x))) / speedOf(s, rules), pick = 60 * carryOf(s, rules, x) / (ex.perMin * postsFactor(s, rules, x));
    return n + HABITS.lever.carters * crew * walk / (walk + pick);
  }, 0);
}

const feeds = (k: GrowKind) => !!k.bonus?.length && k.bonus.every((b) => b.on === "food");

/** The research of a home with more beds on the same ground, from the second age on. */
function* larger(brain: Knowledge): Generator<Better> {
  const { p } = brain, { s, rules } = p;
  if (s.age < 2) return;
  for (const def of rules.builds) {
    if (def.grows?.family !== "home" || def.age > s.age || def.age < 2) continue;
    const homes = def.grows.kinds.filter((k) => k.gives?.beds), open = Math.max(0, ...homes.filter((k) => !k.unlock || s.unlocks.includes(k.unlock)).map((k) => k.gives!.beds!));
    // the largest that can be learned now, and no other
    for (const k of homes.sort((a, b) => b.gives!.beds! - a.gives!.beds!)) {
      if (k.gives!.beds! <= open || !k.unlock) continue;
      const gates = chain(p, k.unlock);
      if (!gates?.length || gates.some(brain.early)) continue;
      yield { why: `larger home ${k.id}`, worth: HABITS.lever.larger, act: { do: "study", gates } };
      break;
    }
  }
}

/** The next level of a reserve whose carriers could be better equipped (`carrierWish` buys the equipment itself). */
function* reserves(brain: Knowledge): Generator<Better> {
  const { p } = brain, { s, rules } = p, all = Math.max(1, s.citizens.length);
  for (const q of s.placed) {
    if (p.land.beyond(q) || carrierOffer(s, rules, q)?.why?.code !== "carriers_level") continue;
    const crew = s.placed.reduce((n, x) => n + (x.part?.of === q.id && p.def(x.build).role === "relay" ? brain.crew(x) : 0), 0), act = crew ? p.quarters.level(q) : null;
    if (act) yield { act, worth: Math.min(HABITS.lever.bonusMost, 0.01 + 0.25 * crew / all), why: "reserve level" };
  }
}

/** Cutters with nothing left about them, and nobody who plants in their quarter: somebody who does. */
function* replant(brain: Knowledge): Generator<Better> {
  const { p } = brain, def = p.def("nursery_tree");
  if (!def || p.s.age < 2 || planted(brain) || !brain.low("wood")) return;
  for (const q of p.s.placed) {
    if (q.build !== "gatherer" || !q.built || !q.part || p.land.standing(q, p.def(q.build).extractor!.radius + (q.part.radius ?? 0), "wood") >= HABITS.lever.treesEach * (q.part.n ?? 1)) continue;
    const home = p.at(q.part!.of), kind = home && p.def(home.build).grows!.kinds.find((k) => k.gives?.work?.build === def.id);
    if (!home || !kind || (kind.unlock && !p.s.unlocks.includes(kind.unlock)) || p.quarters.count(home, kind.id) >= (q.part.n ?? 1)) continue;
    const act = p.quarters.within(home, [kind.id]);
    if (act?.do === "pay") yield { act, worth: 0.05, why: "replant" };
  }
}

/** The best of them. */
export function better(brain: Knowledge): Better[] {
  const list = [...blocks(brain, upstream(brain)), ...larger(brain), ...reserves(brain), ...replant(brain)].sort((a, b) => b.worth - a.worth);
  const pay = list.filter((x) => x.act.do !== "study"), study = list.filter((x) => x.act.do === "study");
  return [...tools(brain), ...study.slice(0, HABITS.lever.studiesMost), ...pay.filter((x) => !x.home).slice(0, HABITS.lever.bonusAtOnce), ...pay.filter((x) => x.home).slice(0, HABITS.lever.homesMost)];
}

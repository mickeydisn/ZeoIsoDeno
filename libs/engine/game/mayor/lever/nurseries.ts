/** What grows because somebody plants it: nurseries beside those who cut, fields beside those who pick. */
import { placesOf } from "../../conf.ts";
import type { Placed } from "../../types.ts";
import type { Act } from "../act/option.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { gatesOf, waysTo } from "../place/quarters.ts";
import { trade } from "./posts.ts";


/** A young city has nurseries enough: those that stand and those ordered. */
export function planted(k: Knowledge): boolean {
  const { p } = k;
  if (p.s.age >= HABITS.lever.nurseryFrom) return false;
  let n = 0;
  for (const q of p.s.placed) {
    if (p.def(q.build).planter) n += placesOf(p.def(q.build), q);
    for (const u of q.grow?.order?.units ?? []) {
      const build = p.def(q.build).grows!.kinds.find((k) => k.id === u.kind)?.gives?.work?.build;
      if (build && p.def(build).planter) n += u.n * placesOf(p.def(build));
    }
  }
  return n >= HABITS.lever.nurseryHands;
}

/** One more nursery of what `item` grows on, or its research (`share`: nurseries for each place that cuts); null: enough of them, or no hands for those there are. */
export function nursery(k: Knowledge, item: string, study = true, share = HABITS.lever.nurseries): Act | null {
  const { p } = k, cut = p.s.placed.filter((q) => q.built && !p.land.isOutpost(q) && p.def(q.build).extractor?.item === item);
  const there = p.s.placed.filter((q) => p.def(q.build).planter && k.grown(p.def(q.build)) === item);
  if (!cut.length || planted(k) || there.length >= Math.max(1, Math.ceil(cut.length * share)) || there.some((q) => !q.built || !k.crew(q))) return null;
  // no more plants than those who pick them can take
  const sowed = there.reduce((n, q) => n + placesOf(p.def(q.build), q) * p.def(q.build).planter!.perMin, 0), taken = cut.reduce((n, q) => n + k.crew(q) * p.def(q.build).extractor!.perMin, 0);
  if (there.length && sowed >= taken) return null;
  for (const def of p.rules.builds) {
    const act = def.planter && def.age <= k.age && k.grown(def) === item ? trade(k, def, 4) : null;
    if (act && (study || act.do !== "study")) return act;
  }
  return null;
}

/**
 * Pickers and fields of the same plant go by pairs, quarter by quarter: one more picker where the ripe plants wait,
 * one more field where the pickers have none left. Null when each has its share, or when nothing there can be paid.
 */
export function paired(k: Knowledge, item: string): Act | null {
  const { p } = k, post = p.rules.builds.find((b) => b.extractor?.item === item && b.hidden && b.age <= k.age);
  const field = p.rules.builds.find((b) => b.planter && b.age <= k.age && k.grown(b) === item);
  if (!post || !field || waysTo(p.rules, field).some((w) => gatesOf(p, w)?.length)) return null;
  const count = (home: Placed, build: string) => p.s.placed.reduce((n, q) => n + (q.part?.of === home.id && q.build === build ? q.part.n : 0), 0);
  const homes = waysTo(p.rules, post).flatMap((w) => p.quarters.of(w.grow.id).map((q) => ({ q, kind: w.kind.id })))
    .map((h) => ({ ...h, ripe: p.land.standing(h.q, field.planter!.radius, item), hands: count(h.q, post.id), beds: count(h.q, field.id) }));
  const pay = (home: Placed, kinds: string[]) => {
    const act = p.quarters.within(home, kinds);
    return act?.do === "pay" && !p.lacks(act.cost) ? act : null;
  };
  for (const h of homes.filter((x) => x.ripe >= (x.hands + 1) * HABITS.lever.ripe).sort((x, y) => y.ripe - x.ripe)) {
    const act = pay(h.q, [h.kind]);
    if (act) return act;
  }
  const kinds = waysTo(p.rules, field).map((w) => w.kind.id);
  for (const h of homes.filter((x) => x.hands > x.beds && x.ripe < x.hands).sort((x, y) => (y.hands - y.beds) - (x.hands - x.beds))) {
    const act = pay(h.q, kinds);
    if (act) return act;
  }
  return null;
}

/**
 * No ground is rich enough in `item` for a new quarter: a post in the quarter that has the most of it about, and the
 * nursery that plants round it (`trees`), its research first. Null: nothing plants it, or no quarter has room.
 */
export function sown(k: Knowledge, item: string): Act | null {
  const { p } = k, post = p.rules.builds.find((b) => b.extractor?.item === item && b.hidden && b.age <= k.age);
  const def = p.rules.builds.find((b) => b.planter && b.age <= k.age && k.grown(b) === item);
  if (!post || !def) return null;
  const gates = waysTo(p.rules, def).map((w) => gatesOf(p, w)).find((g) => g);
  if (!gates) return null;
  if (gates.length) return { do: "study", gates };
  const about = (q: Placed) => p.land.standing(q, def.planter!.radius, item);
  const homes = waysTo(p.rules, post).flatMap((w) => p.quarters.of(w.grow.id).map((q) => ({ q, kind: w.kind.id, n: about(q) }))).sort((a, b) => b.n - a.n);
  let dear: Act | null = null;
  for (const { q, kind } of homes) {
    const act = p.quarters.within(q, [kind]);
    if (act?.do !== "pay") continue;
    if (!p.lacks(act.cost)) return act;
    dear ??= act;
  }
  // no camp has room for its pickers and its field: a new one, once those that were founded have grown
  const grow = waysTo(p.rules, post)[0]?.grow, camps = grow ? p.quarters.of(grow.id) : [];
  return grow && camps.length && camps.every((q) => p.quarters.units(q) >= HABITS.lever.grown) ? p.quarters.place(grow) : dear;
}

/** A new quarter for the pickers of `item` and their first field, once those that stand have grown. */
export function camped(k: Knowledge, item: string): Act | null {
  const { p } = k, post = p.rules.builds.find((b) => b.extractor?.item === item && b.hidden && b.age <= k.age);
  const grow = post && waysTo(p.rules, post)[0]?.grow, camps = grow ? p.quarters.of(grow.id) : [];
  return grow && camps.length && camps.every((q) => p.quarters.units(q) >= HABITS.lever.grown) && !k.memory.rests(`camped ${item}`, HABITS.lever.campAgain) ? (k.memory.mark(`camped ${item}`), p.quarters.place(grow)) : null;
}

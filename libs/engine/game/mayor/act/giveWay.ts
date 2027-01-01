/**
 * No room for those who pick a thing, while it grows about a quarter of the same sort that may not take them (its trades
 * do not go together, or it is full): the quarter there that serves the least gives its ground up, and theirs is founded
 * on it. It only goes when others pick all that it picks, and nobody sleeps there.
 */
import type { Placed } from "../../types.ts";
import { unitsOf } from "../../growing/lookup.ts";
import { bedsOf } from "../../research/effects.ts";
import { spent } from "../know/chain.ts";
import { makersOf } from "../know/forecast.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { gatesOf, waysTo } from "../place/gates.ts";
import type { Steps } from "./steps.ts";

export interface GivesWay {
  q: Placed;
  run: () => Steps<boolean>;
}

export function givesWay(b: Knowledge, item: string): GivesWay | null {
  const { p, memory } = b, key = `ground ${item}`;
  // one at a time: the last one founded gets its people first
  if (memory.rests(key, HABITS.lever.farAgain)) return null;
  const post = p.rules.builds.find((x) => x.hidden && x.extractor?.item === item && !x.extractor.restPerMin && x.age <= p.s.age);
  const way = post && waysTo(p.rules, post).find((w) => gatesOf(p, w)?.length === 0), ex = post?.extractor;
  if (!way || !ex || makersOf(b, item).some((q) => q.built && !spent(p, q))) return null;
  /** Its posts are others' work too: all it picks is picked elsewhere, and does not lack. */
  const spare = (q: Placed) => p.parts(q.id).every((x) => {
    const def = p.def(x.build), mine = def.extractor?.item;
    if (def.workshop || def.school || bedsOf(p.s, p.rules, x, true)) return false;
    return !mine || (!b.low(mine) && makersOf(b, mine).some((y) => y.built && !spent(p, y) && (y.part?.of ?? y.id) !== q.id));
  });
  const list = p.quarters.of(way.grow.id).filter((q) =>
    q.built && q.grow!.grown.length && !q.grow!.order && !q.rise && !p.land.isOutpost(q) && !p.quarters.count(q, way.kind.id) &&
    p.land.standing(q, ex.radius + 4, item) >= ex.need && spare(q)
  );
  const q = list.sort((a, c) => unitsOf(a.grow!.done).length - unitsOf(c.grow!.done).length)[0];
  if (!q || p.lacks(p.cost(way.grow))) return null;
  const at = { x: q.x, y: q.y };
  return {
    q,
    run: function* () {
      const cost = p.cost(way.grow);
      yield* p.empty(cost);
      // nothing is taken down before the whole price of what replaces it is in the bag
      if (p.fits(cost) && (yield* p.load(cost)).length) return false;
      yield* p.walkTo(q, 2);
      if (p.send({ type: "dismantle", id: q.id }).some((e) => e.type === "refused")) return false;
      b.stale();
      memory.mark(key);
      return yield* p.raise(way.grow.id, at, false, undefined, item);
    },
  };
}

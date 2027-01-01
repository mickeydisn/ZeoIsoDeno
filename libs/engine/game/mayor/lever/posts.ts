/** One more of a trade: a piece of a quarter, or a building of its own. */
import type { GrowKind } from "../../growing/types.ts";
import type { BuildDef, Placed, Point } from "../../types.ts";
import type { Act, Pay } from "../act/option.ts";
import { makersOf } from "../know/forecast.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { wayTo } from "../know/plan.ts";
import { allWays, gatesOf, tradeOf, type Way, waysTo } from "../place/gates.ts";
import { HABITS } from "../know/habits.ts";
import { current } from "./power.ts";
import { dist } from "../../common.ts";

/** One more of this trade: a piece of a quarter, or a building. */
export function trade(k: Knowledge, def: BuildDef, most = 1): Act | null {
  const { p } = k;
  // tables with nobody at them: hands or matter are what lacks, not one more table
  if (def.tableOf) {
    const same = p.s.placed.filter((q) => q.part && tradeOf(p.def(q.build)) === tradeOf(def) && p.def(q.build).tableOf);
    if (same.reduce((n, q) => n + q.part!.n - k.crew(q), 0) > 1) return null;
  }
  if (def.hidden || def.tableOf) {
    const ways = waysTo(p.rules, def), act = p.quarters.more(ways, most);
    return act ?? (def.power?.needs && def.power.grid === "electric" && ways[0] && gatesOf(p, ways[0])?.length === 0 ? current(p, ways[0].grow.id) : null);
  }
  const way = wayTo(p, def);
  if (!way) return null;
  if (way.gates.length) return { do: "study", gates: way.gates };
  const at = def.extractor && p.land.source(def.extractor.item);
  return at && p.land.isOutpost(at) ? null : single(k, def, at || undefined); // an outpost: see act/outposts.ts
}

/** One more unit among the kinds that pass, the best for its price first. */
export function kinds(k: Knowledge, test: (kind: GrowKind) => boolean, worth: (w: Way) => number, most: number, study = false, near?: Placed): Act | null {
  const { p } = k, ways = allWays(p.rules).filter((w) => w.grow.age <= p.s.age && test(w.kind)).sort((a, b) => worth(b) - worth(a));
  const act = p.quarters.more(ways, most, near);
  return act?.do === "study" && !study ? null : act;
}

/** A building placed alone. */
export function single({ p }: Knowledge, def: BuildDef, at?: Point & { to?: Point }): Pay {
  return { do: "pay", sort: "building", build: def.id, what: def.id, cost: p.cost(def), run: () => p.raise(def.id, at && { x: at.x, y: at.y }, !!at && p.land.isOutpost(at), at?.to) };
}

/** A building of its own that digs what these posts pick (a quarry), beside a good place. */
export function pit(k: Knowledge, def: BuildDef): Act | null {
  const { p } = k, item = def.extractor?.item, b = item && p.rules.builds.find((x) => x.extractor?.item === item && !x.hidden && k.open(x.id));
  const at = b && p.land.source(item!);
  return b && at && !p.land.isOutpost(at) && p.all(b.id).length < HABITS.lever.pits ? single(k, b, at) : null;
}

/** May a pile be put up there: it is known, and none was a moment ago? */
export const mayPile = (k: Knowledge, id: number): boolean => k.open("woodpile") && !k.memory.rests(`pile ${id}`, HABITS.lever.pileAgain);

/** A pile beside this post. */
export function pile(k: Knowledge, q: Point & { id: number }): Pay {
  const act = single(k, k.p.def("woodpile"), { x: q.x, y: q.y });
  return { ...act, run: () => (k.memory.mark(`pile ${q.id}`), act.run()) };
}

/** A far mine with no reserve beside it: its people walk to the city with each load. The mayor brings what lies there (act/outposts.ts). */
export function farPile(k: Knowledge, item: string): Act | null {
  const { p } = k, far = makersOf(k, item).find((q) => q.built && p.land.isOutpost(q) && !(p.s.mono?.stations ?? []).some((x) => x.of === (q.part?.of ?? q.id)) && mayPile(k, q.id) && !p.role("depot").some((d) => dist(d, q) < HABITS.lever.pileNear && p.roomOf(item, [d]) > 0));
  return far ? pile(k, far) : null;
}

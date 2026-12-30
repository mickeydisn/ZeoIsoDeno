/** What the age asks for as such: its quests, one by one, and its great work. */
import { holds } from "../../goals/objectives.ts";
import type { BuildDef, ObjectiveDef } from "../../types.ts";
import type { Act } from "../act/option.ts";
import type { Steps } from "../act/steps.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { makersOf } from "../know/forecast.ts";
import type { Means } from "./means.ts";
import { wayTo } from "../know/plan.ts";
import { chain, waysTo } from "../place/gates.ts";
import { camp } from "./camps.ts";
import { single, trade } from "./posts.ts";
import { HABITS } from "../know/habits.ts";

/** What the quest asks, as an act. */
export function quest(k: Knowledge, o: ObjectiveDef, means: Pick<Means, "act">): Act | null {
  const { p } = k, w = o.when;
  if (holds(w, p.s, p.rules)) return null;
  const study = (id: string): Act | null => {
    const gates = chain(p, id);
    return gates?.length ? { do: "study", gates } : null;
  };
  if (w.type === "unlocked") return study(w.unlock);
  // things to make or to bring, and nothing that makes one of them stands: its research or its workshop, by the chain of needs
  if (w.type === "produced" || w.type === "rate" || w.type === "automated") {
    const item = (w.type === "automated" ? w.items : [w.item]).find((i) => !makersOf(k, i).some((q) => q.built));
    return item ? means.act(item) : null;
  }
  if (w.type === "grown") {
    const act = p.quarters.grown(w.build, w.n, w.kind), kind = p.def(w.build).grows?.kinds.find((k) => k.id === w.kind);
    const item = kind?.gives?.work && p.def(kind.gives.work.build).extractor?.item;
    // no place beside what it picks: where the land has the most of it, a little farther
    // (nor a level nobody can pay yet, for the sake of one post)
    return (item && act?.do === "pay" && (k.memory.missedIn(act, HABITS.every.elsewhere) || (act.sort === "level" && p.lacks(act.cost))) && camp(k, item)) || act;
  }
  if (w.type === "built") {
    const def = p.def(w.build);
    if (def.ageUp !== undefined) return great(k, def);
    if (def.grows) return p.quarters.grown(def.id, 1);
    if (p.all(def.id).length >= w.n) return { do: "wait", what: def.id };
    return trade(k, def);
  }
  if (w.type === "crafted") {
    const r = p.rules.recipes.find((x) => x.id === w.recipe)!;
    return { do: "pay", sort: "hand", recipe: r.id, what: r.id, cost: r.in, run: () => p.craft(r.id) };
  }
  if (w.type === "seen") {
    // the mayor goes there and touches it
    const see = function* (): Steps<boolean> {
      yield* p.as("trip", () => p.pick(w.item, 1, p.land.source(w.item) ?? p.land.camp));
      return holds(w, p.s, p.rules);
    };
    return { do: "pay", sort: "look", what: `see ${w.item}`, cost: [], run: see };
  }
  return null;
}

/** The great work, or the next thing on the way to it. */
export function great(k: Knowledge, def: BuildDef): Act | null {
  const { p } = k;
  if (p.all(def.id).length) return { do: "wait", what: def.id };
  if (!def.hidden) {
    const way = wayTo(p, def);
    return !way ? null : way.gates.length ? { do: "study", gates: way.gates } : single(k, def);
  }
  // a block of its quarter, ordered as soon as it may be
  const ways = waysTo(p.rules, def);
  if (ways.some((w) => p.quarters.of(w.grow.id).some((q) => p.quarters.count(q, w.kind.id)))) {
    p.quarters.unblock();
    return { do: "wait", what: def.id };
  }
  const act = p.quarters.more(ways);
  // the block of a monument is ordered at once: its pieces are brought as they are made, never held all together
  return act?.do === "pay" && ways.some((w) => act.sort === "piece" && act.build === w.grow.id && act.kind === w.kind.id) ? { ...act, cost: [] } : act;
}

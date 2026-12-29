/** What the chains are made of today: the mines that are dug out, what is waited for down to the raw things, the real pace of a trade. */
import { reachOf } from "../flows.ts";
import { centerOf } from "../graph.ts";
import { extractorOf } from "../levels.ts";
import { POCKET } from "../nourriture.ts";
import type { BuildDef, Placed } from "../types.ts";
import type { Brain } from "./brain.ts";
import { HABITS } from "./habits.ts";
import type { Hands } from "./hands.ts";
import { outs } from "./plan.ts";

/** With fewer pieces than this of a thing waited for, its makers are looked at too. */
const DRY = 60;

/** What walks or swims is not counted on the ground. */
const MOVES = new Set(["meat", "hide", "fish"]);
/** What was seen about each post, and for how long it holds. */
const bare = new WeakMap<Placed, { at: number; yes: boolean }>(), HOLDS = 60;

/** Has the mine dug all its deposit, or a post nothing left about it to pick? Nobody more would change that. */
export function spent(p: Hands, q: Placed): boolean {
  const ex = extractorOf(p.def(q.build), q);
  if (ex && !ex.restPerMin && !p.def(q.build).needWater && !MOVES.has(ex.item)) {
    let seen = bare.get(q);
    if (!seen || Math.abs(p.s.time - seen.at) > HOLDS) bare.set(q, seen = { at: p.s.time, yes: p.land.standing(q, ex.radius, ex.item) < ex.need });
    return seen.yes;
  }
  return !!ex?.restPerMin && !!p.world.view.near && reachOf(p.s, p.rules, centerOf(q), ex, p.world.view).pieces <= 2 * POCKET;
}

/** All that what the city waits for is made of, down to the mines and the harvests, as far as the reserves are near empty of it. */
export function upstream(brain: Brain): Set<string> {
  const { p } = brain, out = new Set<string>();
  const go = (item: string) => {
    if (out.has(item) || p.have(item) >= DRY || !p.rules.items.some((x) => x.id === item)) return;
    out.add(item);
    const makers = p.s.placed.filter((q) => q.built && outs(p.def(q.build), item) > 0), maker = makers.find((q) => !p.def(q.build).tableOf) ?? makers[0];
    for (const c of (maker && p.def(maker.build).workshop?.in) ?? []) go(c.id);
  };
  for (const n of brain.daily.note.needs) if (n.item && ["site", "study", "input"].includes(n.kind)) go(n.item);
  const wanted = brain.lack.split(": ")[1];
  if (wanted) go(wanted);
  return out;
}

/** The share of its nominal pace one person really brings, walks and waits counted. */
export function pace(brain: Brain, def: BuildDef, item: string): number {
  const rate = outs(def, item);
  const crew = brain.p.s.placed.reduce((n, q) => n + (q.built && outs(brain.p.def(q.build), item) > 0 && !spent(brain.p, q) ? brain.crew(q) : 0), 0);
  const seen = crew ? 60 * (brain.daily.note.flow[item] ?? 0) / crew : 0;
  // what was seen is the truth; the habit serves only for a trade nobody has worked at yet
  return Math.min(rate, Math.max(seen, rate * (seen ? HABITS.leastPace : HABITS.realPace)));
}

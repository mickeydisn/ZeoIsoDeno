/** What the chains are made of today: the mines that are dug out, what is waited for down to the raw things, the real pace of a trade. */
import { placesOf } from "../../conf.ts";
import { reachOf } from "../../goods/flows.ts";
import { headsOf, PAIR } from "../../work/herds.ts";
import { centerOf } from "../../roads/graph.ts";
import { extractorOf } from "../../sites/levels.ts";
import { POCKET } from "../../day/nourriture.ts";
import type { BuildDef, GameState, Placed } from "../../types.ts";
import { seedComing } from "../../day/nourriture.ts";
import type { Knowledge } from "./knowledge.ts";
import { HABITS } from "./habits.ts";
import type { Hands } from "../act/hands.ts";
import { outs } from "../../rules/lookup.ts";

/** What walks or swims is not counted on the ground. */
const MOVES = new Set(["meat", "hide", "fish"]);
/** What was seen about each post, and for how long it holds. */
const bare = new WeakMap<Placed, { at: number; yes: boolean }>(), HOLDS = 60;

/** Has the mine dug all its deposit, or a post too little left about it to pick (the engine sends nobody there then)? Nobody more would change that. */
export function spent(p: Hands, q: Placed): boolean {
  const ex = extractorOf(p.def(q.build), q);
  if (ex && !ex.restPerMin && !p.def(q.build).needWater && !MOVES.has(ex.item)) {
    let seen = bare.get(q);
    if (!seen || Math.abs(p.s.time - seen.at) > HOLDS) bare.set(q, seen = { at: p.s.time, yes: Math.min(q.supply ?? Infinity, p.land.standing(centerOf(q), ex.radius, ex.item)) < ex.need });
    return seen.yes;
  }
  return !!ex?.restPerMin && !!p.world.view.near && reachOf(p.s, p.rules, centerOf(q), ex, p.world.view).pieces <= 2 * POCKET;
}

/** A pen still waiting for its first pair: it cannot run. */
export const beastless = (def: BuildDef, q: Placed): boolean => !!def.herd && headsOf(q, def.herd) < PAIR;
/** People a post takes: one at most where the workshop cannot run yet. */
export const roomOf = (p: Hands, q: Placed): number => beastless(p.def(q.build), q) ? 1 : placesOf(p.def(q.build), q);

/** The quarters whose posts a train empties, with what it takes there. */
export function served(s: GameState): Map<number, Set<string>> {
  const out = new Map<number, Set<string>>(), { mono } = s;
  for (const line of mono?.lines ?? []) {
    if (!mono!.trains.some((t) => t.line === line.id)) continue;
    for (const o of line.orders) {
      const st = Array.isArray(o.take) && mono!.stations.find((x) => x.id === o.station);
      if (st) out.set(st.of, new Set([...out.get(st.of) ?? [], ...o.take as string[]]));
    }
  }
  return out;
}

/** Past all the streets with no train: what it digs stays beside it, and its full pile says nothing of the city. */
export const cut = (p: Hands, q: Placed): boolean => !!p.def(q.build).extractor && p.land.beyond(q) && !served(p.s).has(q.part?.of ?? q.id);

/** The far reserves that hold `item` where neither a street nor a running train brings it to the city. */
export const stranded = (p: Hands, item: string): Placed[] => {
  const train = served(p.s);
  return p.role("depot").filter((q) => p.land.isOutpost(q) && q.store.some((x) => x.id === item && x.n > 0) && !p.land.linked(q) && !train.get(q.part?.of ?? q.id)?.has(item));
};

/** Does a post give nothing more? The mark of the engine may be old: what stands about it now decides (what moves is not counted: the mark). */
export const gone = (p: Hands, q: Placed): boolean => {
  const ex = q.empty === "plants_gone" ? p.def(q.build).extractor : undefined;
  if (!ex) return false;
  if (seedComing({ s: p.s, rules: p.rules, events: [], view: p.world.view }, centerOf(q), extractorOf(p.def(q.build), q)!.radius, ex.item)) return false;
  return MOVES.has(ex.item) || !!p.def(q.build).needWater || spent(p, q);
};

/** All that what the city waits for is made of, down to the mines and the harvests, as far as the reserves are near empty of it. */
export function upstream(brain: Knowledge): Set<string> {
  const { p } = brain, out = new Set<string>();
  const go = (item: string) => {
    if (out.has(item) || !brain.low(item) || !p.rules.items.some((x) => x.id === item)) return;
    out.add(item);
    const makers = p.s.placed.filter((q) => q.built && outs(p.def(q.build), item) > 0), maker = makers.find((q) => !p.def(q.build).tableOf) ?? makers[0];
    for (const c of (maker && p.def(maker.build).workshop?.in) ?? []) go(c.id);
  };
  for (const n of brain.daily.note.needs) if (n.item && ["site", "study", "input"].includes(n.kind)) go(n.item);
  const wanted = brain.lacking?.item;
  if (wanted) go(wanted);
  return out;
}

/** The share of its nominal pace one person really brings, walks and waits counted. */
export function pace(brain: Knowledge, def: BuildDef, item: string): number {
  const rate = outs(def, item);
  const crew = brain.p.s.placed.reduce((n, q) => n + (q.built && outs(brain.p.def(q.build), item) > 0 && !spent(brain.p, q) ? brain.crew(q) : 0), 0);
  const seen = crew ? 60 * Math.max(0, (brain.daily.note.flow[item] ?? 0) - (brain.daily.note.bought?.[item] ?? 0)) / crew : 0;
  // what was seen is the truth; the habit serves only for a trade nobody has worked at yet
  return Math.min(rate, Math.max(seen, rate * (seen ? HABITS.know.leastPace : HABITS.know.realPace)));
}

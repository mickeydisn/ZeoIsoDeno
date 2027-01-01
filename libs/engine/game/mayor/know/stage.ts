/** What is waited for and lacks (the next stage of the great work, the sites), and the workshops that leave it alone until it is there. */
import { peopleShort } from "../../sites/building.ts";
import type { BuildDef, Placed, Stack } from "../../types.ts";
import type { Hands } from "../act/hands.ts";
import { makersOf } from "./forecast.ts";
import type { Knowledge } from "./knowledge.ts";

/** The price of the next stage of this site, or null while it asks for none. */
export function stageCost(p: Hands, site: Placed): Stack[] | null {
  const def = p.def(site.build), stage = def.stages?.[site.stage ?? 99];
  if (!stage || site.due || peopleShort(p.s, def, site)) return null;
  const f = site.costFactor ?? 1;
  return stage.cost.map((c) => ({ id: c.id, n: Math.max(1, Math.round(c.n * f)) }));
}

/** What the stages that wait ask for. */
export const stageWaits = (k: Knowledge): Stack[] => (k.bill?.monuments ?? []).flatMap((d: BuildDef) => k.p.all(d.id)).flatMap((q) => stageCost(k.p, q) ?? []);

export interface Hold {
  /** The goods that lack for the stage or the sites. */
  on: string[];
  /** Must this post wait? */
  holds(q: Placed): boolean;
}

export function stageHold(k: Knowledge): Hold {
  const cost = stageWaits(k);
  const short = cost.filter((c) => k.p.have(c.id) < c.n).map((c) => c.id), part = new Set<string>();
  const waited = [...k.p.quarters?.owed() ?? []].filter(([id, n]) => k.p.have(id) < n).map(([id]) => id);
  const go = (item: string) => {
    if (part.has(item)) return;
    part.add(item);
    for (const q of makersOf(k, item)) for (const c of k.p.def(q.build).workshop?.in ?? []) go(c.id);
  };
  // (what the stage has enough of already takes no more of what it lacks: eight dynamos are there, the next one would eat its wire)
  short.forEach(go);
  /** Does another standing post give `item` without taking `spared`? */
  const otherWay = (q: Placed, item: string, spared: string) => makersOf(k, item).some((o) => o.id !== q.id && o.built && !k.p.def(o.build).workshop?.in.some((c) => c.id === spared));
  return {
    on: [...short, ...waited],
    holds(q) {
      const w = k.p.def(q.build).workshop;
      if (!w) return false;
      // the stage lacks what it takes and has no use for what it gives
      if (w.in.some((c) => short.includes(c.id)) && !w.out.some((o) => part.has(o.id))) return true;
      // a site waits for what it takes, and all it gives can be had another way
      return w.in.some((c) => waited.includes(c.id) && w.out.every((o) => otherWay(q, o.id, c.id)));
    },
  };
}

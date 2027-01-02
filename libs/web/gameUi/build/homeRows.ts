/** What a home is now: its people, its beds, and who would have to leave. */
import { evictions, lodgedAt } from "@iso-engine/game/people/homes.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { bedsOf } from "@iso-engine/game/research/effects.ts";

export interface HomeView {
  /** The people it houses, the beds left open, all its beds. */
  living: number;
  open: number;
  all: number;
  /** What closing one more bed, or all of them, does to people; empty: nobody has to leave the village. */
  less: string;
  empty: string;
}

const outText = (o: { out: number; moved: number; leave: number }): string => {
  const some = (n: number) => n > 1 ? `${n} n'auront` : "1 n'aura";
  return o.leave ? `${some(o.leave)} pas de lit et ${o.leave > 1 ? "finiront" : "finira"} par partir` : "";
};

/** Null: nobody can live there. */
export function homeView(s: GameState, rules: Rules, p: Placed): HomeView | null {
  const all = bedsOf(s, rules, p, true), living = lodgedAt(s, p.id);
  if (!all && !living) return null;
  const open = bedsOf(s, rules, p);
  return { living, open, all, less: open > 0 ? outText(evictions(s, rules, p, open - 1)) : "", empty: open > 0 ? outText(evictions(s, rules, p, 0)) : "" };
}

/**
 * The coin of the age: what the next researches on the way to its great work lack (`pieces`), and what making them takes,
 * down the chain (`chain`). Its workshop is founded and filled first (choose/arbiter.ts, know/posts.ts), the chain is kept
 * from every other wish (choose/purse.ts) and brought by hand (act/jobs.ts). Nothing lacks: nothing is kept.
 */
import { HABITS } from "./habits.ts";
import type { Knowledge } from "./knowledge.ts";
import { billOf, makerOf } from "./plan.ts";

export interface Coin {
  pieces: Map<string, number>;
  chain: Map<string, number>;
}

export const noCoin = (): Coin => ({ pieces: new Map(), chain: new Map() });

export function coinOf(k: Knowledge): Coin {
  const { p } = k, coin = noCoin(), asked = new Map<string, number>();
  // (no wish, no quest: only what the great work itself takes)
  const next = billOf(p, []).unlocks.filter((u) => !p.s.unlocks.includes(u.id) && !k.early(u)).slice(0, HABITS.know.coinAhead);
  for (const u of next) {
    const fed = p.s.research?.unlock === u.id ? p.s.research.fed : p.s.kept?.[u.id] ?? {};
    for (const c of u.cost) asked.set(c.id, (asked.get(c.id) ?? 0) + Math.max(0, c.n - (fed[c.id] ?? 0)));
  }
  const down = (id: string, n: number, depth: number) => {
    const made = makerOf(p, id)?.def.workshop;
    if (!made || depth > 5) return;
    const times = Math.ceil(n / (made.out.find((o) => o.id === id)?.n ?? 1));
    for (const c of made.in) {
      coin.chain.set(c.id, (coin.chain.get(c.id) ?? 0) + c.n * times);
      const short = Math.min(c.n * times, coin.chain.get(c.id)! - p.have(c.id));
      if (short > 0) down(c.id, short, depth + 1);
    }
  };
  for (const [id, n] of asked) {
    const lack = n - p.have(id);
    if (lack <= 0 || !makerOf(p, id)?.def.workshop) continue;
    coin.pieces.set(id, lack);
    down(id, lack, 0);
  }
  return coin;
}

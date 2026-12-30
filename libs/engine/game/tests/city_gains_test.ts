/** What a rank gives is something that happens: visitors bring more, the links carry more, orders come sooner. */
import { assert, assertEquals } from "@std/assert";
import { CARRY_BONUS, RANKS, VISIT_BONUS } from "../towns/cityRules.ts";
import { linkRate } from "../towns/towns.ts";
import { VISIT_FIRST, VISIT_EVERY, visitNow } from "../towns/visits.ts";
import type { GameState } from "../types.ts";
import { game, peopled, rules } from "./worldFixture.ts";

const ranked = (s: GameState, rank: number): GameState => ({ ...s, city: { rank, know: 0, done: 0, next: 0 } });

Deno.test("city gains: every rank says what it gives", () => {
  for (const r of RANKS.slice(1)) assert(r.gains.length >= 2, r.name);
});

Deno.test("city gains: a visitor brings more in a higher place", () => {
  const s = peopled(game());
  s.stats.produced = { wood: 50 };
  s.time = VISIT_FIRST + 2 * VISIT_EVERY + 1; // the third visit is a gift
  const low = visitNow(ranked(s, 0))!, high = visitNow(ranked(s, 3))!;
  assertEquals(low.kind, "gift");
  assertEquals(high.get.n, Math.round(low.get.n * (1 + 3 * VISIT_BONUS)));
});

Deno.test("city gains: from Ville the links carry more", () => {
  const s = peopled(game());
  s.towns = [{ id: 1, name: "a", biome: "coast", x: 80, y: 0, level: 1, stock: [], grows: [], acc: 0 }];
  const link = { id: 1, a: 1, b: 0, kind: rules.links![0].id, item: "salt", acc: 0 };
  assertEquals(linkRate(ranked(s, 4), rules, link), linkRate(ranked(s, 3), rules, link) * (1 + CARRY_BONUS));
});

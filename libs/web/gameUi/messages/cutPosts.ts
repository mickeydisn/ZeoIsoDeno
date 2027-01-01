/** The free posts that no path joins to the people who could work there: what the player has to join. Pure. */
import { wantedOf } from "@iso-engine/game/conf.ts";
import { linkedIn } from "@iso-engine/game/goods/limits.ts";
import { jobPosts } from "@iso-engine/game/people/jobs.ts";
import { buildOf } from "@iso-engine/game/rules/lookup.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

/** Nobody works there, and none of those without work (of all the people, when everybody works) can walk to it. One a quarter. */
export function cutPosts(s: GameState, rules: Rules): number[] {
  const taken = new Set(s.citizens.map((z) => z.job));
  const empty = jobPosts(s, rules).filter((p) => !taken.has(p.id) && wantedOf(buildOf(rules, p.build)!, p) > 0);
  if (!empty.length) return [];
  const lodged = s.citizens.filter((z) => z.home !== null), free = lodged.filter((z) => z.job === null);
  const homes = [...new Set((free.length ? free : lodged).map((z) => z.home!))];
  if (!homes.length) return [];
  const linked = linkedIn(s, rules), out = new Map<number, number>();
  for (const p of empty) {
    const quarter = p.part?.of ?? p.id;
    if (!out.has(quarter) && !homes.some((home) => linked(home, p.id))) out.set(quarter, p.id);
  }
  return [...out.values()];
}

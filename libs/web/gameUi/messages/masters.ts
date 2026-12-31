/** "Aelis est maître !": one by one for the first masters of a game, then grouped, at most once a game day. */
import { nowOf } from "@iso-engine/game/day/rules.ts";
import { GRADE_SECONDS } from "@iso-engine/game/research/skills.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

export const ONE_BY_ONE = 10;
/** By game: those not said yet, and the day of the last grouped message. Kept as long as the page. */
const games = new Map<string, { waiting: number; day: number }>();

const mastersOf = (s: GameState): number => s.citizens.filter((z) => Object.values(z.xp ?? {}).some((done) => done >= GRADE_SECONDS[1])).length;

/** The lower grades are news in a small village only. */
export const gradesSaid = (s: GameState): boolean => mastersOf(s) <= ONE_BY_ONE;

/** What to say of the new master `name`; null: said later, with the others. */
export function masterSaid(s: GameState, rules: Rules, name: string): string | null {
  if (gradesSaid(s)) return `${name} est maître ! ★★★`;
  const key = `${s.seed}:${s.world?.id ?? ""}:${s.planet ?? ""}`, game = games.get(key) ?? { waiting: 0, day: -1 };
  games.set(key, game);
  game.waiting++;
  const day = rules.settings.dayMinutes ? nowOf(s, rules).day : Math.floor(s.time / 1200);
  if (day === game.day) return null;
  const n = game.waiting;
  game.waiting = 0;
  game.day = day;
  return n > 1 ? `${n} nouveaux maîtres ! ★★★` : "Un nouveau maître ! ★★★";
}

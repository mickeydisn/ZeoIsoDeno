/**
 * Visits: now and then someone comes to the village (a citizen with a wish, a merchant, a traveller).
 * Always optional: nothing is lost if the player says nothing, and the visitor leaves.
 * Everything comes from the seed and the clock, so a saved game finds the same visit; the only thing
 * kept is the number of the last visit answered (`visited`).
 */
import { createRng } from "../../core/rng.ts";
import { VISIT_BONUS } from "./cityRules.ts";
import { Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { nameOf } from "../rules/lookup.ts";
import { lacking, receive, spend } from "../goods/stock.ts";
import type { GameState, Stack } from "../types.ts";

/** One visit each `VISIT_EVERY` seconds, which waits `VISIT_STAYS` seconds; none before `VISIT_FIRST`. */
export const VISIT_EVERY = 240, VISIT_STAYS = 180, VISIT_FIRST = 240;

export type VisitKind = "wish" | "trade" | "gift";

export interface Visit {
  n: number;
  kind: VisitKind;
  give: Stack | null;
  get: Stack;
  /** Seconds before the visitor leaves. */
  left: number;
}

const KINDS: VisitKind[] = ["wish", "trade", "gift"];

/** The visitor here now, or null. Only asks for things the village has already made. */
export function visitNow(s: GameState): Visit | null {
  const n = Math.floor((s.time - VISIT_FIRST) / VISIT_EVERY);
  if (n < 0 || !s.citizens.length || n <= (s.visited ?? -1)) return null;
  const left = VISIT_STAYS - (s.time - VISIT_FIRST - n * VISIT_EVERY);
  if (left <= 0) return null;
  const known = Object.keys(s.stats.produced).filter((id) => s.stats.produced[id] >= 20).sort();
  if (!known.length) return null;
  const rng = createRng(Math.imul(s.seed | 0, 31) + n + 1);
  const pick = () => known[Math.floor(rng() * known.length)];
  const size = 10 + 5 * s.age;
  const kind = KINDS[n % KINDS.length];
  const first = pick(), others = known.filter((id) => id !== first);
  const second = others.length ? others[Math.floor(rng() * others.length)] : first;
  // the higher the rank of the place, the more the visitor brings
  const more = 1 + VISIT_BONUS * (s.city?.rank ?? 0);
  if (kind === "gift") return { n, kind, give: null, get: { id: first, n: Math.round(size * more) }, left };
  // a wish is paid back less than a trade: its reward is the feast
  return { n, kind, give: { id: first, n: size }, get: { id: second, n: Math.round(size * (kind === "trade" ? 1.5 : 1) * more) }, left };
}

/** Says no to the visitor `n`: nothing is paid and the visitor goes; the next one still comes. */
export function declineVisit(c: Ctx, n: number): void {
  if (visitNow(c.s)?.n !== n) throw new Refusal("visit_gone");
  c.s.visited = n;
}

/** Says yes to the visitor `n`: pays, receives, and the visitor goes. */
export function answerVisit(c: Ctx, n: number): void {
  const v = visitNow(c.s);
  if (!v || v.n !== n) throw new Refusal("visit_gone");
  if (v.give) {
    const short = lacking(c, [v.give]);
    if (short) throw new Refusal("not_enough", { item: nameOf(c.rules, short.id), need: short.need, have: short.have });
    spend(c, [v.give]);
  }
  if (!receive(c, [v.get])) throw new Refusal("bag_full"); // a refusal changes nothing
  c.s.visited = n;
  c.events.push({ type: "visitDone", kind: v.kind, item: v.get.id, n: v.get.n });
}

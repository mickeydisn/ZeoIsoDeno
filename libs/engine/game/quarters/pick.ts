/**
 * What a mayor (cityMayor/) or the robot (mayor/) adds to a quarter next, read from what the rules of the quarters
 * answer (`GrowRoom`): the block that opens the way to the one wanted, a block that just fills, or what its people
 * lack. Pure.
 */
import type { GrowRoom } from "../growing/room.ts";
import type { GrowKind, GrowsDef } from "../growing/types.ts";
import { comfortOf, quarterLacks } from "./bonus.ts";
import type { GameState, Placed, Rules } from "../types.ts";

/** `order`: the block to order now; `study`: the research one of the blocks on the way waits for. */
export type Step = { order: string } | { study: string };

/** `shut`: courts that found no ground lately, another is taken. The next block on the way to `id`: itself, a court when there is no place, what it asks for, the key of a second branch. Null: not in this quarter as it is. */
export function toward(g: GrowsDef, room: GrowRoom, id: string, seen = new Set<string>(), shut?: (court: string) => boolean): Step | null {
  const state = room.kinds.find((k) => k.id === id), kind = g.kinds.find((k) => k.id === id);
  if (!state || !kind || seen.has(id)) return null;
  seen.add(id);
  if (state.can) return { order: id };
  if (state.why === "locked") return { study: kind.unlock! };
  const through = (test: (k: GrowKind) => boolean): Step | null => {
    const steps = g.kinds.filter(test).map((k) => toward(g, room, k.id, seen, shut)).filter((x) => !!x);
    return steps.find((x) => "order" in x) ?? steps[0] ?? null;
  };
  if (state.why === "places") return through((k) => k.role === "court" && !shut?.(k.id)) ?? through((k) => k.role === "court");
  if (state.why === "asks") return through((k) => !!kind.asks?.includes(k.id));
  if (state.why === "branch_key") return through((k) => k.opens === "branch");
  return null;
}

/** The blocks that may fill the quarter: useful ones of the branches it has (of any, when it has none), never a new branch. */
export function plain(g: GrowsDef, room: GrowRoom): string[] {
  const taken = room.quarter?.branches?.taken ?? [];
  return room.next.filter((id) => {
    const k = g.kinds.find((x) => x.id === id)!;
    return !k.role && (!k.branch || !taken.length || taken.includes(k.branch));
  });
}

/** What the people of the quarter `p` lack, or its bonus, from the age these count. */
export function comfortUnit(s: GameState, rules: Rules, p: Placed, g: GrowsDef, room: GrowRoom): string | null {
  // one at a time: what is ordered is not yet counted in the lacks
  if (!comfortOf(s, rules) || !room.quarter || p.grow?.order) return null;
  const lacks = quarterLacks(s, rules, p), can = (test: (k: GrowKind) => boolean) => g.kinds.find((k) => test(k) && room.next.includes(k.id))?.id ?? null;
  // the trading post takes no place either, but it is not a bonus (mayor/lever/villages.ts orders it)
  const bonus = (k: GrowKind) => k.role === "bonus" && rules.builds.find((b) => b.id === k.gives?.work?.build)?.role !== "trade";
  const has = room.kinds.some((k) => k.count && bonus(g.kinds.find((x) => x.id === k.id)!));
  return (lacks.decor > 0 ? can((k) => k.role === "decor") : null)
    ?? (lacks.rest > 0 ? can((k) => k.role === "rest") : null)
    ?? (has ? null : can(bonus));
}

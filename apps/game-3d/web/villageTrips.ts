/**
 * Where the people and carts on the road of the neighbour villages are (engine: settlers.ts), from the game
 * time alone: settlers leave the camp and reach their village, and a cart brings the goods to the camp. Pure.
 */
import { homeOf } from "@iso-engine/game/fog.ts";
import { placeOf } from "@iso-engine/game/parts.ts";
import { giftSeconds, groupSize, villagePeople, villageRank } from "@iso-engine/game/settlers.ts";
import type { GameState, Point, Rules } from "@iso-engine/game/types.ts";

/** Seconds a group walks, seconds a cart takes, tiles of road that are drawn at each end. */
export const WALK_SECONDS = 40, CART_SECONDS = 30;
const ROAD = 24;

export interface OnRoad {
  kind: "walker" | "cart";
  x: number;
  y: number;
  /** Turn around the vertical axis: 0 walks toward +y. */
  turn: number;
}

/** `t` tiles from `from` toward `to`, `side` tiles beside the road. */
function along(from: Point, to: Point, t: number, side: number): { x: number; y: number; turn: number } {
  const d = Math.hypot(to.x - from.x, to.y - from.y) || 1, ux = (to.x - from.x) / d, uy = (to.y - from.y) / d;
  return { x: from.x + ux * t - uy * side, y: from.y + uy * t + ux * side, turn: Math.atan2(ux, uy) };
}

export function onRoad(s: GameState, rules: Rules): OnRoad[] {
  const out: OnRoad[] = [];
  if (s.planet) return out;
  const camp = homeOf(s);
  for (const def of rules.neighbours ?? []) {
    const state = s.neighbours?.[def.id];
    if (!state?.people) continue;
    const village = placeOf(s, rules, def);
    const road = Math.min(ROAD, Math.hypot(village.x - camp.x, village.y - camp.y));
    const since = state.sentAt === undefined ? Infinity : s.time - state.sentAt;
    if (since >= 0 && since < WALK_SECONDS) {
      const done = (since / WALK_SECONDS) * road;
      for (let i = 0; i < groupSize(rules); i++) {
        const t = done - i * 0.7;
        if (t < 0) continue;
        const side = (i % 2) - 0.5;
        // out of the camp, and at the same time into the village
        out.push({ kind: "walker", ...along(camp, village, t, side) });
        out.push({ kind: "walker", ...along(village, camp, road - t, -side) });
      }
      // their cart with the food leads them
      out.push({ kind: "cart", ...along(camp, village, done + 1.5, 0) });
    }
    const left = (state.gift ?? Infinity) - s.time;
    if (villageRank(villagePeople(s, def.id)) && left >= 0 && left < Math.min(CART_SECONDS, giftSeconds(rules))) {
      out.push({ kind: "cart", ...along(camp, village, (left / CART_SECONDS) * road + 2, 0), turn: along(village, camp, 0, 0).turn });
    }
  }
  return out;
}

/** The boat key: the player takes a boat and is put on the water, or lands on the nearest shore. */
import { SHORE_REACH } from "@iso-engine/game/water/sailing.ts";
import type { Point } from "@iso-engine/game/types.ts";
import type { GameSession } from "../../games/session.ts";
import type { GameScene } from "../world/scene.ts";

export function boardBoat(scene: GameScene, s: GameSession, tell: (text: string) => void): void {
  const { player, land } = scene;
  const refused = (type: "embark" | "land") => s.dispatch({ type }).some((e) => e.type === "refused");
  if (!s.state.sail?.aboard) {
    if (refused("embark")) return;
    // the boat first: without it the player, put on the water, would be sent ashore
    player.sail(s.state);
    const spot = nearest(player.pos, (x, y) => land.wetTile(x, y));
    if (spot) player.spawn(spot.x, spot.y);
    return;
  }
  const shore = nearest(player.pos, (x, y) => land.dryAt(x, y) === true);
  if (!shore) return tell("Approche-toi d'une rive pour débarquer.");
  if (refused("land")) return;
  player.ashore();
  player.spawn(shore.x, shore.y);
}

/** The nearest tile round `at` that fits, within reach of a step. */
function nearest(at: Point, fits: (x: number, y: number) => boolean): Point | null {
  const reach = SHORE_REACH + 1;
  let best: Point | null = null, bestD = Infinity;
  for (let x = Math.round(at.x) - reach; x <= Math.round(at.x) + reach; x++) {
    for (let y = Math.round(at.y) - reach; y <= Math.round(at.y) + reach; y++) {
      const d = Math.hypot(x - at.x, y - at.y);
      if (d <= reach && d < bestD && fits(x, y)) best = { x, y }, bestD = d;
    }
  }
  return best;
}

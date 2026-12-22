/**
 * The player's boat in 3D: the key that takes it or leaves it, the hook that keeps the player on the
 * water, and the boat drawn under him, turned the way it goes.
 */
import { craftOf, SHORE_REACH } from "@iso-engine/game/sailing.ts";
import type { Action, GameEvent, GameState } from "@iso-engine/game/types.ts";
import { Movers } from "@iso-game/3d/movers.ts";
import type { Scene3D } from "@iso-game/3d/scene.ts";

/** Height of the deck the player stands on, in tiles. */
const DECK: Record<string, number> = { radeau: 0.13, pirogue: 0.08, barque_peche: 0.18, voilier: 0.34 };
/** Where the player stands along the boat (behind the mast, forward is +). */
const STERN: Record<string, number> = { radeau: 0, pirogue: -0.15, barque_peche: -0.35, voilier: -0.95 };

export class Sailor {
  private movers: Movers;
  private last = { x: 0, z: 0 };
  private heading = { x: 1, z: 0 };

  constructor(private scene: Scene3D) {
    this.movers = new Movers(scene.realMaterial);
    this.movers.group.name = "player-boat";
  }

  /** The key: take a boat, or step ashore. */
  toggle(state: () => GameState, act: (a: Action) => GameEvent[], say: (text: string) => void): void {
    const player = this.scene.player;
    if (!state().sail?.aboard) {
      const events = act({ type: "embark" });
      if (events.some((e) => e.type === "refused")) return;
      // the hook first: without it the player, put on the water, would be sent ashore
      this.update(state());
      const spot = this.nearest((x, z) => this.scene.world.wetTile(x, z));
      if (spot) player.spawn(spot.x, spot.z);
      return;
    }
    const shore = this.nearest((x, z) => !!this.scene.world.groundAt(x, z)?.dry);
    if (!shore) return say("Approche-toi d'une rive pour débarquer.");
    if (act({ type: "land" }).some((e) => e.type === "refused")) return;
    player.boat = null;
    player.spawn(shore.x, shore.z);
  }

  /** The nearest tile round the player that fits, within reach of a step. */
  private nearest(fits: (x: number, z: number) => boolean): { x: number; z: number } | null {
    const { x, z } = this.scene.player.pos, reach = SHORE_REACH + 1;
    let best: { x: number; z: number; d: number } | null = null;
    for (let tx = Math.round(x) - reach; tx <= Math.round(x) + reach; tx++) {
      for (let tz = Math.round(z) - reach; tz <= Math.round(z) + reach; tz++) {
        const d = Math.hypot(tx - x, tz - z);
        if (d <= reach && (!best || d < best.d) && fits(tx, tz)) best = { x: tx, z: tz, d };
      }
    }
    return best;
  }

  /** Each frame: the player's hook and the boat under him, from the state (so a saved game loads aboard). */
  update(s: GameState | null): void {
    const player = this.scene.player, craft = craftOf(s?.sail?.aboard);
    const parent = player.group.parent;
    if (parent && this.movers.group.parent !== parent) parent.add(this.movers.group);
    if (!craft) {
      if (player.boat) player.boat = null, this.movers.set([]);
      return;
    }
    player.boat = { pace: craft.pace, deck: DECK[craft.id], wet: (x, z) => this.scene.world.wetTile(Math.round(x), Math.round(z)) };
    const { x, z } = player.pos, dx = x - this.last.x, dz = z - this.last.z, moved = Math.hypot(dx, dz), moving = moved > 0.002;
    this.last = { x, z };
    // turn at a natural speed; a jump (loading, boarding) is not a heading
    if (moving && moved < 1) {
      const k = 0.08, hx = this.heading.x * (1 - k) + (dx / moved) * k, hz = this.heading.z * (1 - k) + (dz / moved) * k, n = Math.hypot(hx, hz) || 1;
      this.heading = { x: hx / n, z: hz / n };
    }
    const y = this.scene.world.groundAt(x, z)?.y ?? player.pos.y, h = this.heading, back = STERN[craft.id];
    // the boat's middle ahead of the player, who stands aft
    const at = (d: number) => ({ x: x + h.x * (d - back), z: z + h.z * (d - back), y });
    this.movers.set([{ id: 0, look: craft.id, points: [at(-4), at(4)], t: 0.5, still: !moving }]);
  }
}

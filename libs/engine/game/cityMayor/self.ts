/**
 * The mayor's own body and hands, in the game of a player: where he stands, his bag, what he crafts, his last gesture.
 * What he does is done by the actions of the player (`who: "mayor"`), measured from him and paid from his bag.
 * Simulations have none: there his hands are the only ones.
 */
import { cancel, stepQueue } from "../state/craft.ts";
import type { Ctx } from "../ctx.ts";
import { count, emptyInventory, remove } from "../goods/inventory.ts";
import { toReserves } from "../goods/stock.ts";
import type { GameState, Inventory, Job, Point } from "../types.ts";
import type { MayorState } from "./types.ts";

export interface MayorSelf {
  at: Point;
  bag: Inventory;
  queue: Job[];
  /** The time of his last gesture on a plant (`GameState.lastGesture`). */
  gesture: number;
}

export const newSelf = (s: GameState, at: Point): MayorSelf => ({ at: { ...at }, bag: emptyInventory(s.inventory.size), queue: [], gesture: -1e9 });

/** His bag is never smaller than the player's: a research makes both larger. */
const bagOf = (me: MayorSelf, size: number): Inventory => me.bag.size >= size ? me.bag : { ...me.bag, size };

/** Does `work` with the mayor's body and bag in the place of the player's, which come back untouched after it. */
export function withSelf(c: Ctx, work: () => void): void {
  const { s } = c, me = s.mayor?.self;
  if (!me) return work();
  let { inventory } = s;
  const { player, queue, lastGesture } = s, { size } = inventory;
  s.player = me.at, s.inventory = bagOf(me, size), s.queue = me.queue, s.lastGesture = me.gesture;
  try {
    work();
  } finally {
    if (s.inventory.size > size) inventory = { ...inventory, size: s.inventory.size };
    if (s.mayor) s.mayor.self = { at: s.player ?? me.at, bag: s.inventory, queue: s.queue, gesture: s.lastGesture };
    s.player = player, s.inventory = inventory, s.queue = queue, s.lastGesture = lastGesture;
  }
}

/** The game as he plays it in his thread: his body and bag are the only ones. */
export function seenBy(s: GameState): GameState {
  const { self, ...mayor } = s.mayor!;
  if (!self) return s;
  return { ...s, player: self.at, inventory: bagOf(self, s.inventory.size), queue: self.queue, lastGesture: self.gesture, mayor };
}

/** What he crafts goes on; nothing of it is told to the player. */
export function stepSelf(c: Ctx, dt: number): void {
  if (!c.s.mayor?.self?.queue.length) return;
  const told = c.events.length;
  withSelf(c, () => stepQueue(c, dt));
  c.events.length = told;
}

/** He stops: his crafts are given back, and his bag goes to the reserves. What finds no room stays in his bag. */
export function putAway(c: Ctx, m: MayorState): void {
  if (!m.self) return;
  const told = c.events.length;
  withSelf(c, () => {
    const { s } = c;
    for (let i = s.queue.length - 1; i >= 0; i--) {
      try {
        cancel(c, i);
      } catch { /* no room: it stays in hand */ }
    }
    for (const id of new Set(s.inventory.slots.map((x) => x.id))) {
      const n = toReserves(c, id, count(s.inventory, id));
      if (n) s.inventory = remove(s.inventory, id, n)!;
    }
  });
  c.events.length = told;
}

/** Driving a train with the keys: V gets in beside it (and off), the walking keys drive, jump whistles. */
import type { Action, GameState, Point } from "@iso-engine/game/types.ts";
import { cab } from "../build/trainsWindow.ts";
import { sound } from "../sound.ts";

/** How close to the locomotive one gets in, in tiles. */
const REACH = 3;

export interface Cab {
  state: GameState;
  /** Trains and links are on (townTransport.ts): off, no one gets in a train. */
  on: boolean;
  act(a: Action): void;
  /** Where the locomotives are, as points of the ground. */
  heads: ReadonlyMap<number, Point>;
  player: { readonly pos: Point; spawn(x: number, y: number): void };
  say(text: string): void;
}

/** The boat's key: gets in or off a train. False when there is no train to deal with. */
export function boardTrain(c: Cab): boolean {
  if (!c.on) return false;
  const trains = c.state.rail?.trains ?? [];
  if (trains.some((t) => t.id === cab.driving)) {
    c.act({ type: "rail", op: "drive", id: cab.driving!, gas: null });
    cab.driving = null;
    c.player.spawn(c.player.pos.x + 1.5, c.player.pos.y + 1.5);
    return true;
  }
  const { x, y } = c.player.pos, far = (id: number) => Math.hypot((c.heads.get(id)?.x ?? 1e9) - x, (c.heads.get(id)?.y ?? 1e9) - y);
  const near = [...trains].sort((a, b) => far(a.id) - far(b.id))[0];
  if (!near || far(near.id) > REACH) return false;
  cab.driving = near.id;
  c.act({ type: "rail", op: "drive", id: near.id, gas: 0 });
  c.say("Tu conduis : avancer, reculer pour freiner, sauter pour siffler, V pour descendre.");
  return true;
}

/** While driving: forward, brake, whistle. True when the key was for the train. */
export function driveKey(action: string, c: Cab): boolean {
  if (cab.driving === null || !c.state.rail?.trains.some((t) => t.id === cab.driving)) return false;
  if (action === "sauter") sound.play("whistle");
  else if (action === "avancer" || action === "reculer") c.act({ type: "rail", op: "drive", id: cab.driving, gas: action === "avancer" ? 1 : 0 });
  else return false;
  return true;
}

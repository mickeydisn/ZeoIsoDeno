/** « La Fonderie », how the tracks of an arena stand: running, in trouble, to link. Pure. The lines of an order are in chain.ts. */
import { rated } from "./ride.ts";
import { isLoose, type Plant, type Track } from "./types.ts";

export type State = "ok" | "error" | "todo";
export function trackState(p: Plant, t: Track): State {
  if (!t.to || isLoose(t)) return "todo";
  // (a full shop or store only makes the source wait: all is well)
  return rated(p, t).stops || (t.stuck && !/plein/.test(t.stuck)) ? "error" : "ok";
}

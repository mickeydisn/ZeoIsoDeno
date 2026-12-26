/**
 * The shared context of the checks of a rules file (rules.ts), and the readers that several blocks use.
 */
import { SEAT_USES, type Seats, type SeatUse } from "../lifeTypes.ts";
import type { GrowWork } from "../growTypes.ts";
import { isObject } from "../../core/json.ts";
import { DWELLERS, type Dweller, type Rules } from "../types.ts";
import { Reader } from "../rulesReader.ts";

/** The state shared by the checks of one rules file: the reader, the file, the rules being built and the ids seen so far. */
export interface RulesCtx {
  r: Reader;
  src: Record<string, unknown>;
  rules: Rules;
  itemIds: Set<string>;
  buildIds: Set<string>;
  recipeIds: Set<string>;
  unlockIds: Set<string>;
}

/** Every code the game can show, so a file that forgets one is reported. */
export const REQUIRED_TEXTS: readonly string[] = [
  // refusals
  "far",
  "gesture_busy",
  "nothing_here",
  "already_cut",
  "bag_full",
  "not_enough",
  "unknown",
  "no_table",
  "far_table",
  "have_tool",
  "age_low",
  "ground_taken",
  "too_many",
  "few_trees",
  "already_built",
  "path_nothing",
  "depot_full",
  "depot_empty",
  "no_depot",
  "researching",
  "researched",
  "no_job",
  // why a citizen or a building does not work
  "no_citizen",
  "no_post",
  "post_taken",
  "no_path_home",
  "no_depot_built",
  "no_path_depot",
  "under_construction",
  "research_wait",
  "input_empty",
  "output_full",
  // why a workshop or a carrier does not work
  "no_relay",
  "no_porter",
  "no_path_reserve",
  "nothing_to_carry",
  "not_input",
  // paths on water, researches
  "need_bridge",
  "too_much_water",
  "needs_first",
  // a post with no plant left
  "plants_regrow",
  "plants_gone",
];

/** Who lives in the beds of a build or of a piece, and of what age (dwellers.ts). */
export function dwellerDef(r: Reader, e: Record<string, unknown>, w: string): { dweller?: Dweller; dwellerAge?: number } {
  const known = (DWELLERS as readonly unknown[]).includes(e.dweller);
  if (e.dweller !== undefined && !known) r.bad(`${w}.dweller`, `expected one of ${DWELLERS.join(", ")}`);
  return { ...(known ? { dweller: e.dweller as Dweller } : {}), ...(e.dwellerAge !== undefined ? { dwellerAge: Math.floor(r.num(e.dwellerAge, `${w}.dwellerAge`, 1, 1, 99)) } : {}) };
}

/** `seats` of a build or of a kind of growth: how many people at once, and what they do there. */
export function seatsDef(r: Reader, raw: unknown, where: string): Seats {
  const x = isObject(raw) ? raw : {};
  const does = r.list(x.does, `${where}.does`).filter((v): v is SeatUse => SEAT_USES.includes(v as SeatUse) || (r.bad(`${where}.does`, `one of ${SEAT_USES.join(", ")}`), false));
  return { n: Math.floor(r.num(x.n, `${where}.n`, 1, 1, 50)), does: does.length ? does : ["rest"] };
}

/** `gives.work` of a kind of growth: whose work it does, and what a further unit adds. */
export function workDef(r: Reader, raw: unknown, where: string): GrowWork {
  const w = isObject(raw) ? raw : {};
  return {
    build: r.str(w.build, `${where}.build`),
    ...(w.radius !== undefined ? { radius: r.num(w.radius, `${where}.radius`, 0, 0, 20) } : {}),
    ...(w.worked !== undefined ? { worked: r.num(w.worked, `${where}.worked`, 0.5, 0.05, 4) } : {}),
    ...(w.porters !== undefined ? { porters: Math.floor(r.num(w.porters, `${where}.porters`, 2, 1, 10)) } : {}),
  };
}

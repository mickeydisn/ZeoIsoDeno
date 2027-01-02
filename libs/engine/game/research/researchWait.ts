/**
 * Why the research running waits, or that it runs and for how long: the vials of each colour (used, in a school,
 * in the bag, in the reserves), who teaches, and whether the carriers can bring what is missing. Pure.
 */
import { carriers, isOff, keptOf } from "../conf.ts";
import { route } from "../roads/graph.ts";
import { count } from "../goods/inventory.ts";
import { lessonSeconds } from "./research.ts";
import { buildOf, nameOf, unlockOf, lessonColour } from "../rules/lookup.ts";
import { carriersReach } from "../goods/storeFlow.ts";
import type { GameState, Placed, Rules } from "../types.ts";
import { isWorking } from "../work/workshops.ts";

export type WaitCode =
  | "runs" // it goes on: the bag or a school has the colour
  | "coming" // carriers are on their way to a school with it
  | "none" // no vial of this colour anywhere
  | "no_school" // the vials lie in reserves or workshops: Ama teaches only from the bag
  | "nobody" // the schools have nobody at work
  | "off" // the schools are switched off
  | "no_carrier" // no relay has a carrier
  | "no_path_school" // no relay with carriers is linked to the school
  | "no_path_source" // nothing links the vials to the school
  | "to_come"; // the carriers can, they have not left yet

export interface VialColour {
  id: string;
  name: string;
  used: number;
  need: number;
  school: number;
  bag: number;
  depot: number;
}

export interface ResearchWait {
  unlock: string;
  name: string;
  code: WaitCode;
  /** The colour of the next lesson, and how many of it the research still takes. */
  item: string;
  n: number;
  colours: VialColour[];
  /** "runs": the time left. */
  seconds?: number;
  /** Who teaches: a school at work, a school with nobody, or none (the player, from the bag). */
  school: "work" | "empty" | "none";
}

const amount = (list: readonly { id: string; n: number }[], id: string) => list.find((x) => x.id === id)?.n ?? 0;

export function researchWait(s: GameState, rules: Rules): ResearchWait | null {
  const r = s.research, u = r && unlockOf(rules, r.unlock);
  const col = u && lessonColour(u, r);
  if (!r || !u || !col) return null;
  const schools = s.placed.filter((p) => p.built && buildOf(rules, p.build)?.school);
  const teaching = schools.filter((p) => isWorking(s, p));
  const depots = s.placed.filter((p) => p.built && buildOf(rules, p.build)?.role === "depot");
  const sum = (list: Placed[], id: string) => list.reduce((n, p) => n + amount(p.store, id), 0);
  const colours = u.cost.map((c): VialColour => ({
    id: c.id,
    name: nameOf(rules, c.id),
    used: Math.min(c.n, r.fed[c.id] ?? 0),
    need: c.n,
    school: schools.reduce((n, p) => n + amount(p.input, c.id), 0),
    bag: count(s.inventory, c.id),
    depot: sum(depots, c.id),
  }));
  const at = colours.find((c) => c.id === col.id)!;
  const out = (code: WaitCode, more: Partial<ResearchWait> = {}): ResearchWait => ({
    unlock: u.id, name: u.name, code, item: col.id, n: at.need - at.used, colours,
    school: teaching.length ? "work" : schools.length ? "empty" : "none", ...more,
  });

  if (at.bag >= 1 || teaching.some((p) => amount(p.input, col.id) >= 1)) {
    const left = u.cost.map((c) => ({ id: c.id, n: c.n - (r.fed[c.id] ?? 0) })).filter((c) => c.n > 0);
    return out("runs", { seconds: Math.ceil(lessonSeconds(s, rules, { ...u, cost: left })) });
  }
  const to = new Set(teaching.map((p) => p.id));
  const hands = carriers(s).filter((z) => z.carry?.id === col.id);
  if (carriers(s).some((z) => z.trip && to.has(z.trip.work) && (z.carry ? z.carry.id === col.id : z.trip.item === col.id))) return out("coming");
  // where the colour lies: the reserves (above what they keep), what a workshop or a table has made
  const sources = s.placed.filter((p) => p.built && (buildOf(rules, p.build)?.role === "depot" ? amount(p.store, col.id) > keptOf(p, col.id) : amount(p.store, col.id) > 0));
  if (!at.school && !at.depot && !sources.length && !hands.length) return out("none");
  if (!schools.length) return out("no_school");
  if (!teaching.length) return out(schools.every(isOff) ? "off" : "nobody");
  if (!sources.length) return out(hands.length ? "coming" : "none");
  const relays = new Set(carriers(s).flatMap((z) => z.job === null ? [] : [z.job]));
  const staffed = s.placed.filter((p) => relays.has(p.id) && !isOff(p) && (buildOf(rules, p.build)?.role === "relay" && !buildOf(rules, p.build)?.carry || !!buildOf(rules, p.build)?.robots));
  if (!staffed.length) return out("no_carrier");
  const reached = teaching.filter((p) => !isOff(p) && carriersReach(s, rules, p));
  if (!reached.length) return out("no_path_school");
  return out(reached.some((p) => sources.some((d) => route(s, d.id, p.id, rules))) ? "to_come" : "no_path_source");
}

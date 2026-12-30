/** All that the mayor wishes in one round. Of two wishes worth the same, the first of this list goes first. */
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import type { Needs } from "../lever/needs.ts";
import { bonuses, people, square, studies, trains, transport } from "./better.ts";
import { bridge, monuments, quests } from "./goals.ts";
import { city, orders } from "./city.ts";
import { carriers, larders, late, nurseries, power, room } from "./goods.ts";
import { beds, comfort, feast, fire, food, light } from "./life.ts";
import type { Round, Wish, Wisher } from "./wish.ts";

export const WISHERS: Wisher[] = [quests, bridge, monuments, beds, room, food, bonuses, late, people, carriers, larders, power, comfort, trains, transport, studies, feast, light, nurseries, square];

function roundOf(k: Knowledge, needs: Needs): Round {
  const { p } = k, people = k.people(), coming = p.s.families ?? 0, beds = k.beds() + p.quarters.coming((kind) => kind.gives?.beds ?? 0);
  // more people only while hands lack (no number is aimed at), and just in time: those who can arrive while a home is built
  const soon = k.free() < HABITS.lever.fewFree ? people + coming + Math.ceil(HABITS.wish.homeLead * 60 / p.rules.settings.arrivalEvery) : 0;
  const wanted = Math.max(1, people + coming, soon);
  return { k, needs, people, coming, beds, soon, x: { told: k.told(), beds: Math.max(0, wanted - beds) / wanted, aged: p.s.time - (p.s.ageAt?.[p.s.age] ?? 0), carriers: 0 } };
}

/** The wishes of the city planner: only for a config that names them. */
const PLANNED: Wisher[] = [orders, city];

/** `only`: the names of those of a config; absent: all the usual ones. */
export function* wishes(k: Knowledge, needs: Needs, only?: ReadonlySet<string>): Generator<Wish> {
  const round = roundOf(k, needs);
  if (!only || only.has("fire")) yield* fire(round);
  if (k.p.s.ended) return; // the rocket left: what is made now is for the hold (colony.ts)
  for (const wisher of only ? [...PLANNED, ...WISHERS].filter((w) => only.has(w.name)) : WISHERS) yield* wisher(round);
}

/** The stocks kept for one line of trains (track, stops, depot, train), asked before the train, kept from its age on and after each line. */
import { bill } from "../../mono/lay.ts";
import type { Stack } from "../../types.ts";
import type { Pay } from "../act/option.ts";
import { studyAge } from "../place/gates.ts";
import { HABITS } from "./habits.ts";
import type { Knowledge } from "./knowledge.ts";
import { makerOf } from "./plan.ts";

/** What the city cannot live without, what holds its reserves, and the way to the next age: they may take from it. */
const VITAL = new Set(["food", "beds", "fire", "carriers", "power", "room", "nursery", "quest", "monument"]);
/** Steps down the recipes of what is kept. */
const DEEP = 4;

/** Is the reserve kept from the orders? Before the age of the train it only fills from what they leave. */
export const held = (k: Knowledge): boolean => k.p.s.age >= HABITS.lever.trainFrom;

export function reserve(k: Knowledge): Stack[] {
  const { p } = k, set = p.rules.settings.mono, h = HABITS.lever, line = k.memory.line;
  const study = set && p.rules.unlocks.find((u) => u.id === set.needs);
  if (!h.trains || !set || !study || p.s.age < h.trainFrom - 1 || studyAge(p.rules, study) > p.s.age + 1) return [];
  if (!line && (p.s.mono?.lines.length ?? 0) >= h.trainLines + h.shuttles) return [];
  const train = bill([set.train, 1], [set.wagon, Math.min(h.wagons, set.maxWagons)]), up = Math.round(h.lineTiles * h.lineRaised);
  const cost = line ? bill(...line.prices.slice(line.done).map((c): [Stack[], number] => [c, 1]), [train, 1])
    : k.planned ?? bill([set.ground, h.lineTiles - up], [set.raised, up], [set.station, 1], [set.stop, 1], [set.depot, 1], [train, 1]);
  // before the age of the train only a part is asked of those who make it
  const part = held(k) ? 1 : h.lineEarly;
  return cost.map(({ id, n }) => ({ id, n: Math.ceil(n * (1 + h.lineMargin) * part) }));
}

/** The things of the reserve and all they are made of: what brings them may spend it. */
export function madeFor({ p }: Knowledge, kept: Stack[]): Set<string> {
  const out = new Set<string>(), go = (id: string, deep: number) => {
    if (out.has(id) || deep > DEEP) return;
    out.add(id);
    for (const c of makerOf(p, id)?.def.workshop?.in ?? p.recipe(id)?.in ?? []) go(c.id, deep + 1);
  };
  for (const c of kept) go(c.id, 0);
  return out;
}

/** May this wish take from the reserve? The line itself, what is vital, and what makes its goods. */
export function mayTake(k: Knowledge, w: { topic: string; item?: string }, act: Pay, goods: ReadonlySet<string>): boolean {
  if (act.sort === "street" && (act.line === "train" || !!k.memory.line)) return true;
  // (the quests to come lead to the train as long as it is not learnt)
  if (w.topic === "next" && !k.p.s.unlocks.includes(k.p.rules.settings.mono?.needs ?? "")) return true;
  return VITAL.has(w.topic) || (!!w.item && goods.has(w.item));
}

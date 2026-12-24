/** The rates per minute said in the tooltips. Pure. */
import { flows } from "@iso-engine/game/flows.ts";
import { wordOf } from "@iso-engine/game/rules.ts";
import type { BuildDef, GameState, Rules } from "@iso-engine/game/types.ts";
import { promised } from "../machine.ts";

const one = (n: number) => String(Math.round(n * 10) / 10);

/** What a building makes and takes per minute when nothing stops it. */
export function buildRates(s: GameState, rules: Rules, def: BuildDef): string[] {
  const made = promised(s, rules, def).map((x) => `${one(x.n)} ${wordOf(rules, x.id)}`);
  const w = def.workshop;
  const taken = (w?.in ?? []).map((x) => `${one((x.n * 60) / w!.seconds)} ${wordOf(rules, x.id)}`);
  return [...(made.length ? [`${def.extractor ? "Avec tes bonus, par minute" : "Fait par minute"} : ${made.join(", ")}`] : []), ...(taken.length ? [`Prend par minute : ${taken.join(", ")}`] : [])];
}

export function itemRates(s: GameState, rules: Rules, id: string): string[] {
  const f = flows(s, rules).items.find((i) => i.item === id);
  return f && (f.producedPerMin || f.consumedPerMin) ? [`Par minute : ${one(f.producedPerMin)} fait, ${one(f.consumedPerMin)} pris`] : [];
}

/** The current as the mayor counts it (current/CURRENT.md): what his generators are rated to give, what his quarters ask for. */
import { currentFactor, currentNets, gensOf, needOf } from "../../current/current.ts";
import { chosen } from "../../goals/choices.ts";
import { kindOf } from "../../growing/lookup.ts";
import type { BuildDef, Placed } from "../../types.ts";
import type { Hands } from "../act/hands.ts";

/** What a generator counts for: nothing for another build, half for the sun (dark at night). */
export const rated = (def: BuildDef): number => (def.power?.gives ?? 0) * (def.power?.sun ? 0.5 : 1);

/** What all his generators give, those on order included. */
export function given(p: Hands): number {
  let sum = 0;
  for (const q of p.s.placed) {
    sum += rated(p.def(q.build));
    for (const u of q.grow?.order?.units ?? []) {
      const work = kindOf(p.def(q.build).grows!, u.kind)?.gives?.work?.build;
      if (work) sum += u.n * rated(p.def(work));
    }
  }
  return sum * (1 + chosen(p.s, p.rules, "power"));
}

/** What his quarters ask for, those being built included. */
export const asked = (p: Hands): number => p.s.placed.reduce((n, q) => n + (q.grow && !q.part ? needOf(p.rules, q) : 0), 0);

/** The same, and the next one he may found. */
export function needed(p: Hands): number {
  const set = p.rules.settings.current;
  if (!set || p.s.age < set.from) return 0;
  return asked(p) + (set.need[Math.min(p.s.age, Math.max(...Object.keys(set.need).map(Number)))] ?? 0);
}

/** Does a quarter of this build hold generators? */
const holdsGens = (p: Hands, def: BuildDef): boolean => !!def.grows?.kinds.some((k) => k.gives?.work && rated(p.def(k.gives.work.build)) > 0);

/**
 * Would a new quarter of this build stand in the dark? Not the first of its sort (its trades and researches are on the
 * way to more current), nor a workshop quarter, which takes the generator.
 */
export function unfeedable(p: Hands, def: BuildDef): boolean {
  const need = p.rules.settings.current ? needOf(p.rules, { build: def.id }) : 0;
  return need > 0 && !holdsGens(p, def) && p.s.placed.some((q) => q.build === def.id && !q.part) && given(p) < asked(p) + need;
}

/** The quarters that stand and are short of current. */
export const unfed = (p: Hands): Placed[] => p.s.placed.filter((q) => q.built && !q.part && needOf(p.rules, q) > 0 && currentFactor(p.s, p.rules, q) < 1);

/** The network he keeps as the one of the city: the one with the most generators; none when nothing gives. */
export function mainNet(p: Hands) {
  const weight = (ids: number[]) => ids.reduce((n, id) => n + rated(p.def(p.at(id)!.build)), 0);
  return currentNets(p.s, p.rules).map((net) => ({ net, w: weight(gensOf(p.s, p.rules, net)) })).filter((x) => x.w > 0).sort((a, b) => b.w - a.w)[0]?.net;
}

/** What the generators of the network of this machine have run out of, all of them: undefined when one still gives, or there is none. */
export function cold(p: Hands, machine: Placed): string | undefined {
  const home = machine.part?.of;
  if (home === undefined) return;
  const net = currentNets(p.s, p.rules).find((n) => n.quarters.includes(home));
  const engines = net ? gensOf(p.s, p.rules, net).map((id) => p.at(id)!) : [];
  const out = engines.map((q) => p.def(q.build).power!.fuel?.item).filter((item, i) => item && !engines[i].input.some((x) => x.id === item && x.n > 0));
  return out.length && out.length === engines.length ? out[0] : undefined;
}

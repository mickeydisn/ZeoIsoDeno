/** Which quarter grows a piece, and the researches that open it. */

import type { GrowKind } from "../../growing/types.ts";
import { ageOf } from "../../research/research.ts";
import { kindAllowed } from "../../rules/ageBands.ts";
import type { BuildDef, Rules, UnlockDef } from "../../types.ts";
import type { Hands } from "../act/hands.ts";

/** A piece of a quarter: the quarter that may grow it, and its kind. */
export interface Way {
  grow: BuildDef;
  kind: GrowKind;
}

/** "grow_craft1.slab" for the workshops of a table that workers run, else the build itself. */
export const tradeOf = (def: BuildDef): string => def.tableOf ? def.id.slice(0, def.id.indexOf("~")) : def.id;

const waysKept = new WeakMap<Rules, Way[]>();

/** Every piece of every quarter that can be placed, of an age the quarter takes. */
export function allWays(rules: Rules): Way[] {
  let list = waysKept.get(rules);
  if (!list) waysKept.set(rules, list = rules.builds.filter((b) => b.grows && !b.hidden).flatMap((grow) => grow.grows!.kinds.filter((kind) => kindAllowed(rules, grow, kind)).map((kind) => ({ grow, kind }))));
  return list;
}

/** The pieces that work as this build (a table run by workers: only its own quarter and kind). */
export const waysTo = (rules: Rules, def: BuildDef): Way[] =>
  allWays(rules).filter(({ grow, kind }) => def.tableOf ? tradeOf(def) === `${grow.id}.${kind.id}` : kind.gives?.work?.build === def.id && !kind.gives.work.worked);

const agesKept = new WeakMap<Rules, Map<string, number>>();

/** The age of a research, as the engine reads it. */
export function studyAge(rules: Rules, u: UnlockDef): number {
  let ages = agesKept.get(rules);
  if (!ages) agesKept.set(rules, ages = new Map(rules.unlocks.map((x) => [x.id, ageOf(rules, x)])));
  return ages.get(u.id) ?? 1;
}

/** The researches still to do before this one, in order, itself included; null when one is of a later age. */
export function chain(p: Hands, id: string, out: UnlockDef[] = []): UnlockDef[] | null {
  const u = p.rules.unlocks.find((x) => x.id === id);
  if (!u || p.s.unlocks.includes(id) || u.auto || out.includes(u)) return out;
  if (studyAge(p.rules, u) > p.s.age) return null;
  for (const n of u.needs ?? []) if (!chain(p, n, out)) return null;
  out.push(u);
  return out;
}

/** The researches that open a build that is placed. */
export function gatesOfBuild(p: Hands, def: BuildDef, out: UnlockDef[] = []): UnlockDef[] | null {
  if (def.age > p.s.age) return null;
  for (const u of p.rules.unlocks) {
    if ((u.effects.builds?.includes(def.id) || (def.extractor && u.effects.ores?.includes(def.extractor.item))) && !chain(p, u.id, out)) return null;
  }
  return out;
}

/**
 * Can this block ever stand? Not when its quarter always begins with a block of another branch and has room for one
 * branch only, whatever its level: founding one more of them brings it no nearer.
 */
export function never(grow: BuildDef, kind?: GrowKind): boolean {
  const g = grow.grows, first = g?.kinds.find((k) => k.id === g.first)?.branch;
  return !!first && !!kind?.branch && kind.branch !== first && !!g!.levels?.length && g!.levels.every((l) => l.branches !== undefined && l.branches < 2);
}

export function gatesOf(p: Hands, w: Way): UnlockDef[] | null {
  // (a block its quarter does not take is no way, whoever made the list)
  if (never(w.grow, w.kind) || !kindAllowed(p.rules, w.grow, w.kind)) return null;
  const out = gatesOfBuild(p, w.grow);
  return out && (w.kind.unlock ? chain(p, w.kind.unlock, out) : out);
}

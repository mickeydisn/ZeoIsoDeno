/** The crystal lamps of a quarter: which block they are, and when the quarter asks for one. Pure. */
import { isFree } from "../growing/free.ts";
import type { GrowKind, GrowsDef } from "../growing/types.ts";
import { buildOf } from "../rules/lookup.ts";
import type { Placed, Rules } from "../types.ts";

/** Places taken from which a quarter must have lamps. */
export const LAMP_FROM = 3;

/** The block of lamps a quarter offers. */
export const lampKind = (rules: Rules, g: GrowsDef | undefined): GrowKind | undefined =>
  g?.kinds.find((k) => k.free && !!k.gives?.work && !!buildOf(rules, k.gives.work.build)?.light);

/** Must this quarter order lamps? Three places are taken, what is ordered included, and no lamp stands nor is ordered. */
export function wantsLamp(rules: Rules, quarter: Pick<Placed, "build" | "grow">): boolean {
  const g = buildOf(rules, quarter.build)?.grows, lamp = lampKind(rules, g);
  if (!lamp || !quarter.grow) return false;
  const units = [...quarter.grow.done, ...quarter.grow.order?.units ?? []];
  if (units.some((u) => u.kind === lamp.id && u.n > 0)) return false;
  const taken = units.reduce((n, u) => { const k = g!.kinds.find((x) => x.id === u.kind); return n + (k && !k.role && !isFree(k) ? u.n : 0); }, 0);
  return taken >= LAMP_FROM;
}

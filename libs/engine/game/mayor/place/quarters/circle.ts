/** A price that can never be gathered: what makes it asks, down the chain, for the very thing that is wanted. */
import type { BuildDef, Stack } from "../../../types.ts";
import type { Hands } from "../../act/hands.ts";
import { gatesOf, waysTo } from "../gates.ts";
import { wayTo } from "../../know/plan.ts";

const stood = (p: Hands) => (id: string): boolean => p.s.placed.some((q) => q.build === id || p.parts(q.id).some((x) => x.build === id));

export const circular = (p: Hands, cost: Stack[], build: string): boolean =>
  !stood(p)(build) && waitsFor(p, cost, new Set(p.def(build).workshop?.out.map((c) => c.id)));

/** Does what lacks of this price ask, down the chain, for one of these goods? */
export function waitsFor(p: Hands, cost: Stack[], goods: ReadonlySet<string>): boolean {
  const stands = stood(p), made = (d: BuildDef, id: string) => d.extractor?.item === id || !!d.workshop?.out.some((c) => c.id === id);
  const needs = (list: Stack[], seen: Set<string>): boolean =>
    list.some((c) => {
      if (p.have(c.id) >= c.n || seen.has(c.id)) return false;
      if (goods.has(c.id)) return true;
      const makers = p.rules.builds.filter((d) => made(d, c.id));
      if (!makers.length || makers.some((d) => stands(d.id))) return false;
      const deeper = new Set([...seen, c.id]);
      return makers.every((d) => {
        // (a way whose researches cannot be had now is no way out)
        const ways = waysTo(p.rules, d).flatMap((w) => {
          const gates = gatesOf(p, w);
          return gates ? [{ w, gates }] : [];
        });
        if (!ways.length) return !wayTo(p, d);
        return ways.every(({ w, gates }) => needs([...gates.flatMap((u) => u.cost), ...w.kind.cost, ...d.workshop?.in ?? []], deeper));
      });
    });
  return needs(cost, new Set());
}

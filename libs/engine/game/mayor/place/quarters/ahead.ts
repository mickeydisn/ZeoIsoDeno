/** Before a workshop: the one, wanted and made nowhere yet, that it waits for. */
import { Next } from "./next.ts";
import type { BuildDef, Placed, Point } from "../../../types.ts";
import type { Act } from "../../act/option.ts";
import { kindOf } from "../../../growing/lookup.ts";
import { type Way, waysTo } from "../gates.ts";

export abstract class Ahead extends Next {
  abstract more(ways: Way[], most?: number, near?: Point): Act | null;

  /** Workshops looked at before the one asked for, in this search (no circle). */
  private readonly sought = new Set<string>();

  /**
   * Of the workshops wanted and made nowhere yet, the one this one waits for first: what it makes is in its price or
   * in what it eats, directly or not, and its own price can be had now.
   */
  protected ahead(ways: Way[], near?: Point): Act | null {
    const { p } = this, build = ways[0]?.kind.gives?.work?.build;
    if (!build || !this.wanted.has(build)) return null;
    const seen = new Set<string>(), made = (def: BuildDef, id: string) => def.extractor?.item === id || !!def.workshop?.out.some((c) => c.id === id);
    const grows = (q: Placed, id: string) => !!q.grow && [...q.grow.done, ...q.grow.order?.units ?? []].some((u) => kindOf(p.def(q.build).grows!, u.kind)?.gives?.work?.build === id);
    const stands = (id: string) => p.s.placed.some((q) => q.build === id || grows(q, id));
    const look = (items: string[]): Act | null => {
      for (const id of items) {
        if (seen.has(id)) continue;
        seen.add(id);
        const makers = p.rules.builds.filter((d) => made(d, id)), there = makers.filter((d) => stands(d.id));
        for (const d of there.length ? [] : makers.filter((d) => this.wanted.has(d.id) && !this.sought.has(d.id))) {
          this.sought.add(build);
          const act = this.more(waysTo(p.rules, d), 1, near);
          this.sought.delete(build);
          // (a new quarter that found no place lately holds nobody back: the one asked for is ordered meanwhile)
          if (act?.do === "pay" && !p.lacks(act.cost) && !(act.sort === "quarter" && this.missed?.(act))) return act;
        }
        const deeper = look(there.flatMap((d) => d.workshop?.in.map((c) => c.id) ?? []));
        if (deeper) return deeper;
      }
      return null;
    };
    return look([...ways[0].kind.cost, ...p.def(build).workshop?.in ?? []].map((c) => c.id));
  }
}

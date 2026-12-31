/**
 * The outposts in use, kept as the plan of the goals wants them: the only writer of their limits and their merchants.
 * Which exchange is opened is decided elsewhere (lever/villages.ts). What the player set by hand is never touched.
 */
import { asked, tradePosts } from "../../trade/routes.ts";
import { dealsOf } from "../../trade/deals.ts";
import { canOpen } from "../../trade/outposts.ts";
import type { NeighbourDef } from "../../types/world.ts";
import { HABITS } from "../know/habits.ts";
import { capOf } from "../know/keep.ts";
import type { Knowledge } from "../know/knowledge.ts";

export class Villages {
  /** The review the figures were last lowered at: between two reviews they only rise. */
  private turn = -1;

  constructor(private k: Knowledge) {}

  tend(): void {
    const { k } = this, { memory, trades, daily } = k;
    if (!k.bill || memory.rests("trade", HABITS.every.trade)) return;
    memory.mark("trade");
    const review = daily.note.turn !== this.turn;
    this.turn = daily.note.turn;
    for (const v of trades.open()) {
      this.mend(v);
      this.limits(v, review);
      this.crew(v, review);
    }
  }

  /** A road that was cut is laid again, free; where no way was found, only once the ground has changed. */
  private mend({ id }: NeighbourDef): void {
    const { p, memory, trades } = this.k, key = `road ${id}`, ground = memory.ground();
    if (trades.linked(id) || memory.failed.holds(key, ground) || canOpen(p.s, p.rules, id, p.world.view)) return;
    if (p.send({ type: "openRoute", id }).some((e) => e.type === "refused")) memory.failed.put(key, ground);
    else memory.failed.drop(key);
  }

  /** What stays at home of the thing given, and how much of the other may come: the figures of the plan (know/keep.ts). */
  private limits(v: NeighbourDef, review: boolean): void {
    const { k } = this, { p, trades } = k;
    for (const d of dealsOf(p.s, p.rules, v.id)) {
      if (!d.on || trades.hand(v.id, d.key)) continue;
      const set = { type: "setDeal" as const, village: v.id, deal: d.key, mayor: true as const };
      // nothing asks for it any more, in the age and in the reserves
      if (review && !trades.lack(d.give.id) && !k.keep(d.give.id)) {
        p.send({ ...set, on: false });
        continue;
      }
      const keep = k.keep(d.want.id), limit = capOf(k, d.give.id);
      const next = { keep: review || d.auto ? keep : Math.max(d.keep, keep), limit: review || d.auto ? limit : Math.max(d.limit, limit) };
      if (d.auto || next.keep !== d.keep || next.limit !== d.limit) p.send({ ...set, ...next });
    }
  }

  /** As many merchants as what lacks asks for; none only when the reserves hold all they may of what they bring. */
  private crew(v: NeighbourDef, review: boolean): void {
    const { k } = this, { p, trades } = k, { most, postMost } = p.rules.settings.trade!;
    if (trades.rail(v.id) || !trades.linked(v.id)) return;
    const routeOf = (q: { trade?: { village: string; workers: number; hand?: true }[] }) => q.trade?.find((r) => r.village === v.id);
    const posts = tradePosts(p.s, p.rules).filter((q) => !q.conf?.off), open = trades.running(v);
    if (posts.some((q) => routeOf(q)?.hand)) return;
    const has = posts.reduce((n, q) => n + (routeOf(q)?.workers ?? 0), 0), idle = open.every((o) => k.full(o.give));
    const wanted = idle ? 0 : Math.max(1, Math.ceil(trades.merchants(v)));
    // no more than there are people free, one at least; fewer only at a review
    let more = wanted > has ? Math.min(wanted, Math.max(1, has + k.free())) - has : review || !open.length ? wanted - has : 0;
    for (const q of posts) {
      const now = routeOf(q)?.workers ?? 0, to = Math.max(0, Math.min(now + more, most, postMost - asked(q) + now));
      if (to === now || p.send({ type: "tradeRoute", id: q.id, village: v.id, workers: to, mayor: true }).some((e) => e.type === "refused")) continue;
      more -= to - now;
      if (!more) return;
    }
  }
}

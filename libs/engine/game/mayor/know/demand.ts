/**
 * Who has work to do, as the plan of the posts says it (posts.ts): the people wanted are all its useful posts filled,
 * and a margin; the carriers are those its posts ask for.
 */
import { placesOf } from "../../conf.ts";
import { extractorOf } from "../../sites/levels.ts";
import { tableBuilds } from "../../work/tableWork.ts";
import { peopleShort } from "../../sites/building.ts";
import type { BuildDef, Placed } from "../../types.ts";
import { Hands } from "../act/hands.ts";
import { gone, spent } from "./chain.ts";
import { HABITS } from "./habits.ts";
import type { Knowledge } from "./knowledge.ts";
import { tradeOf } from "../place/gates.ts";

export class Demand {
  constructor(private k: Knowledge) {}

  /** What a post makes, each thing with the build that says how (a table: one for each recipe). */
  makes(q: Placed): { item: string; def: BuildDef }[] {
    const { p } = this.k, def = p.def(q.build);
    return (def.tableOf ? tableBuilds(p.rules, q) : [def]).flatMap((b) => {
      const item = b.extractor?.item ?? b.workshop?.out[0].id;
      return item ? [{ item, def: b }] : [];
    });
  }

  /** Does the city keep all it may of what this post makes? */
  full(q: Placed): boolean {
    const list = this.makes(q);
    return list.length > 0 && list.every((x) => this.k.full(x.item)) && !this.leaves(q);
  }

  /** The by-products it leaves that the age still asks for and the city holds less of than it keeps. */
  left(q: Placed): string[] {
    const { p, bill } = this.k;
    return (p.def(q.build).workshop?.out.slice(1) ?? []).flatMap(({ id }) => (bill.need.get(id) ?? 0) > 0 && p.have(id) + p.heaped(id) < this.k.keep(id) ? [id] : []);
  }

  /** Then it goes on, whatever its main piece. */
  leaves(q: Placed): boolean {
    return this.left(q).length > 0;
  }

  /** Can it work now? */
  workable(q: Placed): boolean {
    const { p } = this.k, depots = p.land.isOutpost(q) ? p.depots(q, 20) : p.depots();
    return q.built && this.makes(q).some(({ item, def }) => {
      if ((this.k.full(item) && !this.leaves(q)) || (depots.length > 0 && p.roomOf(item, depots) < 1)) return false;
      const ex = def.extractor && extractorOf(def, q);
      if (ex) return !spent(p, q) && !gone(p, q) && !(q.supply !== null && q.supply < ex.need);
      return def.workshop!.in.every((c) => p.have(c.id) + p.heaped(c.id) + Hands.in(q.input, c.id) >= c.n);
    });
  }

  /** People the plan wants at the trades of these posts. */
  hands(posts: Placed[]): number {
    this.k.posts.look();
    return [...new Set(posts.map((q) => tradeOf(this.k.p.def(q.build))))].reduce((n, t) => n + this.k.posts.hands(t), 0);
  }

  /** The relays of the city where carriers take their places. */
  relays(): Placed[] {
    const { p } = this.k;
    return p.role("relay").filter((q) => q.built && !q.conf?.off && !p.def(q.build).carry && !p.land.isOutpost(q));
  }

  /** Carriers the plan asks for. */
  carriers(): number {
    this.k.posts.look();
    return this.k.posts.carriers;
  }

  /** The people the city wants: its posts and a margin, never fewer than a quest or the next stage of a great work asks. */
  wanted(): number {
    const { k } = this, { p } = k;
    k.posts.look();
    let posts = k.posts.people + p.s.citizens.filter((z) => z.job === null && z.at !== undefined).length, asked = 0;
    for (const q of p.s.placed) {
      const def = p.def(q.build);
      // the porters are the plan's (posts.ts); whoever else holds a post is wanted, the carters too
      if (q.built && placesOf(def, q) && !(def.workshop || def.extractor || def.planter || (def.role === "relay" && !def.carry))) posts += k.crew(q);
      if (def.stages && !q.built) asked = Math.max(asked, peopleShort(p.s, def, q)?.need ?? 0);
    }
    for (const { when: w } of k.goals) if (w.type === "population") asked = Math.max(asked, w.n);
    let n = posts + Math.ceil(Math.max(HABITS.demand.spare, HABITS.demand.share * posts));
    // no more mouths while the food would not last
    if (k.daily.larder().share > HABITS.know.unfedMost) n = Math.min(n, k.people());
    return Math.max(asked, n);
  }
}

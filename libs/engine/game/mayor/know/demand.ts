/**
 * Who has work to do. A post counts only if it can work now: matter there, something to pick, a place for what it makes,
 * less of it than the city keeps (keep.ts). The people wanted are these posts, each trade sized so that what is lacking
 * comes in a fixed time, whatever the number of people there are. The carriers are those the flow asks for, not the places.
 */
import { placesOf, wantedOf } from "../../conf.ts";
import { extractorOf } from "../../sites/levels.ts";
import { outs } from "../../rules/lookup.ts";
import { tableBuilds } from "../../work/tableWork.ts";
import { peopleShort } from "../../sites/building.ts";
import type { BuildDef, Placed } from "../../types.ts";
import { Hands } from "../act/hands.ts";
import { gone, pace, spent } from "./chain.ts";
import { HABITS } from "./habits.ts";
import type { Knowledge } from "./knowledge.ts";

export class Demand {
  /** The most its posts asked, minute by minute: work that stops a moment sends nobody away to be called back. */
  private lately: { at: number; n: number }[] = [];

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

  /** Does it leave a by-product the age still asks for and no heap holds? Then it goes on, whatever its main piece. */
  leaves(q: Placed): boolean {
    const { p, bill } = this.k;
    return !!p.def(q.build).workshop?.out.slice(1).some((o) => (bill.need.get(o.id) ?? 0) > 0 && p.have(o.id) + p.heaped(o.id) < o.n);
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

  /** People the trade of these posts needs: what lacks of each thing, in the fixed time, and what is used meanwhile. */
  hands(posts: Placed[]): number {
    const { k } = this, made = new Map(posts.flatMap((q) => this.makes(q)).map((x) => [x.item, x.def]));
    let n = 0;
    for (const [item, def] of made) {
      if (k.full(item)) continue;
      const lack = Math.max(0, k.bill.need.get(item) ?? 0, k.keep(item) - k.p.have(item));
      const flow = lack / HABITS.demand.minutes + (k.gauge.rate(item, "used") ?? 0);
      if (flow) n += flow / Math.max(pace(k, def, item), outs(def, item) * HABITS.know.realPace);
    }
    return n;
  }

  /** The places of all that stands in the city, shut for now or not: nobody is sent away while they could be filled. */
  seats(): number {
    const { p } = this.k;
    return p.s.placed.reduce((n, q) => n + (q.built && !p.land.isOutpost(q) ? placesOf(p.def(q.build), q) : 0), 0);
  }

  /** The relays of the city where carriers take their places. */
  relays(): Placed[] {
    const { p } = this.k;
    return p.role("relay").filter((q) => q.built && !q.conf?.off && !p.def(q.build).carry && !p.land.isOutpost(q));
  }

  /** What the last review said: workshops that wait for what the reserves hold, and carriers that wait for a load. */
  waiting(): { unserved: number; idle: number } {
    const { p, daily } = this.k, needs = daily.note.needs;
    const unserved = needs.reduce((n, x) => n + (x.kind === "full" || (x.kind === "input" && p.stored(x.item!) > 20) ? x.share : 0), 0);
    return { unserved, idle: needs.find((x) => x.kind === "carriers")?.share ?? 0 };
  }

  /** Carriers wanted: what the flow and the distances ask for (hauls.ts) and a margin; all the places until it was watched. */
  carriers(): number {
    const { k } = this, { p } = k, relays = this.relays(), places = relays.reduce((n, q) => n + placesOf(p.def(q.build), q), 0);
    const flow = k.hauls.needed();
    if (flow === undefined) return places;
    let n = Math.max(2, flow * HABITS.act.porterRoom);
    // all of them have a load and workshops still wait: the flow measured is what they could do, not what is asked
    const crew = relays.flatMap((q) => p.crew(q.id)), free = crew.filter((z) => z.why?.code === "nothing_to_carry").length, { unserved, idle } = this.waiting();
    if (unserved > idle && free <= HABITS.act.slack * crew.length) n = Math.max(n, crew.length * HABITS.act.porterRoom);
    return Math.min(places, Math.ceil(n));
  }

  private held(n: number): number {
    const at = Math.floor(this.k.p.s.time / 60), last = this.lately.at(-1);
    if (last?.at === at) last.n = Math.max(last.n, n);
    else this.lately.push({ at, n });
    while (this.lately[0].at < at - HABITS.know.leaveAfter / 60) this.lately.shift();
    return Math.max(...this.lately.map((x) => x.n));
  }

  /** The people the city wants: its posts and a margin, never fewer than a quest or the next stage of a great work asks. */
  wanted(): number {
    const { k } = this, { p } = k;
    let posts = p.s.citizens.filter((z) => z.job === null && z.at !== undefined).length, asked = 0;
    const relays = new Set(this.relays());
    posts += this.carriers();
    for (const q of p.s.placed) {
      if (relays.has(q)) continue;
      const def = p.def(q.build), places = q.built ? placesOf(def, q) : 0;
      if (places) posts += def.workshop || def.extractor || def.planter || def.role === "relay" ? (q.conf?.off ? 0 : wantedOf(def, q)) : k.crew(q);
      if (def.stages && !q.built) asked = Math.max(asked, peopleShort(p.s, def, q)?.need ?? 0);
    }
    for (const { when: w } of k.goals) if (w.type === "population") asked = Math.max(asked, w.n);
    let n = this.held(posts + Math.ceil(Math.max(HABITS.demand.spare, HABITS.demand.share * posts)));
    // no more mouths while the food would not last
    if (k.daily.larder().share > HABITS.know.unfedMost) n = Math.min(n, k.people());
    return Math.max(asked, n);
  }
}

/** The city kept in order: beds closed while food is short, the villages, the roads bettered, what stands apart joined. */
import { busiestUpgrade, KEEP, spareOf } from "../../streets/busiest.ts";
import { roadKinds } from "../../streets/stretch.ts";
import { tradeMove } from "../../trade/advice.ts";
import type { Stack } from "../../types.ts";
import { bedsOf } from "../../research/effects.ts";
import { joinQuarter } from "./crossing.ts";
import type { Steps } from "./steps.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { HABITS } from "../know/habits.ts";

/** Ways far round looked at in one decision: the others come with the next ones. */
const ROUNDS = 8;

export class Upkeep {
  constructor(private b: Knowledge) {}

  /** A quarter of mines with nothing in it nor on order gets its mine, or goes; an empty one with no room for what is awaited goes. */
  *shells(): Steps {
    const { p } = this.b;
    for (const q of p.s.placed.filter((x) => x.built && x.grow && !x.part)) {
      if (p.quarters.mine(p.def(q.build))) yield* p.quarters.commission(q.id);
      else if (!p.land.isOutpost(q) && p.quarters.cramped(q)) yield* p.quarters.scrap(q, "no room for what is awaited");
    }
  }

  /** A quarter whose first block finds no room, its neighbours having grown about it: taken down, it is founded elsewhere. */
  *restart(): Steps<boolean> {
    const { p, memory } = this.b;
    for (const q of p.s.placed) {
      if (!q.built || !q.grow || q.grow.grown.length || !q.grow.order?.asked) continue;
      const key = `closed in ${q.id}`;
      if (memory.at(key) < 0) memory.mark(key);
      if (memory.rests(key, HABITS.every.closedIn)) continue;
      yield* p.empty([]);
      yield* p.walkTo(q, 2);
      p.land.bad.add(`${q.build} ${q.x},${q.y}`);
      memory.mark(key);
      if (p.send({ type: "dismantle", id: q.id }).some((e) => e.type === "refused")) continue;
      this.b.stale();
      return true;
    }
    return false;
  }

  /** Beds are open for the people the city wants (know/demand.ts), the others are closed: nobody is put out. */
  welcome(): void {
    const { p } = this.b, note = this.b.daily.note;
    let wanted = Math.max(0, this.b.demand.wanted() - this.b.people());
    for (const q of p.s.placed) {
      const all = bedsOf(p.s, p.rules, q, true), shut = note.shut[q.id];
      // (beds somebody else closed stay as they are)
      if (!all || p.land.isOutpost(q) || (q.conf?.beds !== undefined && q.conf.beds !== shut)) continue;
      const living = p.s.citizens.reduce((n, z) => n + (z.home === q.id && z.homeless === undefined ? 1 : 0), 0);
      const free = Math.min(Math.max(0, all - living), wanted), beds = Math.min(all, living + free);
      wanted -= free;
      if (beds === all) {
        if (shut !== undefined && q.conf?.beds !== undefined) p.send({ type: "configure", id: q.id, set: { beds: null } });
        delete note.shut[q.id];
      } else if (q.conf?.beds !== beds) {
        p.send({ type: "configure", id: q.id, set: { beds } });
        note.shut[q.id] = beds;
      }
    }
  }

  /** The villages: a route, a trading post, an exchange, one move at a time (../../trade/advice.ts). */
  commerce(): void {
    const { p } = this.b;
    if (this.b.memory.rests("trade", HABITS.every.trade)) return;
    this.b.memory.mark("trade");
    const move = tradeMove(p.s, p.rules, p.world.view);
    if (move) p.send(move.type === "tradeRoute" || move.type === "setDeal" ? { ...move, mayor: true } : move);
  }

  /** One stretch of road bettered at times. What the first wish waits for is left alone, and what the works in hand need. */
  pave(): void {
    const { p } = this.b;
    if (this.b.memory.rests("pave", HABITS.every.pave)) return;
    this.b.memory.mark("pave");
    const free = spareOf(p.s, p.rules), wanted = this.b.lacking?.item;
    const next = busiestUpgrade(p.s, p.rules, (item) => item === wanted || this.b.low(item) ? 0 : free(item), p.land.camp);
    if (next) p.send({ type: "repave", tiles: next.tiles, kind: next.kind });
  }

  /** What the next stretch of road takes: made and kept beside the rest, so that the roads get better all along the game. */
  paving(): Stack[] {
    const kind = roadKinds(this.b.p.s, this.b.p.rules)[0], item = kind && this.b.p.rules.settings.pathKinds[kind].item;
    return item ? [{ id: item, n: KEEP + HABITS.act.stretch }] : [];
  }

  /** What stands apart from the paths of the city is joined to them. */
  *connect(): Steps {
    const { p } = this.b;
    let looked = 0;
    for (const q of p.s.placed) {
      // joined, but far round the water: a bridge is tried again from time to time
      if (q.grow?.grown.length && !q.part && !p.land.isOutpost(q) && p.land.linked(q) && looked < ROUNDS && !this.b.memory.rests(`round ${q.id}`, HABITS.every.roundAgain)) {
        looked++;
        this.b.memory.mark(`round ${q.id}`);
        yield* joinQuarter(p, q);
      }
      if (q.part || p.land.beyond(q) || (p.land.isOutpost(q) && !p.quarters.digs(q)) || p.def(q.build).salvage || p.def(q.build).pole || (q.grow && !q.grow.grown.length) || p.land.linked(q) || this.b.memory.rests(`link ${q.id}`, 120)) continue;
      // its street first: two wide, along the plan of the city
      if (q.grow && p.land.plan.join(q)) p.land.plan.mend();
      if (p.land.linked(q)) continue;
      this.b.memory.mark(`link ${q.id}`);
      const why = yield* joinQuarter(p, q);
      if (why) this.b.daily.asides.put(`link ${q.id}`, "no link", why);
    }
  }
}

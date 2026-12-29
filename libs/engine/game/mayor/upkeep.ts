/** The city kept in order: beds closed while food is short, the villages, the roads bettered, what stands apart joined. */
import { busiestUpgrade, KEEP, spareOf } from "../streets/busiest.ts";
import { roadKinds } from "../streets/stretch.ts";
import { tradeMove } from "../tradeAdvice.ts";
import type { Stack } from "../types.ts";
import { bedsOf } from "../effects.ts";
import { joinQuarter } from "./crossing.ts";
import { homesNow } from "../homes.ts";
import type { Steps } from "./steps.ts";
import type { Brain } from "./brain.ts";

/** Tiles of a stretch of road, about: what is made for the next one. */
const STRETCH = 45;

export class Upkeep {
  constructor(private b: Brain) {}

  /** While the city is full, the free beds are closed: nobody more is drawn in. They open again after. */
  welcome(): void {
    const { p } = this.b, note = this.b.daily.note, open = (id: number, beds: number | null) => p.send({ type: "configure", id, set: { beds } });
    const full = this.full(), asked = this.b.asksPeople();
    if (asked > this.b.people() && (full || (this.b.beds() <= this.b.people() && !this.b.homes()))) {
      note.unsure.people = `je ne sais pas quoi faire : l'étage attend ${asked} habitants, ${this.b.people()} sont là, ${full ? "la nourriture manque" : "aucune maison de plus n'est possible"}`;
    } else delete note.unsure.people;
    if (!full) {
      for (const q of p.s.placed) if (note.shut[q.id] !== undefined && q.conf?.beds === note.shut[q.id]) open(q.id, null);
      note.shut = {};
      return;
    }
    for (const [id, free] of homesNow(p.s, p.rules).free) {
      const q = p.s.placed.find((x) => x.id === id)!;
      // (beds somebody else closed stay as they are)
      if (p.land.isOutpost(q) || (q.conf?.beds !== undefined && q.conf.beds !== note.shut[id])) continue;
      note.shut[id] = bedsOf(p.s, p.rules, q) - free;
      open(id, note.shut[id]);
    }
  }

  /**
   * No more people while the food would not last. A stage that waits for people is not held back by what is only
   * foreseen: they come as long as no more than one in ten is hungry today.
   */
  full(): boolean {
    if (!this.b.daily.larder().share) return false;
    return this.b.asksPeople() <= this.b.people() || this.b.p.s.citizens.filter((z) => z.day?.hungry).length > this.b.people() / 10;
  }

  /** The villages: a road, a trading post, a route, one move at a time (../tradeAdvice.ts). */
  commerce(): void {
    const { p } = this.b;
    if (this.b.rests("trade", 30)) return;
    this.b.visited.set("trade", p.s.time);
    const move = tradeMove(p.s, p.rules, p.world.view);
    if (move) p.send(move.type === "tradeRoute" ? { ...move, mayor: true } : move);
  }

  /** One stretch of road bettered at times. What the first wish waits for is left alone, and what the works in hand need. */
  pave(): void {
    const { p } = this.b;
    if (this.b.rests("pave", 90)) return;
    this.b.visited.set("pave", p.s.time);
    const free = spareOf(p.s, p.rules), wanted = this.b.lack.split(": ")[1];
    const next = busiestUpgrade(p.s, p.rules, (item) => item === wanted || (item === "wood" && this.b.low(item)) ? 0 : free(item), p.land.camp);
    if (next) p.send({ type: "repave", tiles: next.tiles, kind: next.kind });
  }

  /** What the next stretch of road takes: made and kept beside the rest, so that the roads get better all along the game. */
  paving(): Stack[] {
    const kind = roadKinds(this.b.p.s, this.b.p.rules)[0], item = kind && this.b.p.rules.settings.pathKinds[kind].item;
    return item ? [{ id: item, n: KEEP + STRETCH }] : [];
  }

  /** What stands apart from the paths of the city is joined to them. */
  *connect(): Steps {
    const { p } = this.b;
    for (const q of p.s.placed) {
      // joined, but far round the water: a bridge is tried again from time to time
      if (q.grow?.grown.length && !q.part && !p.land.isOutpost(q) && p.land.linked(q) && !this.b.rests(`round ${q.id}`, 600)) {
        this.b.visited.set(`round ${q.id}`, p.s.time);
        yield* joinQuarter(p, q);
      }
      if (q.part || (p.land.isOutpost(q) && !p.quarters.digs(q)) || p.def(q.build).salvage || p.def(q.build).pole || (q.grow && !q.grow.grown.length) || p.land.linked(q) || this.b.rests(`link ${q.id}`, 120)) continue;
      // its street first: two wide, along the plan of the city
      if (q.grow && p.land.plan.join(q)) p.land.plan.mend();
      if (p.land.linked(q)) continue;
      this.b.visited.set(`link ${q.id}`, p.s.time);
      const why = yield* joinQuarter(p, q);
      if (why) this.b.daily.note.unsure[`link ${q.id}`] = why;
    }
  }
}

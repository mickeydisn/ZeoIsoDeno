/**
 * What the mayor takes away, looked at once at each review (daily.ts): a quarter whose workshops serve nothing any
 * more, a quarter too far that it puts up again where the plan has a plot today (the new one first, the old one only
 * once the new one works), and the streets and short cuts nobody walks on. A street goes only when every building keeps
 * its way, no walk counted gets much longer, and the city stays open on its sides.
 */
import type { Move, Offer } from "./tidy/moves.ts";
import { TidyQuarters } from "./tidy/quarters.ts";
import { HABITS } from "../know/habits.ts";
import { WORTH } from "../wish/worth.ts";

export class Rearrange extends TidyQuarters {
  /** The quarter too far being looked for, over several thoughts. */
  private hunt?: Generator<void, Move | null>;

  /** What there is to take away, or to do for a move begun. */
  next(): Offer[] {
    const { daily } = this.brain;
    if (!daily.note.turn) return [];
    if (daily.note.turn !== this.turn) this.look();
    else this.pursue();
    const out: Offer[] = [], move = this.moves.move && this.step(this.moves.move);
    if (move) out.push(move);
    for (const tiles of this.stretches) {
      const t = tiles[0];
      const what = `a enlevé une rue (${t.x},${t.y}), ${tiles.length} cases`;
      out.push({ need: { kind: "idle", item: `(${t.x},${t.y})`, share: WORTH.tidy() }, act: { do: "pay", sort: "street", what, cost: [], run: () => this.close(tiles, what) } });
    }
    return out;
  }

  protected look(): void {
    const { p, daily } = this.brain, turn = daily.note.turn, m = this.moves, first = m.from < 0;
    this.turn = turn;
    this.hunt = undefined;
    if (first) m.from = turn;
    const quarters = p.s.placed.filter((q) => q.grow && !q.part);
    // those that stood before the mayor looked are old
    for (const q of quarters) m.born[q.id] ??= first ? -HABITS.lever.youngReviews : turn;
    if (m.seen !== turn) {
      for (const q of quarters) m.still[q.id] = this.useless(q) ? (m.still[q.id] ?? 0) + 1 : 0;
      m.seen = turn;
    }
    p.quarters.leaving = m.move?.id;
    this.stretches = this.streets();
    if (m.move || turn <= m.down) return;
    const old = quarters.filter((q) => this.mayGo(q));
    const gone = old.find((q) => m.still[q.id] >= HABITS.lever.stillReviews && this.parts(q).some((x) => p.def(x.build).workshop || p.def(x.build).extractor));
    if (gone && !this.holds(gone, ["depot", "relay"])) m.move = { id: gone.id, since: turn, share: WORTH.tidy() };
    // (from the next thought on: this one has the review to make)
    else this.hunt = this.tooFar(old);
    p.quarters.leaving = m.move?.id;
  }

  private pursue(): void {
    const step = this.hunt?.next();
    if (!step?.done) return;
    this.hunt = undefined;
    this.moves.move = step.value;
    this.brain.p.quarters.leaving = step.value?.id;
  }
}

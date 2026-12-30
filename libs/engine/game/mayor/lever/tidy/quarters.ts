/** Tidying up: the quarters that serve nothing or stand too far. */
import type { GameState } from "../../../types.ts";
import type { Move, Offer } from "./moves.ts";
import { TidyStreets } from "./streets.ts";
import { choose, middle } from "../../../cityMayor/plan/decide.ts";
import { cityNow, keepFree } from "../../../cityMayor/plan/ground.ts";
import { newMayor, type Skipped } from "../../../cityMayor/types.ts";
import { bedsOf } from "../../../research/effects.ts";
import { type Field } from "../../../roads/field.ts";
import { growCost, kindOf } from "../../../growing/lookup.ts";
import { homesNow, lodgedAt } from "../../../people/homes.ts";
import { tableBuilds } from "../../../work/tableWork.ts";
import type { BuildDef, Placed, Point } from "../../../types.ts";
import { type Need, needKey } from "../../know/daily.ts";
import { HABITS } from "../../know/habits.ts";
import { outs } from "../../../rules/lookup.ts";
import type { Act } from "../../act/option.ts";
import type { Steps } from "../../act/steps.ts";
import { homes as moreHomes } from "../homes.ts";
import { dist } from "../../../common.ts";
import { fieldFrom } from "../../place/walkGrid.ts";

/** The path tiles a new quarter would open on. */
const DOOR = 8;

const rootOf = (s: GameState, id: number) => {
  const q = s.placed.find((x) => x.id === id);
  return q?.part ? s.placed.find((x) => x.id === q.part!.of) : q;
};

export abstract class TidyQuarters extends TidyStreets {
  protected turn = -1;

  protected title = (q: Placed) => `${this.defName(q.build)} n°${q.id}`;

  // ---------- which quarter ----------

  protected parts = (q: Placed) => this.brain.p.parts(q.id);

  protected holds = (q: Placed, roles: string[]) => this.parts(q).some((x) => roles.includes(this.brain.p.def(x.build).role ?? ""));

  /** Never an outpost, a site, a great work, the house of the studies, nor what the city has just put up. */
  protected mayGo(q: Placed): boolean {
    const { p, daily } = this.brain, m = this.moves, turn = daily.note.turn, g = p.def(q.build).grows!;
    if (!q.built || !q.grow!.grown.length || q.grow!.order || q.rise || p.land.isOutpost(q) || turn - m.born[q.id] < HABITS.lever.youngReviews || (m.left[q.id] ?? 0) > turn) return false;
    // the first homes: the paths start there
    if (dist(q, p.land.camp) < 30) return false;
    if (q.grow!.done.some((u) => kindOf(g, u.kind)?.role === "monument")) return false;
    return [q, ...this.parts(q)].every((x) => x.built && !p.def(x.build).school && p.def(x.build).ageUp === undefined && p.def(x.build).role !== "launchpad");
  }

  /** Do its posts serve nothing now: the deposit is spent, or nobody works there and nothing it makes is asked for? */
  protected useless(q: Placed): boolean {
    const { brain } = this, { p, daily } = brain;
    const posts = this.parts(q).filter((x) => p.def(x.build).workshop || p.def(x.build).extractor || p.def(x.build).planter);
    if (!posts.length || !brain.bill) return false;
    if (posts.every((x) => p.def(x.build).extractor && x.empty)) return true;
    if ((daily.note.worked[q.id] ?? 0) > HABITS.lever.stillWork) return false;
    const asked = new Set(daily.note.needs.flatMap((n) => n.item ?? []));
    return posts.every((x) => {
      const def = p.def(x.build);
      if (def.planter) return false;
      return tableBuilds(p.rules, x).concat(def).every((b) => {
        const item = b.extractor?.item ?? b.workshop?.out[0].id;
        return !item || (outs(b, item) > 0 && !asked.has(item) && !brain.bill.need.get(item) && (b.extractor ? !brain.low(item) : p.have(item) >= 20));
      });
    });
  }

  /** The plot the plan would give to one more of this build today; no street is laid to find one. */
  protected plot(def: BuildDef, item?: string, plans?: Parameters<typeof choose>[2]): Point | null {
    const { p } = this.brain, { camp } = p.land, mayor = { ...newMayor(p.s.mayor?.seed ?? 1), mode: "orders" as const, orders: [{ do: "quarter" as const, build: def.id }] };
    const cells = Array.from({ length: 25 }, (_, i) => ({ x: camp.x + i % 5, y: camp.y + Math.floor(i / 5) }));
    const ask = cityNow({ ...p.s, mayor }, p.rules, p.world.view, cells);
    if (!ask) return null;
    keepFree(ask.land, (x, y) => p.land.isOutpost({ x, y }));
    const needs = item && ask.needs.some((n) => n.item === item) ? ask.needs.filter((n) => n.item === item) : ask.needs;
    // what the plan would pave first (the square of the camp) is passed over: the plot is what is asked
    const skipped: Skipped[] = [];
    for (let n = 0; n < 3; n++) {
      const sections = choose({ ...ask, want: mayor.orders[0], needs, pull: camp }, skipped, plans), found = sections.find((s) => s.quarter)?.quarter;
      if (found) return p.land.isOutpost(found) ? null : { x: found.x, y: found.y };
      skipped.push(...sections.map((s) => ({ ...middle(s), what: s.what, why: "refused" as const })));
    }
    return null;
  }

  /** The quarter whose walks would get the shortest on another plot, when that pays for it soon. A plot is long to
   *  find: one quarter is weighed at a time, the next at the next thought. */
  protected *tooFar(old: Placed[]): Generator<void, Move | null> {
    const { p, daily } = this.brain, note = daily.note, all = Object.values(note.doing).reduce((a, b) => a + b, 0);
    const made = Object.values(note.flow).reduce((a, b) => a + b, 0);
    if (!all || !made) return null;
    const root = new Map(note.trips.flatMap(([i, j]) => [i, j]).map((id) => [id, rootOf(p.s, id)?.id]));
    const walked = (q: Placed) => note.trips.filter(([i, j]) => (root.get(i) === q.id) !== (root.get(j) === q.id));
    const list = old.map((q) => ({ q, trips: walked(q) })).map((x) => ({ ...x, time: x.trips.reduce((n, t) => n + t[2], 0) }))
      .filter((x) => x.time / all >= HABITS.lever.moveGain).sort((a, b) => b.time - a.time).slice(0, 3);
    if (!list.length) return null;
    const plans = new Map(), grid = this.gridOf(p.s.paths), at = (f: Field, i: number) => f.rank[i] < 0 ? Infinity : f.len[i];
    for (const [n, { q, trips }] of list.entries()) {
      if (n) yield;
      // (it may have gone meanwhile)
      if (!p.at(q.id)) continue;
      const def = p.def(q.build), dug = this.parts(q).flatMap((x) => p.def(x.build).extractor ?? []);
      // a mine stands on its deposit
      if (def.grows!.kinds.some((k) => k.near === "ore" && q.grow!.done.some((u) => u.kind === k.id))) continue;
      const spot = this.plot(def, dug[0]?.item, plans);
      if (!spot || dug.some((ex) => ex.item !== "meat" && ex.item !== "hide" && p.land.standing(spot, ex.radius + 4, ex.item) < ex.need)) continue;
      const near = [...grid.id.values()].filter((i) => Math.hypot(grid.x[i] - spot.x, grid.y[i] - spot.y) <= DOOR);
      let gain = 0;
      for (const [i, j, time] of trips) {
        const [mine, other] = root.get(i) === q.id ? [i, j] : [j, i], there = this.doors(grid, other), here = this.doors(grid, mine);
        if (!there.length || !here.length) continue;
        const f = fieldFrom(grid, there), now = Math.min(...here.map((k) => at(f, k)));
        const then = Math.min(...near.map((k) => at(f, k) + Math.hypot(grid.x[k] - spot.x, grid.y[k] - spot.y)));
        if (now > 0 && now < Infinity && then < Infinity) gain += time * (now - then) / now;
      }
      const share = gain / all;
      if (share < HABITS.lever.moveGain) continue;
      // its price as seconds of work, against the seconds of all that it saves in a second
      const price = growCost(def.grows!, q.grow!.done).concat(p.cost(def)).reduce((n, c) => n + c.n, 0) * note.doing.work / (made * 1200);
      if (price / (share * p.s.citizens.length) > HABITS.lever.payback) continue;
      return { id: q.id, since: note.turn, share, at: spot };
    }
    return null;
  }

  // ---------- the move ----------

  protected need = (move: Move): Need => ({ kind: move.at ? "move" : "useless", id: move.id, share: move.share });

  protected drop(move: Move, why: string): null {
    const { p, daily } = this.brain, q = p.at(move.id);
    // the beds it closed open again
    if (q) for (const x of [q, ...this.parts(q)]) if (x.conf?.beds === 0) p.send({ type: "configure", id: x.id, set: { beds: bedsOf(p.s, p.rules, x, true) } });
    this.moves.left[move.id] = daily.note.turn + HABITS.lever.failedReviews;
    this.moves.move = null;
    p.quarters.leaving = undefined;
    if (q) daily.asides.put(needKey(this.need(move)), "no move", daily.unsure(this.need(move), why));
    return null;
  }

  /** The next act of a move: found the new quarter, order its units, then take the old one down. */
  protected step(move: Move): Offer | null {
    const { brain } = this, { p, daily } = brain, q = p.at(move.id);
    if (!q) return this.drop(move, "le quartier n'est plus là");
    const need = this.need(move), offer = (act: Act): Offer => ({ need, act });
    if (move.at) {
      if (daily.note.turn - move.since > HABITS.lever.moveReviews) return this.drop(move, "le remplaçant n'est pas en marche à temps");
      const def = p.def(q.build);
      if (move.to === undefined) {
        const item = this.parts(q).flatMap((x) => p.def(x.build).extractor?.item ?? [])[0], found = p.quarters.place(def, item, move.at);
        if (found.do !== "pay") return null;
        const what = `a commencé à déplacer ${this.title(q)} (${q.x},${q.y} vers ${move.at.x},${move.at.y})`;
        return offer({ ...found, what, run: () => this.found(move, found.run, what) });
      }
      const next = p.at(move.to);
      if (!next) return this.drop(move, "le remplaçant n'est plus là");
      if (!next.built || !next.grow!.grown.length || next.grow!.order) return null;
      const g = def.grows!, wanted = q.grow!.done.map((u) => u.kind).filter((k) => {
        const gives = kindOf(g, k)?.gives;
        return (gives?.work || gives?.beds || gives?.capacity) && p.quarters.count(next, k) < p.quarters.count(q, k);
      });
      if (wanted.length) {
        const act = p.quarters.within(next, wanted);
        return act && act.do !== "wait" ? offer(act) : null;
      }
      const posts = this.parts(next).filter((x) => p.def(x.build).workshop || p.def(x.build).extractor);
      if (this.parts(next).some((x) => !x.built) || (posts.length && !daily.note.worked[next.id])) return null;
    }
    // those who sleep there first get a bed elsewhere
    const homes = [q, ...this.parts(q)], lodged = homes.reduce((n, x) => n + lodgedAt(p.s, x.id), 0);
    if (lodged) {
      const free = [...homesNow(p.s, p.rules).free].reduce((n, [id, beds]) => n + (homes.some((x) => x.id === id) ? 0 : beds), 0);
      const open = homes.filter((x) => bedsOf(p.s, p.rules, x) > 0);
      if (free >= lodged) for (const x of open) p.send({ type: "configure", id: x.id, set: { beds: 0 } });
      else if (open.length) return daily.note.turn - move.since > HABITS.lever.moveReviews ? this.drop(move, "pas assez de lits ailleurs") : offer(moreHomes(brain) ?? { do: "wait", what: "lits" });
      return null;
    }
    const what = move.at ? `a déplacé ${this.title(q)}` : `a démonté ${this.title(q)}, qui ne servait plus`;
    return offer({ do: "pay", sort: "clear", build: q.build, what, cost: [], run: () => this.takeDown(move, what) });
  }

  protected *found(move: Move, run: () => Steps<boolean>, what: string): Steps<boolean> {
    const { p } = this.brain, had = new Set(p.s.placed.map((x) => x.id)), build = p.at(move.id)!.build;
    if (!(yield* run())) return false;
    const next = p.s.placed.find((x) => !had.has(x.id) && x.build === build);
    if (!next) return false;
    const q = p.at(move.id)!;
    // the plan found it a place no nearer: it stays as one more, the old one too
    if (dist(next, move.at!) > dist(q, move.at!) / 2) return this.drop(move, "le remplaçant n'a pas pu se mettre plus près"), true;
    move.to = next.id;
    move.since = this.brain.daily.note.turn;
    this.write(what);
    return true;
  }

  protected *takeDown(move: Move, what: string): Steps<boolean> {
    const { brain } = this, { p, daily } = brain, q = p.at(move.id);
    if (!q) return false;
    yield* p.empty([]);
    const cell = [...q.cells].sort((a, b) => dist(a, p.pos) - dist(b, p.pos))[0] ?? q;
    yield* p.walkTo(cell, 2);
    const no = p.send({ type: "dismantle", id: q.id }).find((e) => e.type === "refused");
    if (no) return this.drop(move, `le jeu refuse de démonter (${no.type === "refused" ? no.reason : ""})`), false;
    this.moves.move = null;
    this.moves.down = daily.note.turn;
    p.quarters.leaving = undefined;
    daily.given(this.need(move), what);
    this.write(what);
    brain.stale();
    return true;
  }
}

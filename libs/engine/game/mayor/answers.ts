/**
 * What the mayor does for each need of its city (daily.ts). For a thing that lacks it goes up the chain, who makes it,
 * what that one waits for, the deposit, the fog, until something can be done. With nothing it can do it says so.
 */
import { placesOf, wantedOf } from "../conf.ts";
import { missingInput } from "../workshops.ts";
import type { BuildDef, Placed, UnlockDef } from "../types.ts";
import { type Brain, noPlace } from "./brain.ts";
import { feeds, type Need, needKey, supplied } from "./daily.ts";
import { dist } from "./hands.ts";
import { HABITS } from "./habits.ts";
import { outs, wayTo } from "./plan.ts";
import type { Act } from "./quarters.ts";
import { Rearrange } from "./rearrange.ts";
import { Shortcuts } from "./shortcuts.ts";

/** An act; a text: why nothing can be done; null: it is in hand already, or it does not call for anything. */
type Answer = Act | string | null;
/** Steps up a chain of makers. */
const DEEP = 6;

export class Answers {
  /** What did not help the need in hand. */
  private used: string[] = [];
  private cuts: Shortcuts;
  readonly rearrange: Rearrange;

  constructor(private brain: Brain) {
    this.cuts = new Shortcuts(brain);
    this.rearrange = new Rearrange(brain);
  }

  /** Not one that did not help. */
  private fresh = (act: Act | null): Act | null => act?.do === "pay" && this.used.includes(act.what) ? null : act;

  /** What answers the open needs, the worst first, with what each one costs the town. */
  *all(): Generator<{ need: Need; act: Act }> {
    const { daily } = this.brain;
    // a thing a site waits for that nothing makes yet: the next step of its chain at once, not after two reviews
    const { p } = this.brain, unmade = (n: Need) => n.kind === "site" && !p.s.placed.some((q) => outs(p.def(q.build), n.item!) > 0);
    for (const need of daily.open(unmade)) {
      this.used = daily.note.tried[needKey(need)] ?? [];
      const act = this.to(need);
      if (typeof act === "string") daily.unsure(need, act);
      else if (act?.do === "pay") yield { need, act: { ...act, run: () => (daily.given(need, act.what), act.run()) } };
      else if (act) yield { need, act };
    }
    // the short cuts answer no single need: they are judged on all the walks together
    for (const { act, share } of this.cuts.next()) yield { need: { kind: "detour", share }, act };
    // nor what is taken away
    yield* this.rearrange.next();
  }

  private to(n: Need): Answer {
    const { p } = this.brain;
    switch (n.kind) {
      case "site":
      case "study":
        return this.lacking(n.item!);
      case "input":
        return this.input(n);
      case "full":
        return this.serve(n.trade!) ?? "ses porteurs ne suffisent pas";
      case "comfort":
        return p.quarters.comfort(n.id) ?? "aucun décor ni banc ne trouve de place dans ce quartier";
      case "plants":
        return this.fresh(this.brain.nursery(n.item!, true, HABITS.replant)) ?? this.lacking(n.item!) ?? "les pépinières et les postes suffisent, il faut attendre";
      case "haul":
        return this.carter(n.id!);
      case "detour":
        return this.cuts.next().length ? null : "aucun raccourci assez net";
      case "place":
        return (n.item ? this.fresh(this.brain.sown(n.item)) : null) ?? "aucun terrain ne convient, et rien ne peut l'y faire pousser";
      default:
        return null; // settings of the crews and of the next homes (brain.ts)
    }
  }

  /**
   * One more source of food, among all those the age knows: the one the city can pay now, else the one it waits the
   * least for, then the one that brings the most; a research only when nothing can be built.
   */
  food(): Act | null {
    const { brain } = this, { p } = brain;
    const list = p.rules.builds.filter((def) => def.age <= p.s.age && feeds(p.rules, def) && supplied(p, def)).flatMap((def) => {
      const act = brain.trade(def, 4) ?? (def.extractor ? brain.sown(def.extractor.item) : null);
      if (!act || act.do === "wait" || (act.do === "pay" && brain.rests(noPlace(act), 90))) return [];
      const price = act.do === "study" ? Infinity : p.lacks(act.cost) ? 1 + brain.daily.wait(act.cost) : 0;
      return [{ act, price, brings: def.extractor?.perMin ?? 0 }];
    });
    return list.sort((a, b) => a.price === b.price ? b.brings - a.brings : a.price - b.price)[0]?.act ?? null;
  }

  /** Somebody who only carries what a mine or a harvest gives to the reserve. */
  private carter(id: number): Answer {
    const { p } = this.brain, q = p.s.placed.find((x) => x.id === id), kinds = q && p.def(q.build).grows?.kinds.filter((k) => k.gives?.work && p.def(k.gives.work.build).carry) || [];
    if (!q || !kinds.length || kinds.every((k) => p.def(k.gives!.work!.build).age > p.s.age) || p.quarters.count(q, kinds[0].id)) return null;
    return this.fresh(p.quarters.within(q, kinds.map((k) => k.id))) ?? "aucune place pour un transporteur dans ce quartier";
  }

  /** A workshop waits: carriers near it when the reserves hold the thing, else more of it. */
  private input(n: Need): Answer {
    return this.brain.p.stored(n.item!) <= 20 ? this.lacking(n.item!) : this.serve(n.trade!) ?? "ses porteurs ne suffisent pas";
  }

  /** Carriers for the workshops of a trade: beside the one farthest from them. Places of carriers that stay empty want people first. */
  private serve(trade: string): Act | null {
    const { brain } = this, { p } = brain, relays = p.role("relay").filter((q) => q.built && !p.land.isOutpost(q));
    if (relays.reduce((n, q) => n + Math.max(0, wantedOf(p.def(q.build), q) - brain.crew(q)), 0) >= HABITS.emptyPlaces) return brain.beds() <= brain.people() ? this.fresh(brain.homes(brain.farthest())) : { do: "wait", what: "people come" };
    const away = (q: Placed) => Math.min(Infinity, ...p.role("relay").map((r) => dist(r, q)));
    const shop = p.s.placed.filter((q) => q.build === trade && q.built && !p.land.isOutpost(q)).sort((a, b) => away(b) - away(a))[0];
    return shop ? this.fresh(this.brain.relay(shop)) : null;
  }

  /** Do the people of this trade wait for carriers more than they work? */
  private held(trade: string): boolean {
    const t = this.brain.daily.note.trades[trade], w = this.brain.p.def(trade).workshop;
    if (!t || !w) return false;
    return t.full + (w.in.some((c) => this.brain.p.stored(c.id) > 20) ? t.dry : 0) > t.work;
  }

  /** What brings more of `item`. */
  lacking(item: string, seen: string[] = []): Answer {
    const { brain } = this, { p } = brain;
    if (seen.includes(item) || seen.length > DEEP) return `la chaîne tourne en rond : ${[...seen, item].join(", ")}`;
    const path = [...seen, item], makers = p.s.placed.filter((q) => q.built && !p.land.isOutpost(q) && outs(p.def(q.build), item) > 0);
    const starved = makers.map((q) => ({ q, no: p.def(q.build).workshop && missingInput(q, p.def(q.build).workshop!) })).find((x) => x.no && p.stored(x.no) < 10);
    // the one that makes it waits itself
    if (starved && makers.every((q) => q === starved.q || q.build === starved.q.build)) return this.lacking(starved.no!, path);
    if (makers.length) {
      const def = p.def(makers[0].build);
      // one more would wait as much as those there are
      if (this.held(def.id)) return this.serve(def.id) ?? `${def.id} attend les porteurs`;
      // hands first (brain.ts, `staff`), then one more place
      if (makers.some((q) => brain.crew(q) < placesOf(p.def(q.build), q))) return null;
      if (!brain.low(item)) return null;
      return this.fresh(brain.trade(def, 4)) ?? this.fresh(brain.pit(def)) ?? `plus de place pour un atelier de plus (${def.id})`;
    }
    return this.founder(item, path);
  }

  /** Nothing makes it yet: its trade, or what the way to it lacks. */
  private founder(item: string, path: string[]): Answer {
    const { brain } = this, { p } = brain;
    if (p.s.placed.some((q) => !q.built && outs(p.def(q.build), item) > 0)) return null;
    const ways = p.rules.builds.filter((b) => b.age <= p.s.age && outs(b, item) > 0).flatMap((def) => {
      const way = wayTo(p, def);
      return way ? [{ def, way }] : [];
    }).sort((a, b) => a.way.gates.length - b.way.gates.length);
    if (!ways.length) return p.recipe(item) || p.world.of(item).length ? null : "rien ne le fabrique à cet âge";
    const { def, way } = ways[0];
    if (way.gates.length) return this.research(way.gates, path);
    return this.founding(def) ?? "aucun quartier ne peut accueillir son atelier";
  }

  private founding = (def: BuildDef): Act | null => this.brain.trade(def, def.extractor ? 4 : 2);

  /** A research on the way; when nothing here gives what it costs, that first. */
  private research(gates: UnlockDef[], path: string[]): Answer {
    const { p } = this.brain, first = gates.find((u) => (u.needs ?? []).every((n) => p.s.unlocks.includes(n))) ?? gates[0];
    const no = first.cost.find((c) => p.have(c.id) < c.n && !p.recipe(c.id) && !p.world.of(c.id).length && !p.s.placed.some((q) => q.built && outs(p.def(q.build), c.id) > 0));
    return no ? this.lacking(no.id, path) : { do: "study", gates };
  }
}

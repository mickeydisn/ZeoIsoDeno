/**
 * What the mayor does for each need of its people (daily.ts): food, carriers, comfort, shorter ways. A thing that lacks is
 * answered in means.ts. With nothing it can do it says so.
 */
import { placesOf, wantedOf } from "../conf.ts";
import type { BuildDef, Placed, Point, UnlockDef } from "../types.ts";
import { type Brain } from "./brain.ts";
import { pace } from "./chain.ts";
import type { Answer } from "./means.ts";
import { feeds, type Need, needKey, stretches, supplied } from "./daily.ts";
import { dist } from "./hands.ts";
import { HABITS } from "./habits.ts";
import { outs } from "./plan.ts";
import { type Act, gatesOf, waysTo } from "./quarters.ts";
import { Rearrange } from "./rearrange.ts";
import { Shortcuts } from "./shortcuts.ts";

/** Food of a post in a minute counted at most, how much more what does not run out is worth, and places left empty with which one more post is no use. */
const PER_POST = 8, LASTING = 2, EMPTY = 2;
/** A picker or a hunter that brings less than this share of its rate has nothing left about it; plants of a field for each picker; the shore looked for as far as this. */
const WORN = 0.35, PLANTS = 4, SHORE = 70;
/** Tiles to the reserve of a field put up in a quarter, and the most that counts. */
const BESIDE = 12, FAR = 120;
/** Quarters of harvest with which none more is founded by the water. */
const QUARTERS = 8;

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

  /** What answers the open needs, the worst first, with what each one costs the town. `known`: things the forecast answers already. */
  *all(known: ReadonlySet<string>): Generator<{ need: Need; act: () => Act | null }> {
    const { daily } = this.brain, thing = (n: Need) => ["site", "study", "input", "plants"].includes(n.kind);
    // a thing that lacks is judged by what came of it since (means.ts), not at the reviews
    for (const need of daily.open(thing)) {
      if (thing(need) && known.has(need.item!)) continue;
      yield {
        need,
        act: () => {
          this.used = daily.note.tried[needKey(need)] ?? [];
          const act = this.to(need);
          if (typeof act === "string") return daily.unsure(need, act), null;
          return act?.do === "pay" && !thing(need) ? { ...act, run: () => (daily.given(need, act.what), act.run()) } : act;
        },
      };
    }
    // the short cuts answer no single need: they are judged on all the walks together
    for (const { act, share } of this.cuts.next()) yield { need: { kind: "detour", share }, act: () => act };
    // nor what is taken away
    for (const { need, act } of this.rearrange.next()) yield { need, act: () => act };
  }

  private to(n: Need): Answer {
    const { p } = this.brain;
    switch (n.kind) {
      case "site":
      case "study":
      case "input":
      case "plants":
        // game that comes back too slowly is not brought faster by more hunters: whatever feeds the city best
        if (p.rules.settings.foods?.includes(n.item!)) return this.food().now ?? "la nourriture ne manque pas";
        return this.brain.means.bring(n.item!);
      case "full":
        return this.serve(n.trade!) ?? "ses porteurs ne suffisent pas";
      case "comfort":
        return p.quarters.comfort(n.id) ?? "aucun décor ni banc ne trouve de place dans ce quartier";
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
   * One more source of food, among all those the age knows: what brings the most for the wait, and rather what does not
   * run out (water, fields, herds) than the game and the roots of the land. A research counts for the wait of its price.
   */
  food(): { now: Act | null; study: UnlockDef[]; opens?: string } {
    const { brain } = this, { p } = brain, opens: string[] = [];
    const list = p.rules.builds.filter((def) => def.age <= p.s.age && (feeds(p.rules, def) || stretches(p.rules, def))).flatMap((def) => {
      const act = this.source(def);
      // a research that waits for a stage of the great work: that stage first
      const stage = act?.do === "study" ? act.gates.find((u) => brain.early(u))?.stage?.build : undefined;
      if (stage) opens.push(stage);
      if (!act || stage || act.do === "wait" || (act.do === "pay" && brain.barred(act))) return [];
      const wait = brain.daily.wait(act.do === "study" ? act.gates.flatMap((u) => u.cost) : act.cost);
      return [{ act, worth: this.brings(def, act) / (1 + wait / HABITS.patience) }];
    });
    list.sort((a, b) => b.worth - a.worth);
    // a better food to learn does not stop the one that can be had today
    const now = list.find((x) => x.act.do === "pay")?.act ?? null, best = list[0]?.act;
    return { now, study: best?.do === "study" ? best.gates : [], opens: opens[0] };
  }

  /**
   * Food one person brings in a minute with this answer: the time to make a piece, that of the walk to the nearest
   * reserve, that of whoever sows it. What does not run out counts more. What was seen lately comes before the count.
   */
  private brings(def: BuildDef, act: Act): number {
    const { brain } = this, { p } = brain, { settings } = p.rules, item = def.extractor?.item ?? (settings.foods ?? []).find((id) => outs(def, id) > 0)!;
    const sown = act.do === "pay" && !!def.extractor && p.rules.builds.some((b) => b.planter && b.age <= p.s.age && brain.grown(b) === item && act.what.endsWith(`.${b.id}`));
    const rate = Math.min(PER_POST, outs(def, item)), lasting = def.extractor && !sown ? 1 : LASTING;
    const posts = p.s.placed.filter((q) => q.build === def.id && q.built && !p.land.isOutpost(q));
    if (posts.some((q) => brain.crew(q)) && !sown) return Math.min(rate, pace(brain, def, item)) * lasting;
    const stores = p.depots(), away = (t: Point) => Math.min(FAR, ...stores.map((q) => dist(q, t)));
    const at = posts[0] ?? (def.needWater ? this.water() : def.extractor && !sown ? p.land.source(item) : null);
    const walk = 2 * (at ? away(at) : BESIDE) / (settings.citizenSpeed * settings.carry * 60);
    const sower = sown ? 1 / Math.max(1, p.rules.builds.find((b) => b.planter && brain.grown(b) === item)!.planter!.perMin) : 0;
    return lasting / (1 / rate + walk + sower);
  }

  /** The water nearest to the camp. */
  private water(): Point | null {
    const { x, y } = this.brain.p.land.camp;
    for (let r = 4; r <= SHORE; r += 3) for (let a = 0; a < 6.28; a += 3 / r) {
      const at = { x: Math.round(x + r * Math.cos(a)), y: Math.round(y + r * Math.sin(a)) };
      if (this.brain.p.world.water(at.x, at.y)) return at;
    }
    return null;
  }

  /** One more post of this food; where the land is spent or the posts stand empty, what makes them bring more. */
  private source(def: BuildDef): Act | null {
    const { brain } = this, { p } = brain, posts = p.s.placed.filter((q) => q.build === def.id && !p.land.isOutpost(q));
    if (posts.some((q) => !q.built)) return null;
    const ex = def.extractor, crew = posts.reduce((n, q) => n + brain.crew(q), 0);
    if (ex) {
      // a post with nothing about it stays empty: it says nothing of the others
      const empty = posts.reduce((n, q) => n + (p.land.standing(q, ex.radius, ex.item) >= ex.need ? Math.max(0, placesOf(def, q) - brain.crew(q)) : 0), 0);
      const pace = 60 * (brain.daily.note.flow[ex.item] ?? 0), worn = crew > 0 && pace < WORN * ex.perMin * crew;
      // planted round the pickers as the trees are, before the land is bare, and picked by enough people
      const more = posts.length ? this.pickers(def) ?? brain.nursery(ex.item, true, 1) : null;
      return more ?? (worn || empty > EMPTY || posts.length > 0 && posts.every((q) => q.empty) ? brain.camp(ex.item) : brain.trade(def, 4) ?? brain.sown(ex.item));
    }
    // one kitchen makes the most of what the hunters bring
    if (stretches(p.rules, def)) return posts.length || !supplied(p, def) ? null : brain.trade(def);
    // what it is made of first; what is sown takes seed: none in the land, none in the city, no field
    const dry = def.workshop!.in.find((c) => p.stored(c.id) < 10 && (posts.length > 0 || !supplied(p, def)));
    if (dry) {
      if (!p.s.stats.produced[dry.id] && p.have(dry.id) < PLANTS && p.world.of(dry.id).length < 3 * PLANTS) return null;
      const more = brain.nursery(dry.id) ?? (p.s.placed.some((q) => outs(p.def(q.build), dry.id) > 0) ? null : brain.sown(dry.id)) ?? brain.means.bring(dry.id);
      return more && typeof more !== "string" ? more : null;
    }
    if (posts.reduce((n, q) => n + placesOf(def, q), 0) - crew > EMPTY) return null;
    return def.needWater ? brain.trade(def, 0) ?? this.shore(def) : brain.trade(def, 4);
  }

  /** One more picker in the quarter of a field that has more plants than its pickers take. */
  private pickers(def: BuildDef): Act | null {
    const { p } = this.brain, item = def.extractor!.item, kinds = waysTo(p.rules, def).map((w) => w.kind.id);
    for (const f of p.s.placed) {
      const plant = f.built && f.part && p.def(f.build).planter, home = plant && p.s.placed.find((q) => q.id === f.part!.of);
      if (!home || this.brain.grown(p.def(f.build)) !== item) continue;
      const places = p.s.placed.reduce((n, q) => n + (q.build === def.id && q.part?.of === home.id ? placesOf(def, q) : 0), 0);
      const act = places * PLANTS < p.land.standing(f, plant.radius, item) ? p.quarters.within(home, kinds) : null;
      if (act?.do === "pay") return act;
    }
    return null;
  }

  /** A quarter by the water for the fishers, when none that stands can take them. */
  private shore(def: BuildDef): Act | null {
    const { p } = this.brain, way = waysTo(p.rules, def).find((w) => gatesOf(p, w)?.length === 0);
    if (!way || p.quarters.of(way.grow.id).length >= QUARTERS || p.quarters.of(way.grow.id).some((q) => !q.built || !q.grow!.grown.length)) return null;
    const { x, y } = p.land.camp;
    for (let r = 16; r <= SHORE; r += 3) {
      for (let a = 0; a < 6.28; a += 3 / r) {
        const at = { x: Math.round(x + r * Math.cos(a)), y: Math.round(y + r * Math.sin(a)) };
        if (!p.world.water(at.x, at.y) || this.brain.rests(`shore ${at.x} ${at.y}`, 1800)) continue;
        // one place at a time: the next one if this one has no room
        const run = () => (this.brain.visited.set(`shore ${at.x} ${at.y}`, p.s.time), p.raise(way.grow.id, at));
        return { do: "pay", what: `${way.grow.id} by the water`, cost: p.cost(way.grow), run };
      }
    }
    return null;
  }

  /** Somebody who only carries what a mine or a harvest gives to the reserve. */
  private carter(id: number): Answer {
    const { p } = this.brain, q = p.s.placed.find((x) => x.id === id), kinds = q && p.def(q.build).grows?.kinds.filter((k) => k.gives?.work && p.def(k.gives.work.build).carry) || [];
    if (!q || !kinds.length || kinds.every((k) => p.def(k.gives!.work!.build).age > p.s.age) || p.quarters.count(q, kinds[0].id)) return null;
    return this.fresh(p.quarters.within(q, kinds.map((k) => k.id))) ?? "aucune place pour un transporteur dans ce quartier";
  }

  /** Carriers for the workshops of a trade: beside the one farthest from them. Places of carriers that stay empty want people first. */
  serve(trade: string): Act | null {
    const { brain } = this, { p } = brain, relays = p.role("relay").filter((q) => q.built && !p.land.isOutpost(q));
    if (relays.reduce((n, q) => n + Math.max(0, wantedOf(p.def(q.build), q) - brain.crew(q)), 0) >= HABITS.emptyPlaces) return brain.beds() <= brain.people() ? this.fresh(brain.homes(brain.farthest())) : { do: "wait", what: "people come" };
    const away = (q: Placed) => Math.min(Infinity, ...p.role("relay").map((r) => dist(r, q)));
    const shop = p.s.placed.filter((q) => q.build === trade && q.built && !p.land.isOutpost(q)).sort((a, b) => away(b) - away(a))[0];
    // carriers in reach that find nothing to carry: more of them would wait too
    if (shop && this.brain.crews.unladen() && away(shop) < HABITS.relayReach) return { do: "wait", what: "carriers free" };
    return shop ? this.fresh(this.brain.relay(shop)) : null;
  }
}

/** One more source of food: of all those the age knows, what brings the most for the wait. */
import { placesOf } from "../../conf.ts";
import type { BuildDef, Point, UnlockDef } from "../../types.ts";
import type { Act } from "../act/option.ts";
import { pace } from "../know/chain.ts";
import { feeds, stretches, supplied } from "../know/daily.ts";
import { HABITS } from "../know/habits.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { outs } from "../../rules/lookup.ts";
import { gatesOf, waysTo } from "../place/gates.ts";
import { camp } from "./camps.ts";
import type { Means } from "./means.ts";
import { nursery, sown } from "./nurseries.ts";
import { trade } from "./posts.ts";
import { dist } from "../../common.ts";

/** A picker or a hunter that brings less than this share of its rate has nothing left about it; plants of a field for each picker; the shore looked for as far as this. */
const PLANTS = 4, SHORE = 70;
/** Tiles to the reserve of a field put up in a quarter, and the most that counts. */
const BESIDE = 12, FAR = 120;
/** Quarters of harvest with which none more is founded by the water. */
const QUARTERS = 8;

export class Food {
  /** The great work that opens the food the city waits for. */
  opens?: string;

  constructor(private k: Knowledge, private means: Means) {}

  /**
   * One more source of food, among all those the age knows: what brings the most for the wait, and rather what does not
   * run out (water, fields, herds) than the game and the roots of the land. A research counts for the wait of its price.
   */
  best(): { now: Act | null; study: UnlockDef[]; opens?: string } {
    const { k } = this, { p } = k, opens: string[] = [];
    const list = p.rules.builds.filter((def) => def.age <= p.s.age && (feeds(p.rules, def) || stretches(p.rules, def))).flatMap((def) => {
      const act = this.source(def);
      // a research that waits for a stage of the great work: that stage first
      const stage = act?.do === "study" ? act.gates.find((u) => k.early(u))?.stage?.build : undefined;
      if (stage) opens.push(stage);
      if (!act || stage || act.do === "wait" || (act.do === "pay" && k.memory.barred(act))) return [];
      const wait = k.daily.wait(act.do === "study" ? act.gates.flatMap((u) => u.cost) : act.cost);
      return [{ act, worth: this.brings(def, act) / (1 + wait / HABITS.lever.patience) }];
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
    const { k } = this, { p } = k, { settings } = p.rules, item = def.extractor?.item ?? (settings.foods ?? []).find((id) => outs(def, id) > 0)!;
    const sown = act.do === "pay" && !!def.extractor && p.rules.builds.some((b) => b.planter && b.age <= p.s.age && k.grown(b) === item && act.kind === b.id);
    const rate = Math.min(HABITS.lever.foodPerPost, outs(def, item)), lasting = def.extractor && !sown ? 1 : HABITS.lever.foodLasting;
    const posts = p.s.placed.filter((q) => q.build === def.id && q.built && !p.land.isOutpost(q));
    if (posts.some((q) => k.crew(q)) && !sown) return Math.min(rate, pace(k, def, item)) * lasting;
    const stores = p.depots(), away = (t: Point) => Math.min(FAR, ...stores.map((q) => dist(q, t)));
    const at = posts[0] ?? (def.needWater ? this.water() : def.extractor && !sown ? p.land.source(item) : null);
    const walk = 2 * (at ? away(at) : BESIDE) / (settings.citizenSpeed * settings.carry * 60);
    const sower = sown ? 1 / Math.max(1, p.rules.builds.find((b) => b.planter && k.grown(b) === item)!.planter!.perMin) : 0;
    return lasting / (1 / rate + walk + sower);
  }

  /** The water nearest to the camp. */
  private water(): Point | null {
    const { x, y } = this.k.p.land.camp;
    for (let r = 4; r <= SHORE; r += 3) for (let a = 0; a < 6.28; a += 3 / r) {
      const at = { x: Math.round(x + r * Math.cos(a)), y: Math.round(y + r * Math.sin(a)) };
      if (this.k.p.world.water(at.x, at.y)) return at;
    }
    return null;
  }

  /** One more post of this food; where the land is spent or the posts stand empty, what makes them bring more. */
  private source(def: BuildDef): Act | null {
    const { k } = this, { p } = k, posts = p.s.placed.filter((q) => q.build === def.id && !p.land.isOutpost(q));
    if (posts.some((q) => !q.built)) return null;
    const ex = def.extractor, crew = posts.reduce((n, q) => n + k.crew(q), 0);
    if (ex) {
      // a post with nothing about it stays empty: it says nothing of the others
      const empty = posts.reduce((n, q) => n + (p.land.standing(q, ex.radius, ex.item) >= ex.need ? Math.max(0, placesOf(def, q) - k.crew(q)) : 0), 0);
      const pace = 60 * (k.daily.note.flow[ex.item] ?? 0), worn = crew > 0 && pace < HABITS.lever.foodWorn * ex.perMin * crew;
      // planted round the pickers as the trees are, before the land is bare, and picked by enough people
      const more = posts.length ? this.pickers(def) ?? nursery(k, ex.item, true, 1) : null;
      return more ?? (worn || empty > HABITS.lever.foodEmpty || posts.length > 0 && posts.every((q) => q.empty) ? camp(k, ex.item) : trade(k, def, 4) ?? sown(k, ex.item));
    }
    // one kitchen makes the most of what the hunters bring
    if (stretches(p.rules, def)) return posts.length || !supplied(p, def) ? null : trade(k, def);
    // what it is made of first; what is sown takes seed: none in the land, none in the city, no field
    const dry = def.workshop!.in.find((c) => p.stored(c.id) < 10 && (posts.length > 0 || !supplied(p, def)));
    if (dry) {
      if (!p.s.stats.produced[dry.id] && p.have(dry.id) < PLANTS && p.world.of(dry.id).length < 3 * PLANTS) return null;
      const more = nursery(k, dry.id) ?? (p.s.placed.some((q) => outs(p.def(q.build), dry.id) > 0) ? null : sown(k, dry.id)) ?? this.means.bring(dry.id);
      return more && typeof more !== "string" ? more : null;
    }
    if (posts.reduce((n, q) => n + placesOf(def, q), 0) - crew > HABITS.lever.foodEmpty) return null;
    return def.needWater ? trade(k, def, 0) ?? this.shore(def) : trade(k, def, 4);
  }

  /** One more picker in the quarter of a field that has more plants than its pickers take. */
  private pickers(def: BuildDef): Act | null {
    const { p } = this.k, item = def.extractor!.item, kinds = waysTo(p.rules, def).map((w) => w.kind.id);
    for (const f of p.s.placed) {
      const plant = f.built && f.part && p.def(f.build).planter, home = plant && p.at(f.part!.of);
      if (!home || this.k.grown(p.def(f.build)) !== item) continue;
      const places = p.s.placed.reduce((n, q) => n + (q.build === def.id && q.part?.of === home.id ? placesOf(def, q) : 0), 0);
      const act = places * PLANTS < p.land.standing(f, plant.radius, item) ? p.quarters.within(home, kinds) : null;
      if (act?.do === "pay") return act;
    }
    return null;
  }

  /** A quarter by the water for the fishers, when none that stands can take them. */
  private shore(def: BuildDef): Act | null {
    const { p } = this.k, way = waysTo(p.rules, def).find((w) => gatesOf(p, w)?.length === 0);
    if (!way || p.quarters.of(way.grow.id).length >= QUARTERS || p.quarters.of(way.grow.id).some((q) => !q.built || !q.grow!.grown.length)) return null;
    const { x, y } = p.land.camp;
    for (let r = 16; r <= SHORE; r += 3) {
      for (let a = 0; a < 6.28; a += 3 / r) {
        const at = { x: Math.round(x + r * Math.cos(a)), y: Math.round(y + r * Math.sin(a)) };
        if (!p.world.water(at.x, at.y) || this.k.memory.rests(`shore ${at.x} ${at.y}`, 1800)) continue;
        // one place at a time: the next one if this one has no room
        const run = () => (this.k.memory.mark(`shore ${at.x} ${at.y}`), p.raise(way.grow.id, at));
        return { do: "pay", sort: "quarter", build: way.grow.id, what: `${way.grow.id} by the water`, cost: p.cost(way.grow), run };
      }
    }
    return null;
  }
}

/** What is dug far from the camp: outposts built and enlarged, their reserves carried home, roads to the near ones. */
import { placesOf } from "../../conf.ts";
import { growMissing } from "../../growing/pay.ts";
import type { BuildDef, Point, Stack } from "../../types.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { Hands } from "./hands.ts";
import type { Steps } from "./steps.ts";
import { HABITS } from "../know/habits.ts";
import { growCost } from "../../growing/lookup.ts";
import { dist } from "../../common.ts";


export class Outposts {
  constructor(private b: Knowledge) {}

  /** What the camp is short of and an outpost has ready comes first: a run of a minute, and the machines go on. `held`: only what holds the age back. */
  *haul(held = false): Steps<boolean> {
    const { p } = this.b, path = this.b.outlook?.path ?? [];
    for (const item of this.b.raws()) {
      const need = this.b.bill.need.get(item)!;
      const back = path.includes(item) && p.have(item) < Math.min(need, HABITS.act.outpostScarce);
      if ((held || need < 40) && !back) continue;
      if (p.roomOf(item) < 60 || p.have(item) > Math.max(80, Math.min(400, need / 3)) || p.s.time - this.b.memory.at(`haul ${item}`) < 90) continue;
      // the outpost that holds the most, an old one too
      const far = p.role("depot").filter((q) => p.land.isOutpost(q) && Hands.in(q.store, item) > 0);
      const at = far.map((q) => ({ q, n: p.stored(item, p.depots(q, 20)) })).sort((a, b) => b.n - a.n)[0];
      if (!at || at.n < (back ? Math.min(need, HABITS.act.outpostScarce / 2) : p.have(item) < HABITS.act.outpostScarce ? HABITS.act.outpostScarce : 100)) continue;
      this.b.memory.mark(`haul ${item}`);
      yield* p.empty();
      yield* p.as("trip", () => p.walkTo(at.q, 6));
      yield* p.take(item, p.held(item) + Math.min(p.bagRoom(item), need * 1.3 + 80, p.roomOf(item)), p.depots(at.q, 20));
      yield* p.as("trip", () => p.walkTo(p.land.camp, 8));
      yield* p.empty();
      this.b.stale();
      return true;
    }
    return false;
  }

  /** Goes to a far resource: builds or enlarges the outpost when much is asked, loads its reserves, digs the rest by hand. */
  *trip(item: string, src: Point, need: number): Steps {
    const { p } = this.b;
    this.b.memory.mark(item);
    const rate = (b: BuildDef) => b.extractor!.perMin * placesOf(b);
    const def = p.rules.builds.filter((b) => b.extractor?.item === item && !b.power && this.b.open(b.id)).sort((a, b) => rate(b) - rate(a))[0];
    yield* p.empty();
    const list: string[] = [], here = p.s.placed.filter((q) => dist(q, src) < 20);
    const n = (id: string) => here.filter((q) => q.build === id).length;
    if (def && this.b.people() >= 10 && p.role("relay").length && need > 60) {
      if (!n("campfire")) list.push("campfire");
      const mines = Math.min(this.b.age >= 7 ? 5 : 3, Math.round(0.4 + need / (def.extractor!.perMin * placesOf(def) * 12)));
      for (let k = n(def.id); k < mines; k++) list.push(def.id);
      const beds = here.reduce((k, q) => k + (q.build === "grow_home1" ? 2 : 0), 0);
      for (let k = beds; k < mines * placesOf(def); k += 2) list.push("grow_home1");
      const full = p.capacity(p.depots(src, 20));
      for (let k = full; k < Math.min(need, 120 + 120 * this.b.age); k += 60) list.push("woodpile");
    }
    // what can be paid now, within the bag
    const homes = () => p.s.placed.filter((q) => q.grow && dist(q, src) < 24);
    // the first huts of the outpost wait for their wood and hides
    const load: Stack[] = homes().flatMap((q) => growMissing(p.rules, q, q.input)), go: string[] = [];
    if (p.lacks(load)) load.length = 0;
    for (const id of list) {
      const next = [...load];
      const g = p.def(id).grows;
      for (const c of [...p.cost(p.def(id)), ...(g ? growCost(g, [{ kind: g.first ?? "hut", n: 1 }]) : [])]) {
        const k = next.findIndex((x) => x.id === c.id);
        if (k < 0) next.push({ ...c });
        else next[k] = { id: c.id, n: next[k].n + c.n };
      }
      if (p.lacks(next) || next.reduce((k, x) => k + Math.ceil(x.n / 20), 0) > p.s.inventory.size - 2) break;
      load.splice(0, load.length, ...next);
      go.push(id);
    }
    if (list.length && !go.includes(def!.id) && !n(def!.id)) go.length = load.length = 0;
    for (const c of load) yield* p.fetch(c.id, c.n);
    yield* p.as("trip", () => p.walkTo(src, 6));
    for (const id of go) yield* p.raise(id, src, true);
    for (const q of homes()) {
      for (let t = 0; t < 60 && !p.at(q.id)!.grow!.order; t++) yield* p.wait(1);
      const now = p.at(q.id)!;
      for (const m of growMissing(p.rules, now, now.input)) {
        if (!p.held(m.id)) continue;
        yield* p.walkTo(now, 2);
        p.send({ type: "deposit", id: q.id, item: m.id, n: Math.min(m.n, p.held(m.id)) });
      }
    }
    const depots = p.depots(src, 20), free = () => p.bagRoom(item), want = p.depots().length ? Math.min(need * 1.3 + 80, 20 * (p.s.inventory.size - 1)) : Math.min(need, HABITS.act.byBag);
    yield* p.take(item, Math.min(want, p.held(item) + free()), depots);
    const dug = p.held(item);
    if (p.held(item) < Math.min(want, here.some((q) => q.build === def?.id) ? 80 : 240)) yield* p.pick(item, Math.min(want, 240) - p.held(item), src);
    p.note?.(`trip ${item}: need ${need}, built ${go.join(" ") || "-"} of ${list.join(" ") || "-"}, took ${dug}, brings ${p.held(item)}, ${((p.s.time - this.b.memory.at(item)) / 60).toFixed(1)} min`);
    yield* p.as("trip", () => p.walkTo(p.land.camp, 8));
    yield* p.empty();
    this.b.stale();
  }
}

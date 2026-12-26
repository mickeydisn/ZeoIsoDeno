/** What is dug far from the camp: outposts built and enlarged, their reserves carried home, roads to the near ones. */
import { placesOf } from "../../../../libs/engine/game/conf.ts";
import type { BuildDef, Point, Stack } from "../../../../libs/engine/game/types.ts";
import type { Brain } from "./brain.ts";
import { CAMP, dist, Player } from "./player.ts";

/** A resource farther than this is dug from an outpost with its own huts and reserves. */
export const FAR = 26;

export class Outposts {
  constructor(private b: Brain) {}

  /** The outposts not too far get a road (and a bridge): the people of the camp work there, the carriers go and fetch. */
  links(): boolean {
    const { p } = this.b;
    if (!p.s.unlocks.includes("pont")) return false;
    for (const mine of p.s.placed.filter((q) => q.built && p.def(q.build).extractor && dist(q, p.land.camp) > CAMP && dist(q, p.land.camp) < 62)) {
      const k = `road ${mine.x},${mine.y}`;
      if (p.s.time - (this.b.visited.get(k) ?? -1e9) < 300) continue;
      this.b.visited.set(k, p.s.time);
      const way = p.land.link(mine);
      if (!way) continue;
      if (way.wet && (p.lacks([{ id: "wood", n: way.wet * 2 }]) || !p.fetch("wood", way.wet * 2))) continue;
      if (p.send({ type: "path", tiles: way.tiles, on: true }).some((e) => e.type === "pathChanged")) return true;
    }
    return false;
  }

  /** What the camp is short of and an outpost has ready comes first: a run of a minute, and the machines go on. */
  haul(): boolean {
    const { p } = this.b;
    if (p.space() < 100) return false;
    for (const item of this.b.raws()) {
      const need = this.b.bill.need.get(item)!;
      if (need < 40 || p.have(item) > Math.max(80, Math.min(400, need / 3)) || p.s.time - (this.b.visited.get(`haul ${item}`) ?? -1e9) < 90) continue;
      // the outpost that holds the most, an old one too
      const far = p.role("depot").filter((q) => dist(q, p.land.camp) > FAR && Player.in(q.store, item) > 0 && !p.depots().includes(q));
      const at = far.map((q) => ({ q, n: p.stored(item, p.depots(q, 20)) })).sort((a, b) => b.n - a.n)[0];
      if (!at || at.n < 100) continue;
      this.b.visited.set(`haul ${item}`, p.s.time);
      p.empty();
      p.as("trip", () => p.walkTo(at.q, 6));
      p.take(item, p.held(item) + Math.min(p.bagRoom(item), need * 1.3 + 80), p.depots(at.q, 20));
      p.as("trip", () => p.walkTo(p.land.camp, 8));
      p.empty();
      this.b.billed = -1e9;
      return true;
    }
    return false;
  }

  /** Goes to a far resource: builds or enlarges the outpost when much is asked, loads its reserves, digs the rest by hand. */
  trip(item: string, src: Point, need: number) {
    const { p } = this.b;
    this.b.visited.set(item, p.s.time);
    const rate = (b: BuildDef) => b.extractor!.perMin * placesOf(b);
    const def = p.rules.builds.filter((b) => b.extractor?.item === item && !b.power && this.b.open(b.id)).sort((a, b) => rate(b) - rate(a))[0];
    p.empty();
    const list: string[] = [], here = p.s.placed.filter((q) => dist(q, src) < 20);
    const n = (id: string) => here.filter((q) => q.build === id).length;
    if (def && this.b.people() >= 10 && p.role("relay").length && need > 60) {
      if (!n("campfire")) list.push("campfire");
      const mines = Math.min(this.b.age >= 7 ? 5 : 3, Math.round(0.4 + need / (def.extractor!.perMin * placesOf(def) * 12)));
      for (let k = n(def.id); k < mines; k++) list.push(def.id);
      const beds = here.reduce((k, q) => k + (p.def(q.build).houses ?? 0), 0);
      for (let k = beds; k < mines * placesOf(def); k += 2) list.push("grow_home1");
      const full = p.capacity(p.depots(src, 20));
      for (let k = full; k < Math.min(need, 120 + 120 * this.b.age); k += 60) list.push("woodpile");
    }
    // what can be paid now, within the bag
    const load: Stack[] = [], go: string[] = [];
    for (const id of list) {
      const next = [...load];
      for (const c of p.cost(p.def(id))) {
        const k = next.findIndex((x) => x.id === c.id);
        if (k < 0) next.push({ ...c });
        else next[k] = { id: c.id, n: next[k].n + c.n };
      }
      if (p.lacks(next) || next.reduce((k, x) => k + Math.ceil(x.n / 20), 0) > p.s.inventory.size - 2) break;
      load.splice(0, load.length, ...next);
      go.push(id);
    }
    if (list.length && !go.includes(def!.id) && !n(def!.id)) go.length = load.length = 0;
    for (const c of load) p.fetch(c.id, c.n);
    p.as("trip", () => p.walkTo(src, 6));
    for (const id of go) p.raise(id, src, true);
    const depots = p.depots(src, 20), free = () => p.bagRoom(item), want = Math.min(need * 1.3 + 80, 20 * (p.s.inventory.size - 1));
    p.take(item, Math.min(want, p.held(item) + free()), depots);
    const dug = p.held(item);
    if (p.held(item) < Math.min(want, here.some((q) => q.build === def?.id) ? 80 : 240)) p.pick(item, Math.min(want, 240) - p.held(item), src);
    if (Deno.env.get("ROBOT_LOG")) console.log(`    trip ${item}: need ${need}, built ${go.join(" ") || "-"} of ${list.join(" ") || "-"}, took ${dug}, brings ${p.held(item)}, ${((p.s.time - this.b.visited.get(item)!) / 60).toFixed(1)} min`);
    p.as("trip", () => p.walkTo(p.land.camp, 8));
    p.empty();
    this.b.billed = -1e9;
  }
}

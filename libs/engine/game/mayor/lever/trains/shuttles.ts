/** The lines between quarters of the city. */
import { SHUTTLE, share, partOf, type Way } from "./common.ts";
import { Lines } from "./lines.ts";
import { stationKindFor } from "../../../mono/look.ts";
import type { Placed } from "../../../types.ts";
import { HABITS } from "../../know/habits.ts";
import { dist } from "../../../common.ts";

export abstract class Shuttles extends Lines {
  /**
   * Between quarters of the city: a train where it spares the most carriers, whatever they do now. What counts is the
   * flow by the distance (hauls.ts); a store and the two quarters it trades the most with share one line, if there is a way.
   */
  shuttles(): Way[] {
    const { k } = this, { p } = k, { shuttleSpares, shuttleFar } = HABITS.lever;
    const joined = new Set((p.s.mono?.lines ?? []).flatMap((l) => {
      const of = l.orders.map((o) => p.s.mono!.stations.find((x) => x.id === o.station)?.of);
      return of.flatMap((a) => of.map((b) => `${a}>${b}`));
    }));
    const stop = (id: number) => {
      const q = p.at(id);
      return q && stationKindFor(p.rules, q) && !p.land.isOutpost(q) ? q : undefined;
    };
    /** Both ways between two quarters: what goes there, what comes back, and the carriers it takes. */
    const pairs = new Map<string, { a: Placed; b: Placed; go: Map<string, number>; back: Map<string, number>; goes: number; comes: number }>();
    for (const leg of k.hauls.legs()) {
      const a = stop(leg.from), b = stop(leg.to);
      if (!a || !b || a === b || joined.has(`${a.id}>${b.id}`) || dist(a, b) < shuttleFar) continue;
      const store = (q: Placed) => p.def(q.build).grows?.family === "store";
      // seen from the store, else from the older one
      const first = store(a) !== store(b) ? store(a) : a.id < b.id, [x, y] = first ? [a, b] : [b, a], key = `${x.id}-${y.id}`;
      const pair = pairs.get(key) ?? pairs.set(key, { a: x, b: y, go: new Map(), back: new Map(), goes: 0, comes: 0 }).get(key)!;
      for (const [id, n] of leg.items) (first ? pair.go : pair.back).set(id, n);
      pair[first ? "goes" : "comes"] += k.hauls.hands(leg);
    }
    // four goods each way at most: only what rides is spared to the carriers
    type Pair = typeof pairs extends Map<string, infer P> ? P : never;
    const spares = (x: Pair, go: string[], back: string[]) => x.goes * partOf(x.go, go) + x.comes * partOf(x.back, back);
    const out: Way[] = [], byStore = new Map<number, Pair[]>();
    for (const x of [...pairs.values()].sort((x, y) => y.goes + y.comes - x.goes - x.comes)) {
      (byStore.get(x.a.id) ?? byStore.set(x.a.id, []).get(x.a.id)!).push(x);
      const go = share(x.go), back = share(x.back), worth = spares(x, go, back);
      if (worth >= shuttleSpares) out.push(go.length ? { kind: "shuttle", name: `${SHUTTLE} ${x.a.id}-${x.b.id}`, quarters: [x.a, x.b], items: go, backs: [back], worth } : { kind: "shuttle", name: `${SHUTTLE} ${x.b.id}-${x.a.id}`, quarters: [x.b, x.a], items: back, worth });
    }
    for (const [x, y] of [...byStore.values()].filter((l) => l.length > 1)) {
      const both = new Map(x.go);
      for (const [id, n] of y.go) both.set(id, (both.get(id) ?? 0) + n);
      const go = share(both), backs = [share(x.back), share(y.back)], worth = spares(x, go, backs[0]) + spares(y, go, backs[1]);
      if (go.length && worth >= shuttleSpares) out.push({ kind: "shuttle", name: `${SHUTTLE} ${x.a.id}-${x.b.id}-${y.b.id}`, quarters: [x.a, x.b, y.b], items: go, backs, worth });
    }
    return out.sort((x, y) => y.worth - x.worth);
  }
}

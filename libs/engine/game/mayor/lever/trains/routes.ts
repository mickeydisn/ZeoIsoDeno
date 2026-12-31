/** The lines to the outposts: a train where the merchants of a route would be many, as long as what is exchanged asks. */
import { kindOf, TRADE, type Way } from "./common.ts";
import { Shuttles } from "./shuttles.ts";
import { stationKindFor } from "../../../mono/look.ts";
import { PLACES, type MonoLine } from "../../../mono/types.ts";
import { outpostSize } from "../../../trade/deals.ts";
import { villageDoor } from "../../../trade/path.ts";
import type { Placed } from "../../../types.ts";
import type { NeighbourDef } from "../../../types/world.ts";
import type { Offer } from "../../know/trades.ts";
import type { Pay } from "../../act/option.ts";
import { done } from "../../act/steps.ts";
import { HABITS } from "../../know/habits.ts";
import { trainCost } from "../../place/line.ts";
import { growth } from "../villages.ts";
import { dist } from "../../../common.ts";

export abstract class Routes extends Shuttles {
  /** The open outposts with no line yet whose trade would keep enough merchants on the road. */
  private busy(): { v: NeighbourDef; spares: number }[] {
    const { k } = this, { p, trades } = k;
    return trades.open().filter((v) => !p.s.mono?.lines.some((l) => l.trade === v.id)).map((v) => ({ v, spares: trades.merchants(v) })).filter((x) => x.spares >= HABITS.lever.shuttleSpares);
  }

  /**
   * A line to each of them from a storage quarter that can do all that is exchanged there and holds some of what is given,
   * the nearest first: with none, the merchants go on, for a train would send them home. Where no way was found, only
   * once the ground has changed.
   */
  protected routes(): Way[] {
    const { p, memory, trades } = this.k, ground = memory.ground();
    return this.busy().filter(({ v }) => outpostSize(p.s, v.id) > 1).flatMap(({ v, spares }) => {
      const door = villageDoor(p.s, p.rules, v.id, p.world.view)!, on = trades.running(v);
      const stores = p.s.placed.filter((q) => stationKindFor(p.rules, q) === "station" && !p.land.isOutpost(q) && this.fits(q, on)).sort((a, b) => dist(a, door) - dist(b, door));
      return stores.map((q): Way => ({ kind: "trade", name: `${TRADE}${v.id}-${q.id}`, quarters: [q], village: { village: v.id, at: door }, items: [], worth: spares, because: `un train vers ${v.name} épargne ${Math.round(spares)} marchands` }));
    }).filter((w) => !memory.failed.holds(w.name, ground));
  }

  private fits = (q: Placed, on: Offer[]): boolean => on.every((o) => this.k.trades.serves(q, o)) && on.some((o) => this.k.trades.holds(q, o.want));

  /** No train stops at an outpost of the first size: made larger, when a train would serve it. */
  protected sizes(): Pay[] {
    const { k } = this, { p, trades } = k, set = p.rules.settings.trade;
    if (!set || p.s.age < set.growFrom) return [];
    return this.busy().filter(({ v }) => outpostSize(p.s, v.id) < 2 && trades.most(v.id) > 1 && p.s.placed.some((q) => stationKindFor(p.rules, q) === "station" && this.fits(q, trades.running(v)))).map(({ v, spares }) => ({ ...growth(k, v, 1), because: `pour y mener un train, qui épargnerait ${Math.round(spares)} marchands` }));
  }

  /** The lines of the mayor to an outpost: those of the player have other names. */
  private mine = (): MonoLine[] => (this.k.p.s.mono?.lines ?? []).filter((l) => l.trade && kindOf(l.name) === "trade");

  /** Wagons of a new train. To an outpost: a place for each good, and room for what a turn brings; 0 when nothing is exchanged. */
  protected wagons(village?: string): number {
    const { p, trades } = this.k, set = p.rules.settings.mono!, far = village && trades.villages().find((v) => v.def.id === village);
    if (!far) return Math.min(HABITS.lever.wagons, set.maxWagons);
    const on = trades.running(far.def);
    if (!on.length) return 0;
    const load = trades.freight(far.def) * 2 * HABITS.know.straight * far.d / set.speed / 60;
    const goods = Math.max(new Set(on.map((o) => o.want)).size, new Set(on.map((o) => o.give)).size);
    return Math.min(HABITS.lever.wagons, set.maxWagons, Math.max(1, Math.ceil(goods / PLACES), Math.ceil(load / set.wagonCap)));
  }

  /** A train for a line that has none, once something is exchanged there again. */
  protected refit(): Pay[] {
    const { p, memory } = this.k, mono = p.s.mono;
    return this.mine().flatMap((line): Pay[] => {
      const wagons = mono!.trains.some((t) => t.line === line.id) ? 0 : this.wagons(line.trade), town = mono!.stations.find((x) => x.id === line.orders[0]?.station);
      const depot = town && mono!.stations.filter((x) => x.kind === "depot").sort((a, b) => dist(a, town) - dist(b, town))[0];
      if (!wagons || !depot) return [];
      const run = () => !p.send({ type: "mono", op: "train", depot: depot.id, wagons, line: line.id }).some((e) => e.type === "refused") && (memory.mark(`train ${line.id}`), true);
      return [{ do: "pay", sort: "street", line: "trade", what: `train pour ${line.name}`, cost: trainCost(p.rules, wagons), order: true, run: () => done(run()) }];
    });
  }

  /**
   * As long a train as what is exchanged asks, and none when nothing is. One for each line: two would meet on its one
   * track. It is given back, its price and its load with it, and bought again at its new length (`refit`).
   */
  protected fit(): void {
    const { p, memory } = this.k;
    for (const line of this.mine()) {
      const t = p.s.mono!.trains.find((x) => x.line === line.id), wagons = t ? this.wagons(line.trade) : 0, key = `train ${line.id}`;
      // (shorter only once in a review: what it brings makes it look too long)
      if (!t || t.held || t.home || wagons === t.wagons || (wagons && wagons < t.wagons && memory.rests(key, HABITS.know.review))) continue;
      if (wagons > t.wagons && p.lacks([...trainCost(p.rules, wagons - t.wagons)])) continue;
      memory.mark(key);
      p.send({ type: "mono", op: "removeTrain", id: t.id });
    }
  }

  override retune(): void {
    const was = this.tuned;
    super.retune();
    if (this.tuned !== was) this.fit();
  }
}

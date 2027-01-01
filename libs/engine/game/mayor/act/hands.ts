/**
 * The hands of whoever plays by himself: they walk, pick, take from reserves, craft, place and build, only with the
 * player's actions, on the real map (sight.ts). Nothing is given and no state is edited. Two play with them: the mayor
 * of the town hall (mayor.ts) and the robot of the tests (libs/server/play/player.ts).
 */
import { Gather } from "./hands/gather.ts";
import { joinQuarter } from "./crossing.ts";
import { growMissing } from "../../growing/pay.ts";
import { takesHands } from "../../work/handHelp.ts";
import { askOf } from "../../growing/land.ts";
import type { Ctx } from "../../ctx.ts";
import type { Placed, Point, Rules, Stack } from "../../types.ts";
import { Land } from "../place/land.ts";
import { Quarters } from "../place/quarters.ts";
import { headsOf, PAIR } from "../../work/herds.ts";
import type { Sight } from "../see/sight.ts";
import type { Steps } from "./steps.ts";
import { dist } from "../../common.ts";
import { addStacks } from "./stacks.ts";

/** A quarter whose way to the streets is this short is joined once grown, by a street two wide (../cityMayor/day/join.ts). */
const NEAR_STREET = 8;

export abstract class Hands extends Gather {
  readonly land: Land;

  readonly quarters: Quarters;

  constructor(readonly rules: Rules, readonly world: Sight, land?: (p: Hands) => Land) {
    super();
    this.land = land?.(this) ?? new Land(this);
    this.quarters = new Quarters(this);
  }

  /**
   * A quarter that has not grown yet: would its start still find room with `tiles` made into streets? A street laid
   * over it leaves it empty for good: it gives nothing and holds the place of the next one.
   */
  startFits(q: Placed, tiles: Point[]): boolean {
    if (!q.grow || q.grow.grown.length) return true;
    if (!this.answer) return false;
    const s = { ...this.s, paths: { ...this.s.paths, ...Object.fromEntries(tiles.map((t) => [`${t.x},${t.y}`, true as const])) } };
    return this.answer(this.def(q.build), askOf({ s, rules: this.rules, view: this.world.view } as unknown as Ctx, q)).ok;
  }

  /** The good that was no longer there when the last building was to be loaded: he stayed, the place is not at fault. */
  gone?: string;

  /** The slots a load takes in the bag. */
  slots(list: readonly Stack[]): number {
    return list.reduce((n, s) => n + Math.ceil(s.n / (this.rules.items.find((i) => i.id === s.id)?.stack ?? 20)), 0);
  }

  /** Can an emptied bag hold all of `list`, beside what stays in it? */
  fits(list: readonly Stack[]): boolean {
    return this.slots(list) + this.bag.slots.filter((x) => !list.some((s) => s.id === x.id)).length <= this.bag.size;
  }

  /** Loads the bag with `list`, what the city has the least of first, then once more what is short. What of `must` is still short. */
  *load(list: readonly Stack[], must: readonly Stack[] = list): Steps<Stack[]> {
    // the carriers go on taking from the reserves meanwhile, and one craft may use up another piece of the price
    const rare = (c: Stack) => this.have(c.id) / c.n, short = () => must.filter((c) => this.held(c.id) < c.n);
    for (const c of [...list].sort((x, y) => rare(x) - rare(y))) yield* this.fetch(c.id, c.n);
    for (const c of short()) yield* this.fetch(c.id, c.n);
    return short();
  }

  // ---------- buildings ----------

  /** Puts up one building at a good place: its site is planned, the bag brings the pieces, then hands work. */
  *raise(id: string, at: Point = this.land.camp, outpost = false, to?: Point, item?: string): Steps<boolean> {
    this.gone = undefined;
    const def = this.def(id), find = () => this.land.spot(def, at, outpost, to, item);
    // a deposit still in the fog: the mayor goes and sees, nothing can be put up there before
    // (no room by the first one: the next, seen now, may be in the fog too)
    let spot: ReturnType<typeof find> = null;
    for (let last: Point | null = null, guard = 0; !spot && guard < 3; guard++) {
      const hidden = this.land.hidden(def, item);
      if (guard && (!hidden || (last && dist(hidden, last) < 1))) break;
      if (hidden) yield* this.as("trip", () => this.walkTo(last = hidden, 12));
      spot = find();
    }
    if (!spot) return false;
    const cost = this.cost(def);
    if (!outpost) yield* this.empty(cost);
    // never off with half a price (an outpost is loaded before leaving; with no reserve yet, or a price beyond the bag, the site is fed as it goes)
    if (!outpost && this.depots().length && this.fits(cost)) {
      const [short] = yield* this.load(cost);
      if (short) {
        this.gone = short.id;
        this.note?.(`${id}: stays, no ${short.id} left`);
        return false;
      }
    } else for (const s of cost) yield* this.fetch(s.id, Math.min(s.n, 20 * Math.max(1, this.bag.size - 3)));
    // the start of a quarter depends on the number it will get, and time went by: looked at again, now
    if (!(spot = find())) return false;
    const placed = this.send({ type: "place", build: id, x: spot.x, y: spot.y, r: 0, cells: spot.cells, plan: true }).find((e) => e.type === "placed");
    if (placed?.type !== "placed") {
      this.land.bad.add(`${id} ${spot.x},${spot.y}`);
      return false;
    }
    if (spot.road.length) {
      const laid = this.send({ type: "path", tiles: this.land.roadTo(spot, outpost), on: true });
      // refused: the small path, so that nothing stands alone
      if (laid.some((e) => e.type === "refused")) this.send({ type: "path", tiles: spot.road, on: true });
    }
    // a street far off is traced before the quarter grows: it then opens its door on the side the street comes from
    const q = def.grows && this.at(placed.id);
    // between the streets that stand: three ways in once its court stands
    const block = !!q && this.land.islets.close(q);
    if (q && !this.land.isOutpost(q)) yield* joinQuarter(this, q, NEAR_STREET);
    yield* this.work(placed.id);
    if (block) this.land.islets.enter(placed.id);
    return !item || !this.quarters.mine(def) || (yield* this.quarters.commission(placed.id, item));
  }

  /** Puts down by a growing building what the bag holds of `list`, walking there first. */
  *deliver(q: Placed, list: readonly Stack[]): Steps {
    if (!list.some((m) => this.held(m.id))) return;
    yield* this.walkTo(q, 2);
    for (const m of list) if (this.held(m.id)) this.send({ type: "deposit", id: q.id, item: m.id, n: Math.min(m.n, this.held(m.id)) });
  }

  /** Brings to a growing building what its order still lacks. */
  *supplyGrow(q: Placed, list = growMissing(this.rules, q, q.input)): Steps {
    for (const m of list) {
      yield* this.fetch(m.id, Math.min(m.n, 240));
      yield* this.deliver(q, [m]);
    }
  }

  /**
   * The same for several at once: everything is loaded first, then each is served, the nearest first. `missing` is what
   * he brings to it, to its order or to its level (`rise`): it is left when the bag no longer covers `need`, unless
   * `part` (it waited too long).
   */
  *supplyRound(list: { q: Placed; missing: Stack[]; need?: Stack[]; part?: boolean; rise?: boolean }[]): Steps {
    const all: Stack[] = [];
    for (const { missing } of list) addStacks(all, missing);
    // (no detour by the reserve while the load fits beside what he holds)
    if (!this.fits(all)) yield* this.empty(all);
    yield* this.load(all);
    // what it still lacks of `of`: the carriers may have brought some meanwhile
    const owed = (q: Placed, of: Stack[], rise?: boolean) => {
      const now = this.at(q.id)!;
      return (rise ? now.rise?.due ?? [] : growMissing(this.rules, now, now.input)).flatMap((m) => {
        const mine = of.find((x) => x.id === m.id);
        return mine ? [{ id: m.id, n: Math.min(m.n, mine.n) }] : [];
      });
    };
    for (const left = [...list]; left.length;) {
      const { q, missing, need = missing, part, rise } = left.sort((a, b) => dist(b.q, this.pos) - dist(a.q, this.pos)).pop()!;
      const due = owed(q, need, rise), has = (m: Stack) => this.held(m.id) >= m.n;
      if (!owed(q, missing, rise).some((m) => this.held(m.id)) || !(part || due.every(has))) continue;
      yield* this.walkTo(q, 2);
      if (!rise) yield* this.deliver(this.at(q.id)!, owed(q, missing));
      else if (this.at(q.id)!.rise) this.send({ type: "riseBring", id: q.id });
    }
  }

  /** Puts beasts in a pen that has no pair yet: caught around it, else paid. */
  *herd(q: Placed): Steps<boolean> {
    const herd = this.def(q.build).herd;
    if (!herd || !q.built || headsOf(q, herd) >= PAIR) return false;
    if (this.send({ type: "stock", id: q.id, how: "catch" }).some((e) => e.type === "beastsIn")) return true;
    if (this.lacks(herd.buy)) return false;
    yield* this.empty(herd.buy);
    for (const c of herd.buy) yield* this.fetch(c.id, c.n);
    return this.send({ type: "stock", id: q.id, how: "buy" }).some((e) => e.type === "beastsIn");
  }

  /** The hands at a workshop for `seconds`, in a game that has it (handHelp.ts). False: it cannot be helped now. */
  *help(q: Placed, seconds: number): Steps<boolean> {
    if (!takesHands(this.rules, this.def(q.build), q)) return false;
    yield* this.walkTo(q, 2);
    return yield* this.as("help", () => this.helping(q.id, seconds));
  }

  protected *helping(id: number, seconds: number): Steps<boolean> {
    for (let t = 0; t < seconds; t += 0.5) {
      if (this.send({ type: "work", id, dt: 0 }).some((e) => e.type === "refused")) return false;
      yield* this.wait(0.5);
    }
    return true;
  }

  /** Works on a site until it stands, or until it waits for pieces nobody has. */
  *work(id: number): Steps {
    yield* this.as("build", () => this.working(id));
  }

  protected *working(id: number): Steps {
    const site = () => this.at(id);
    for (let guard = 0; guard < 600; guard++) {
      const p = site();
      if (!p || p.built) return;
      const due = p.due?.filter((d) => this.held(d.id) < d.n && (this.have(d.id) > this.held(d.id) || !!this.recipe(d.id)));
      if (due?.length && !this.land.isOutpost(p)) for (const d of due) yield* this.fetch(d.id, Math.min(d.n, 240));
      // the generator takes no tile where somebody stands: the player waits on the way to the door, which is kept free
      if (this.def(p.build).grows) yield* this.walkTo({ x: p.x + 2.5, y: p.y + 0.5 }, 0);
      else yield* this.walkTo(p, 2);
      const before = p.progress, owed = p.due?.reduce((n, d) => n + d.n, 0) ?? 0;
      this.send({ type: "work", id, dt: 1 });
      yield* this.wait(1);
      const now = site();
      if (now && !now.built && now.progress <= before + 1e-9 && (now.due?.reduce((n, d) => n + d.n, 0) ?? 0) >= owed) return;
    }
  }

  /** Searches the wreck beside the start. */
  *salvage(): Steps {
    const wreck = this.s.placed.find((p) => this.def(p.build).salvage);
    if (wreck) yield* this.work(wreck.id);
  }
}

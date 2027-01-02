/** A line laid in the game, at once or bit by bit, and taken back when it does not fit. */
import { kindOf, stopsOf, type Way } from "./common.ts";
import { Routes } from "./routes.ts";
import { bill } from "../../../mono/lay.ts";
import { type MonoOp, type MonoOrder } from "../../../mono/types.ts";
import type { LineMemo } from "../../../mono/plan.ts";
import type { Action, Stack } from "../../../types.ts";
import type { Pay } from "../../act/option.ts";
import { done } from "../../act/steps.ts";
import { HABITS } from "../../know/habits.ts";
import { type LinePlan, type Pace, planSteps, planTrain, type Stop, trainCost } from "../../place/line.ts";
import { ESWN } from "../../../../core/sides.ts";

/** How much of what the searches read is kept (some tens of megabytes). */
const KEPT = 8e6;
/** Game seconds between two goes at a long search, one at most in a thought; one left alone this long is dropped. */
const BETWEEN = 10, LEFT = 600;

export abstract class Lay extends Routes {
  protected plans = new Map<string, { at: number; plan: LinePlan | string }>();

  protected searched = -Infinity;

  /** The long search in hand, on the city as it was when begun. */
  private hunt?: { name: string; at: number; run: Generator<void, LinePlan | string> };

  /** The pieces of line already searched: each holds as long as the land it read answers the same. */
  private pieces: LineMemo = new Map();

  private forget(): void {
    let read = 0;
    for (const list of this.pieces.values()) for (const x of list) read += x.reads.length;
    if (read > KEPT) this.pieces.clear();
  }

  private drawn(quarters: Stop[]): LinePlan | string {
    const { p } = this.k;
    this.forget();
    return planTrain(p.s, p.rules, p.world.view, quarters, this.pieces);
  }

  /** The search for a way: the store is a comfort, without a way there the line stops at the workshops. */
  private *search(quarters: Stop[]): Generator<void, LinePlan | string> {
    const { p } = this.k, pace: Pace = { nodes: 0 }, to = (n: number) => planSteps(p.s, p.rules, p.world.view, quarters.slice(0, n), this.pieces, pace);
    this.forget();
    const plan = yield* to(quarters.length);
    return typeof plan === "string" && quarters.length > 2 ? yield* to(2) : plan;
  }

  /** No way for a line to an outpost: left alone as long as the ground is the same. */
  private shut(name: string): void {
    if (kindOf(name) === "trade") this.k.memory.failed.put(name, this.k.memory.ground());
  }

  /** The line of these stations; that of an outpost takes its loads from the exchanges (trade/line.ts), and the name by which the mayor knows it. */
  private opened(way: { name: string; items: string[]; backs?: string[][]; village?: string }, stations: number[], send: (a: Action) => boolean): boolean {
    const name = way.name.slice(0, 24), { p } = this.k;
    if (!way.village) return send({ type: "mono", op: "newLine", name, orders: this.orders(stations, way) });
    return send({ type: "tradeLine", id: way.village, from: stations[0] }) && send({ type: "mono", op: "rename", what: "line", id: p.s.mono!.lines.find((l) => l.trade === way.village)!.id, name });
  }

  /** The best line that finds a way. */
  protected lay(ways: Way[]): Pay[] {
    const { p } = this.k;
    if (p.travels) return [];
    for (const way of ways) {
      const had = this.plans.get(way.name);
      let plan = had && p.s.time - had.at < (typeof had.plan === "string" ? HABITS.trains.again : HABITS.trains.planned) ? had.plan : undefined;
      if (!plan) {
        // a search takes long: one at a time, and a go at it in a thought
        const now = p.s.time, held = this.hunt && now >= this.hunt.at && now - this.hunt.at < LEFT ? this.hunt : undefined;
        if (held && held.name !== way.name) continue;
        if (now >= this.searched && now - this.searched < (held ? BETWEEN : 1e-9)) break;
        this.searched = now;
        const hunt = held ?? { name: way.name, at: now, run: this.search(stopsOf(way)) }, step = hunt.run.next();
        this.hunt = step.done ? undefined : hunt;
        if (!step.done) break;
        plan = step.value;
        this.plans.set(way.name, { at: p.s.time, plan });
        if (typeof plan === "string") this.shut(way.name), p.note?.(`${way.name}: ${plan}`);
      }
      if (typeof plan === "string") continue;
      // dearer than what the reserves can hold at once: bit by bit
      if (plan.cost.some((c) => c.n > HABITS.trains.bit)) {
        const { ops, prices, stations, depot } = plan, before = p.s.mono?.stations.map((x) => x.id) ?? [];
        this.plans.delete(way.name);
        this.k.memory.line = { name: way.name, items: way.items, backs: way.backs, village: way.village?.village, ops, prices, done: 0, planned: [...stations, depot], got: [], before };
        return this.lengthen();
      }
      const wagons = this.wagons(way.village?.village) || 1;
      return [{ do: "pay", sort: "street", line: way.kind, what: way.name, cost: bill([plan.cost, 1], [trainCost(p.rules, wagons), 1]), order: true, because: way.because, run: () => done(this.build(way, wagons)) }];
    }
    return [];
  }

  /** The next bit of the long line, as much as `BIT` pieces pay; with the last one its train. */
  protected lengthen(): Pay[] {
    const { memory } = this.k, { p } = this.k, line = memory.line!, wagons = this.wagons(line.village) || 1;
    let to = line.done, cost: Stack[] = [];
    while (to < line.ops.length) {
      const more = bill([cost, 1], [line.prices[to], 1]);
      if (to > line.done && more.some((c) => c.n > HABITS.trains.bit)) break;
      cost = more, to++;
    }
    const last = to >= line.ops.length;
    // no line is begun without the price of its train in hand; the last step of all buys it
    const asked = !line.done || line.done >= line.ops.length ? bill([cost, 1], [trainCost(p.rules, wagons), 1]) : cost;
    const run = () => {
      if (memory.line !== line) return false;
      let poor = false;
      const had = line.done, act = (a: Action) => {
        const no = p.send(a).find((e) => e.type === "refused");
        if (no?.type === "refused") poor = no.reason === "not_enough", p.note?.(`${line.name}: ${a.type === "mono" ? a.op : a.type} ${no.reason}`);
        return !no;
      }, send = (op: MonoOp) => act({ type: "mono", ...op });
      // the numbers of the stations are not those of the plan: the city built other things meanwhile
      const own = (id?: number) => id === undefined ? undefined : line.got[line.planned.indexOf(id)] ?? id;
      let ok = true;
      while (ok && line.done < to) {
        const op = line.ops[line.done];
        ok = send(op.op === "track" ? { ...op, steps: op.steps.map((x) => x.tile.station === undefined ? x : { ...x, tile: { ...x.tile, station: own(x.tile.station) } }) } : op);
        if (ok && op.op !== "track") line.got.push(p.s.mono!.stations.at(-1)!.id);
        if (ok) line.done++;
      }
      if (ok && last) {
        const name = line.name.slice(0, 24), named = () => p.s.mono!.lines.find((l) => l.name === name);
        ok = !!named() || this.opened(line, line.got.slice(0, -1), act);
        ok &&= send({ op: "train", depot: line.got.at(-1)!, wagons, line: named()!.id });
      }
      // what lacks is waited for: the line stays as far as it is laid
      if (!ok && poor) return line.done > had;
      // the ground is no more as it was: all is taken back, and drawn anew later
      if (!ok) this.undo(new Set(line.before)), this.shut(line.name), this.plans.set(line.name, { at: p.s.time, plan: "taken back" });
      if (!ok || last) memory.line = undefined;
      return ok;
    };
    return [{ do: "pay", sort: "street", line: kindOf(line.name), what: `${line.name}, ${line.done}/${line.ops.length}`, cost: asked, order: true, run: () => done(run()) }];
  }

  /** What the train does at each stop. */
  protected orders = (stations: number[], way: { items: string[]; backs?: string[][] }): MonoOrder[] =>
    stations.map((station, i): MonoOrder => i ? { station, take: way.backs?.[i - 1]?.length ? way.backs[i - 1] : "none", drop: true, until: "done" } : { station, take: way.items, drop: !!way.backs?.some((x) => x.length), until: "time", seconds: HABITS.trains.load });

  /** Lays it, with the city as it stands now. */
  protected build(way: Way, wagons: number): boolean {
    const { p } = this.k, held = this.plans.get(way.name)?.plan;
    if (!held || typeof held === "string") return false;
    this.plans.delete(way.name);
    let ok = true, why = "";
    const act = (a: Action) => {
      const no = ok && p.send(a).find((e) => e.type === "refused");
      if (no && no.type === "refused") ok = false, why = no.reason, p.note?.(`${way.name}: ${a.type === "mono" ? a.op : a.type} ${no.reason}`);
      return ok;
    }, send = (op: MonoOp) => act({ type: "mono", ...op });
    const before = new Set(p.s.mono?.stations.map((x) => x.id));
    // the ground may have changed since it was drawn: drawn again when it did
    const plan = this.drawn(stopsOf(way).slice(0, held.stations.length));
    if (typeof plan === "string") return false;
    plan.ops.forEach(send);
    if (ok) this.opened({ ...way, village: way.village?.village }, plan.stations, act);
    const laid = ok;
    if (ok) send({ op: "train", depot: plan.depot, wagons, line: p.s.mono!.lines.at(-1)!.id });
    // all stands but the train: it is bought later
    if (laid && !ok && why === "not_enough") {
      this.k.memory.line = { name: way.name, items: way.items, backs: way.backs, village: way.village?.village, ops: [], prices: [], done: 0, planned: [], got: [...plan.stations, plan.depot], before: [...before] };
      return true;
    }
    // half a line serves nothing: its price comes back
    if (!ok) this.undo(before);
    return ok;
  }

  /** What was taken back is erased as far as its price finds room; the rest later. */
  protected sweep(): void {
    const { memory } = this.k, { p } = this.k;
    let left = memory.left.filter((k) => p.s.mono?.track[k] && p.s.mono.track[k].station === undefined);
    for (let n = left.length; n && left.length; ) {
      if (p.send({ type: "mono", op: "erase", tiles: left.slice(0, n) }).some((e) => e.type === "refused")) n >>= 1;
      else left = left.slice(n), n = Math.min(n, left.length);
    }
    memory.left = left;
  }

  protected undo(before: Set<number>): void {
    const { p } = this.k, { mono } = p.s;
    if (!mono) return;
    const line = mono.lines.at(-1);
    if (line && !mono.trains.some((t) => t.line === line.id)) p.send({ type: "mono", op: "removeLine", id: line.id });
    const mine = mono.stations.filter((x) => !before.has(x.id)), joined = new Set<string>(), open = Object.keys(mono.track).filter((k) => mine.some((x) => x.id === mono.track[k].station));
    for (const k of open) {
      if (joined.has(k)) continue;
      joined.add(k);
      const [x, y] = k.split(",").map(Number);
      ESWN.forEach(([dx, dy], side) => mono.track[k].links & (1 << side) && open.push(`${x + dx},${y + dy}`));
    }
    const tiles = [...joined].filter((k) => mono.track[k] && mono.track[k].station === undefined);
    this.k.memory.left.push(...tiles);
    this.sweep();
    for (const x of mine) p.send({ type: "mono", op: "removeStation", id: x.id });
  }
}

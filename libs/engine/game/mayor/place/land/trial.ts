/** Does a quarter founded there grow? Tried with the generator of the game. */
import { Far } from "./far.ts";
import { key } from "./ground.ts";
import { setCells } from "../../../growing/parts.ts";
import { roomContext } from "../../../quarters/room.ts";
import type { Ctx } from "../../../ctx.ts";
import { bridgeLimit } from "../../../research/effects.ts";
import { bridgeCost } from "../../../roads/paths.ts";
import type { BuildDef, Placed, Point } from "../../../types.ts";
import { growsOf, merged, newGrow, unitsOf } from "../../../growing/lookup.ts";
import { digsOre, STALE, TRIALS, ANSWERS } from "../landConfig.ts";
import { growRoom } from "../../../growing/room.ts";
import { askOf, firstAsk, startAsk } from "../../../growing/land.ts";

export class Trial extends Far {
  /** `most`: the refused place where the quarter grew the largest, in units. */
  protected search: { failed: number; answers: number; best?: Point; most?: Point & { units: number }; stale?: number } = { failed: 0, answers: 0 };

  protected limit = { trials: TRIALS, answers: ANSWERS, more: 0 };

  /** By place: true, or the units the quarter stopped at. */
  protected tried = { stamp: "", of: new Map<string, true | number>() };

  /** Changes when a street or a building does. */
  protected ground = (): string => `${Object.keys(this.p.s.paths).length} ${this.stamp()}`;

  protected spent = (): boolean => this.search.failed >= this.limit.trials || this.search.answers >= this.limit.answers;

  /** Grows the quarter for nothing at `t`, piece by piece: does it reach its medium size? Past the limit of one search: no. */
  protected reachesMedium(def: BuildDef, t: Point): boolean {
    const stamp = this.ground(), k = `${def.id} ${t.x},${t.y}${this.lit ? " lit" : ""}`;
    if (this.tried.stamp !== stamp) this.tried = { stamp, of: new Map() };
    let got = this.tried.of.get(k);
    if (got === undefined) {
      this.grew = 0;
      if (!this.spent()) this.tried.of.set(k, got = this.grownThere(def, t) || this.grew);
      if (got !== true) this.search.failed++;
      if (got !== undefined) this.search.stale = got !== true && got <= (this.search.most?.units ?? 0) ? (this.search.stale ?? 0) + 1 : 0;
    }
    if (got === true) return true;
    this.search.best ??= { x: t.x, y: t.y };
    if ((got ?? 0) > (this.search.most?.units ?? 0)) this.search.most = { x: t.x, y: t.y, units: got! };
    // (the best so far will do as it is, `growSpot`: more trials would hardly find better)
    if ((this.search.stale ?? 0) >= STALE && !this.lit && !digsOre(def) && (this.search.most?.units ?? 0) >= def.grows!.sizes![0]) this.search.failed = this.limit.trials;
    return false;
  }

  /** The units of the last trial. */
  private grew = 0;

  protected grownThere(def: BuildDef, t: Point): boolean {
    const { p } = this, { s, rules, world: { view } } = p, target = def.grows!.sizes?.[1];
    if (!p.answer || !target) return true;
    this.search.answers++;
    const land = view.growLand!(s), start = this.startAt(def, t, land);
    if (!start.ok) return false;
    const { names, grown, closed, relief, gate } = start, id = s.nextId;
    const q = {
      id, build: def.id, x: t.x, y: t.y, r: 0, cells: [t], gift: { site: true, units: [] },
      grow: { ...newGrow((s.seed + id * 7919) >>> 0, land.level(t.x, t.y), 1), names, grown, closed, ...(relief?.some((n) => n) ? { relief } : {}), ...(gate !== undefined ? { gate } : {}) },
    } as unknown as Placed;
    setCells(q);
    // the land without the trial quarter: an ask reads the levels of the others and of the bare ground only, and working it out again at each step is dear
    const still = Object.assign(Object.create(view), { growLand: () => land });
    const g = growsOf(rules, q)!, kept = [...this.reserved()].map((k) => k.split(",").map(Number)).filter(([x, y]) => Math.abs(x - t.x) <= g.reach && Math.abs(y - t.y) <= g.reach).map(([x, y]) => `${x - t.x},${y - t.y}`);
    // (those a research still has to open need their ground as well)
    const opened = [...new Set([...s.unlocks, ...g.kinds.flatMap((k) => this.lit?.kinds.includes(k.id) && k.unlock ? [k.unlock] : [])])];
    let state = { ...s, unlocks: opened, placed: [...s.placed, q] };
    const units = () => q.grow!.done.reduce((n, u) => n + (g.kinds.find((k) => k.id === u.kind)?.way ? 0 : u.n), 0);
    const count = (kind: string) => q.grow!.done.reduce((n, u) => n + (u.kind === kind ? u.n : 0), 0);
    // the machines it is founded for come first, and the place is worth nothing without them
    const first = (k: { id: string }) => this.lit?.kinds.includes(k.id) && !count(k.id) ? 1 : 0;
    while (units() < target) {
      const ctx = roomContext(state, rules, q, view), room = growRoom(g, q.grow!.done, [], opened, target, ctx && { ...ctx, age: Math.max(ctx.age, 1), short: () => undefined });
      const list = room.next.map((n) => g.kinds.find((k) => k.id === n)!).filter((k) => !k.way && k.role !== "monument").sort((a, b) => first(b) - first(a) || (a.role ? 1 : 0) - (b.role ? 1 : 0) || count(a.id) - count(b.id));
      // nothing may be added for another reason than the ground
      if (!list.length) return true;
      let more = false;
      for (const kind of list) {
        // the limit of one search, not the ground: what has grown so far is trusted
        if (this.search.answers >= this.limit.answers) return true;
        q.grow!.order = { units: [{ kind: kind.id, n: 1 }], got: [] } as unknown as NonNullable<Placed["grow"]>["order"];
        const ask = askOf({ s: state, rules, view: still } as unknown as Ctx, q);
        this.search.answers++;
        const a = p.answer(def, { ...ask, blocked: [...ask.blocked, ...kept] });
        delete q.grow!.order;
        if ((!a.ok || !a.steps.length) && first(kind)) return false;
        if (!a.ok || !a.steps.length) continue;
        this.grew = units() + 1;
        Object.assign(q.grow!, { names: a.names, grown: a.grown, closed: a.closed, ...(a.relief ? { relief: a.relief } : {}) });
        q.grow!.done = merged([...unitsOf(q.grow!.done), kind.id]);
        setCells(q);
        state = { ...state, placed: [...s.placed, q] };
        more = true;
        break;
      }
      if (!more) return false;
    }
    return true;
  }

  /** Poles one of which must reach the next quarter (lever/power.ts), how far each reaches, and the machines it is founded for. */
  lit?: { poles: Point[]; radius: number; kinds: string[] };

  /** Does its start find its room there, with a way to the city? The path comes once it stands (`connect`). */
  protected stands(def: BuildDef, t: Point, outpost: boolean, held = this.held(), start = this.startOf(def, t, this.p.world.view.growLand!(this.p.s))): boolean {
    if (!start) return false;
    const mine = new Set([...held.cells, ...start.map((c) => key(c.x, c.y))]);
    if (outpost || this.road(this.around(start, mine), mine, held.boxes, false)) return true;
    if (!digsOre(def)) return false;
    // a deposit over the water: its bridge, when the rules allow one that long, else the research of it (`overWater`)
    const over = this.road(this.around(start, mine), mine, held.boxes, false, 1), { s, rules, world } = this.p;
    if (!over || over.filter((c) => world.water(c.x, c.y)).length > bridgeLimit(s, rules)) return false;
    this.overWater = true;
    return bridgeCost(s, rules) !== undefined;
  }

  /**
   * The mines of `item` a quarter founded at `t` would grow, `most` at most, by its generator: the way to a deposit may
   * be shut, and there may be no room for a second one.
   */
  protected reaches(def: BuildDef, t: Point, item: string, most = 1): number {
    const { p } = this, { s, rules, world: { view } } = p;
    const kind = p.quarters.digger(def, item);
    if (!p.answer || !kind) return most;
    const start = p.answer(def, startAsk(s, rules, view.growLand!(s), def.id, 0, [t])!);
    if (!start.ok) return 0;
    let n = 0, ask = firstAsk(s, rules, view, def.id, t, start, kind.id);
    for (; n < most; n++) {
      const a = p.answer(def, ask);
      if (!a.ok || !a.steps.length) break;
      ask = firstAsk(s, rules, view, def.id, t, a, kind.id);
    }
    return n;
  }
}

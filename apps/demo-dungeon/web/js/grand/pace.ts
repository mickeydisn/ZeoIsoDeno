/**
 * The pace of « La Grande Arène » (ARENAS.md 4): one game, no rounds, but not all at once. From the first second: what
 * stays (the things to take, the hidden guests, the look-outs, the vault, what helps) with one band of monsters and one
 * guard. The rest arrives one at a time, two kinds never in a row when it can be helped, the boss late. Everything comes
 * from the seed. Pure.
 */
import type { ActionId } from "../decks/types.ts";
import type { Look, What } from "../shared/guide.ts";
import type { Keeper } from "../stealth/watch.ts";
import type { Contest } from "./contest.ts";
import { aimOf, type GoalId, goalsOf } from "./goals.ts";
import type { Spot } from "./ground.ts";
import { arrives, up } from "./night.ts";

export type Arrives = "nest" | "home" | "order" | "fire" | "guard" | "boss";
/** Seconds: the first one; at least between two; one is led to what is new; before a fire that is announced begins. */
export const PACE = { first: 4, least: 6, shown: 4, lead: 4,
  /** Shares of the night: all is due by then; how late one may be, too much being open. Objectives open at once. */
  span: 0.6, late: 0.1, open: 3 };
const SAYS: Record<Arrives, string> = { nest: "Des monstres arrivent !", home: "Des villageois sortent pour la fête !", order: "Nouvelle commande : des colis à livrer !", fire: "Un feu se prépare !", guard: "Un garde arrive !", boss: "Le boss arrive !" };
const WHOSE: Record<Arrives, [ActionId, GoalId]> = { nest: ["dungeon", "nests"], home: ["feast", "guests"], order: ["haul", "orders"], fire: ["fire", "fires"], guard: ["mission", "loot"], boss: ["dungeon", "boss"] };

export interface Arrival {
  kind: Arrives;
  /** Brings it (`now`: at once, not announced): where it is; null: nothing is left of it. */
  open(now: boolean): Spot | null;
  done(): boolean;
}
/** What has just arrived, for the arrow. */
export interface Fresh extends Spot { id: GoalId; look: Look; says: string; z: number; what?: What; until: number }

/** One by one, the kind that has most left of it, not twice the same in a row; the boss after three quarters of them. */
export function order(all: readonly Arrival[], rng: () => number): Arrival[] {
  const kinds = [...new Set(all.map((a) => a.kind))].filter((k) => k !== "boss").map((kind) => ({ kind, rank: rng(), left: all.filter((a) => a.kind === kind) })).sort((a, b) => a.rank - b.rank);
  const total = kinds.map((k) => k.left.length), out: Arrival[] = [];
  let was: Arrives | null = null;
  for (;;) {
    const open = kinds.map((k, i) => ({ k, share: k.left.length / total[i] })).filter((o) => o.share > 0);
    if (!open.length) break;
    const other = open.filter((o) => o.k.kind !== was), of = (other.length ? other : open).reduce((a, b) => b.share > a.share ? b : a).k;
    out.push(of.left.shift()!), was = of.kind;
  }
  const boss = all.find((a) => a.kind === "boss");
  if (boss) out.splice(Math.ceil(out.length * 0.75), 0, boss);
  return out;
}

export class Pace {
  /** Still to come, in their order; those that came. */
  queue: Arrival[] = [];
  readonly came: Arrival[] = [];
  fresh: Fresh | null = null;
  /** All of them, as they were laid. */
  private readonly units: Arrival[];
  private readonly total: number;
  private readonly night: number;
  private last = 0;
  /** The band of the first second: it stays, and is not counted among what arrived. */
  private stays?: Arrival;

  /** Built once all is there: what is not for the first second is taken back. */
  constructor(private readonly c: Contest, rng: () => number) {
    const { night, watch, vault } = c;
    this.night = c.clock;
    const units = this.units = arrives(c);
    // one guard stays, the one with the key of the vault if there is one; the others come later
    const guards = watch.keepers.filter((k) => k.guard), stays: Keeper | undefined = vault?.keeper ?? guards[0];
    for (const k of guards) {
      if (k === stays) continue;
      watch.keepers.splice(watch.keepers.indexOf(k), 1);
      units.push({ kind: "guard", done: () => true, open: () => (watch.keepers.push(k), k) });
    }
    // one band is there from the start: that of the nest nearest to the gate
    const { start } = c.grand.made, far = (p: Spot) => Math.hypot(p.x - start.x, p.y - start.y);
    const first = night.nests.length ? night.nests.indexOf(night.nests.reduce((a, b) => far(b.at) < far(a.at) ? b : a)) : -1;
    const at = first < 0 ? undefined : units.filter((u) => u.kind === "nest")[first];
    if (at) at.open(true), this.came.push(at), this.stays = at;
    this.queue = order(units.filter((u) => u !== at), rng), this.total = this.queue.length;
  }

  /** Objectives that came and are still open. */
  get open(): number {
    return this.came.filter((a) => a.kind !== "guard" && a !== this.stays && !a.done()).length;
  }

  /** The next one comes: when what came is mostly done, else when it is due; never idle, never much at once. */
  step(): void {
    const { c, queue, total } = this, { time } = c;
    if (this.fresh && time >= this.fresh.until) this.fresh = null;
    if (!queue.length) return;
    const all = this.night * PACE.span, least = Math.min(PACE.least, all / total), i = total - queue.length;
    const due = PACE.first + i * Math.max(0, all - PACE.first) / Math.max(1, total - 1);
    if (time < PACE.first || time - this.last < (i ? least : 0)) return;
    const open = this.open, prev = this.came.findLast((a) => a.kind !== "guard" && a !== this.stays);
    if (!(open === 0 || open < PACE.open - 1 && (!prev || prev.done()) || time >= due && open < PACE.open || time >= due + this.night * PACE.late)) return;
    // (monsters are not added to monsters that fight: what else there is comes first; late, they come all the same)
    const busy = time < due + this.night * PACE.late && c.arena.beasts.some((b) => up(b) && b.state !== "rest");
    const fights = (a: Arrival) => a.kind === "nest" || a.kind === "boss";
    while (queue.length) {
      const k = busy ? queue.findIndex((a) => !fights(a)) : 0;
      if (k < 0) return;
      const next = queue.splice(k, 1)[0], at = next.open(false);
      if (!at) continue;
      this.came.push(next), this.last = time;
      const [game, id] = WHOSE[next.kind], vault = id === "loot" && !c.awake.mission;
      this.fresh = { id, look: vault ? "vault" : game, says: SAYS[next.kind].replace(" !", "."), x: at.x, y: at.y, z: c.ground(at.x, at.y), ...(next.kind === "boss" && { what: "boss" as const }), until: time + PACE.shown };
      c.news = SAYS[next.kind], c.events.push("arrive");
      return;
    }
  }

  /** All of them at once, as they were laid (for the tests of one rule). */
  all(): void {
    for (const u of this.units) if (!this.came.includes(u) && u.open(true)) this.came.push(u);
    this.queue = [], this.fresh = null;
    this.c.goals = goalsOf(this.c), this.c.aim = aimOf(this.c, this.c.goals);
  }
}
/** Whether a band was beaten once, or its nest is no more. */
export const beaten = (n: { cleansed: boolean; gone: boolean; came: number; beasts: Parameters<typeof up>[0][] }): boolean => n.cleansed || n.gone || n.came > 0 && !n.beasts.some(up);

/**
 * Where the pieces are, and how they move: what lies in the workshops is not yet at hand, it comes at the pace of the
 * carriers. The mayor counts what was really carried lately, over an eighth and a quarter of a day.
 */
import { carryOf, speedOf } from "../../research/effects.ts";
import type { GameEvent, GameState } from "../../types.ts";
import type { Hands } from "../act/hands.ts";

/** The two spans, as shares of a day. */
export const EIGHTH = 1 / 8, QUARTER = 1 / 4;
/** Marks kept in an eighth of a day. */
const MARKS = 6;

/** Pieces put down: in a reserve, in a workshop, on a site. `out`: taken there by carriers, so out of a workshop or a reserve. */
interface Moves {
  store: number;
  shop: number;
  site: number;
  out: number;
}

/** What went from one quarter to another. */
export interface Leg {
  from: number;
  to: number;
  items: Map<string, number>;
  /** Loads put down: what the walks cost, however full the hands. */
  trips: number;
}

/** Seconds a load takes beside the walk; what a carrier walks for a load, in lengths of its way; the share of its day it carries. */
const HANDLE = 8, WAYS = 1.7, AWAKE = 0.6;
/** The share of what a carrier can hold that a load counts for at least: small loads are no reason for more carriers. */
const LOADED = 0.5;

export class Hauls {
  private marks: { at: number; by: Map<string, Moves>; legs: Map<string, Leg> }[] = [];
  /** Where each carrier took its load. */
  private took = new Map<number, number>();
  private since?: number;

  constructor(private p: Hands) {}

  private span = (part: number) => part * this.p.rules.settings.dayMinutes * 60;

  look(s: GameState, events: GameEvent[]): void {
    this.since ??= s.time;
    const step = this.span(EIGHTH) / MARKS;
    if (!this.marks.length || s.time - this.marks.at(-1)!.at >= step) {
      this.marks.push({ at: s.time, by: new Map(), legs: new Map() });
      while (s.time - this.marks[0].at > this.span(QUARTER)) this.marks.shift();
    }
    const { by, legs } = this.marks.at(-1)!, quarter = (id?: number | null) => id == null ? undefined : this.p.at(id)?.part?.of ?? id;
    for (const e of events) {
      if (e.type !== "delivered" && e.type !== "stored" && e.type !== "fed") continue;
      const from = quarter(this.took.get(e.id)), to = quarter(e.type === "fed" ? e.workshop : e.depot);
      if (from === undefined || to === undefined) continue;
      const k = `${from}>${to}`, leg = legs.get(k) ?? legs.set(k, { from, to, items: new Map(), trips: 0 }).get(k)!;
      leg.trips++;
      leg.items.set(e.item, (leg.items.get(e.item) ?? 0) + e.n);
    }
    for (const z of s.citizens) {
      const at = z.trip ? z.trip.source ?? z.trip.work : z.carry ? z.job : null;
      if (at != null) this.took.set(z.id, at);
    }
    for (const e of events) {
      if (e.type !== "delivered" && e.type !== "stored" && e.type !== "fed" && e.type !== "hauled") continue;
      let x = by.get(e.item);
      if (!x) by.set(e.item, x = { store: 0, shop: 0, site: 0, out: 0 });
      // (a load for a site is told twice: when it is taken and when it is put down)
      x[e.type === "fed" ? "shop" : e.type === "hauled" ? "site" : "store"] += e.type === "hauled" ? e.n / 2 : e.n;
      if (e.type === "stored" || e.type === "fed") x.out += e.n;
    }
  }

  /** The carriers a leg takes, by its flow and its distance: its loads a minute, by the time each one walks. A train there spares them all. */
  hands(leg: Leg): number {
    const { p } = this, a = p.at(leg.from), b = p.at(leg.to);
    if (!a || !b) return 0;
    const tiles = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
    const loads = Math.min(leg.trips, [...leg.items.values()].reduce((n, x) => n + x, 0) / (LOADED * carryOf(p.s, p.rules)));
    return loads * (WAYS * tiles / speedOf(p.s, p.rules) + HANDLE) / 60 / AWAKE;
  }

  /** The carriers the city needs for what it moves now, by the flow and the distance; undefined: not watched long enough. */
  needed(): number | undefined {
    const legs = this.legs();
    return legs.length ? legs.reduce((n, l) => n + this.hands(l), 0) : undefined;
  }

  /** What went from a quarter to another (or stayed in it) in this last quarter of a day, in pieces and loads a minute; none: not watched that long. */
  legs(): Leg[] {
    const from = this.p.s.time - this.span(QUARTER) * 0.8, out = new Map<string, Leg>();
    if (this.since === undefined || this.since > from) return [];
    const minutes = (this.p.s.time - this.marks[0].at) / 60;
    for (const m of this.marks) {
      for (const [k, leg] of m.legs) {
        const sum = out.get(k) ?? out.set(k, { ...leg, items: new Map(), trips: 0 }).get(k)!;
        sum.trips += leg.trips / minutes;
        for (const [id, n] of leg.items) sum.items.set(id, (sum.items.get(id) ?? 0) + n / minutes);
      }
    }
    return [...out.values()];
  }

  /** Pieces of `item` carried in this last part of a day; undefined: not watched that long. */
  moved(item: string, part = EIGHTH, what: keyof Moves | "all" = "all"): number | undefined {
    const now = this.p.s.time, from = now - this.span(part);
    if (this.since === undefined || this.since > from) return undefined;
    let n = 0;
    for (const m of this.marks) {
      const x = m.at >= from ? m.by.get(item) : undefined;
      if (x) n += what === "all" ? x.store + x.shop + x.site : x[what];
    }
    return n;
  }

  /** What lies at those who made it: in the workshops, and on the heaps of the by-products. */
  lying = (item: string): number => this.p.shelved(item) + this.p.heaped(item);

  /** What can be counted on soon: the bag, the reserves, and of what lies in the workshops no more than the carriers took lately. */
  ready(item: string): number {
    const lies = this.lying(item);
    return this.p.held(item) + this.p.stored(item) + (lies ? Math.min(lies, this.moved(item, QUARTER, "out") ?? lies) : 0);
  }

  /** From 0 to 1: how far the carriers are behind for `item` (more lies in the workshops than they took in an eighth of a day). */
  jam(item: string): number {
    const lies = this.lying(item), took = this.moved(item, EIGHTH, "out");
    return !lies || took === undefined ? 0 : lies / (lies + took);
  }
}

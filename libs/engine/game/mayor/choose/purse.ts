/**
 * What the city can spend in one round: what it holds, less what is owed to the orders in hand and what it saves for.
 * The first wishes that lack something are saved for, from one round to the next.
 */
import type { Stack } from "../../types.ts";
import type { Knowledge } from "../know/knowledge.ts";
import { HABITS } from "../know/habits.ts";
import { stageWaits } from "../know/stage.ts";


export class Purse {
  private owed: Map<string, number>;
  /** What the first wishes lack: nothing of it goes to the next ones. */
  private short = new Set<string>();
  private still = new Set<string>();

  /** `reserve`: kept for a line of trains (know/reserve.ts). */
  constructor(private k: Knowledge, private reserve: Stack[] = []) {
    this.owed = k.p.quarters.owed();
    // the stage of the great work is an order in hand too: it is paid only once all of it lies there together
    this.owe(stageWaits(k));
  }

  /** This much is spent, or promised. */
  owe(cost: Stack[]): void {
    for (const c of cost) this.owed.set(c.id, (this.owed.get(c.id) ?? 0) + c.n);
  }

  /** Nothing of what this price lacks goes to the wishes that come after. */
  shut(cost: Stack[]): void {
    for (const c of cost) if (this.k.p.lacks([c])) this.short.add(c.id);
  }

  /** What the city saves for others than `key`: a wish worth much more may still take from it. */
  private saved = (key: string, worth: number): Stack[] => [...this.k.memory.savings].flatMap(([k, s]) => k !== key && worth < s.worth * HABITS.choose.kept ? s.cost : []);

  /** What lacks for this price, beside `kept`. */
  private beside(cost: Stack[], kept: Stack[], but?: Set<string>): string | null {
    const { p } = this.k, sum = new Map<string, number>();
    for (const c of kept) sum.set(c.id, (sum.get(c.id) ?? 0) + c.n);
    return p.lacks([...[...sum].map(([id, n]) => ({ id, n: Math.min(n, p.have(id)) })), ...cost], but);
  }

  /**
   * What lacks to pay this. `founds`: it founds the trade another wish waits for, and may take from all; `mine`: the
   * quest in hand and what the city saves for come before the orders in hand; `vital`: it may take from the reserve; `first`: nothing is kept from it.
   */
  lacks(cost: Stack[], key: string, worth: number, how: { founds: boolean; mine: boolean; vital?: boolean; first?: boolean }): string | null {
    if (how.first) return this.k.p.lacks(cost);
    if (how.founds) return this.k.p.lacks(cost, this.short);
    const saved = [...this.saved(key, worth), ...how.vital ? [] : this.reserve];
    return how.mine ? this.beside(cost, saved) : this.beside(cost, [...[...this.owed].map(([id, n]) => ({ id, n })), ...saved], this.short);
  }

  /** The city saves for this one, if it is among the first. */
  save(key: string, why: string, worth: number, cost: Stack[]): void {
    if (this.still.size >= HABITS.choose.saved || this.still.has(key)) return;
    this.still.add(key);
    this.k.memory.savings.set(key, { why, worth, cost });
  }

  /** The round is over: what it did not save for again is let go. */
  close(): void {
    const { savings } = this.k.memory;
    for (const key of [...savings.keys()]) if (!this.still.has(key)) savings.delete(key);
  }
}

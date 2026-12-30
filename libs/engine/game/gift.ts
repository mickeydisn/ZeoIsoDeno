/** What a building was given for nothing (`Placed.gift`, by the mayor): it gives nothing back for it. Pure. */
import { growCost } from "./growLookup.ts";
import type { GrowsDef } from "./growTypes.ts";
import type { Placed, Stack } from "./types.ts";

export interface Gift {
  /** The building itself was free. */
  site?: true;
  /** The mayor looked at its way in once it had grown. */
  seen?: true;
  /** Its units that were free. */
  units: { kind: string; n: number }[];
}

/** `cost` without the price of the free units. */
export function lessGift(g: GrowsDef, gift: Gift | undefined, cost: Stack[]): Stack[] {
  if (!gift?.units.length) return cost;
  const free = growCost(g, gift.units);
  return cost.map((s) => ({ id: s.id, n: s.n - (free.find((x) => x.id === s.id)?.n ?? 0) })).filter((s) => s.n > 0);
}

/** The gift once these units are gone: the free ones leave first. */
export function giftWithout(gift: Gift, gone: readonly string[]): Gift {
  return { ...gift, units: gift.units.map((u) => ({ kind: u.kind, n: u.n - gone.filter((k) => k === u.kind).length })).filter((u) => u.n > 0) };
}

export function giftOf(v: unknown): { gift?: Gift } {
  const e = v as Partial<Gift> | undefined, units = Array.isArray(e?.units) ? e.units.filter((u) => typeof u?.kind === "string" && Number.isInteger(u.n) && u.n > 0).map(({ kind, n }) => ({ kind, n })) : [];
  return e && typeof e === "object" && (e.site === true || units.length) ? { gift: { ...(e.site === true ? { site: true } : {}), ...(e.seen === true ? { seen: true } : {}), units } } : {};
}

/** One more unit that nobody paid. */
export function addGift(p: Placed, kind: string): void {
  const units = p.gift?.units ?? [], n = units.find((u) => u.kind === kind)?.n ?? 0;
  p.gift = { ...p.gift, units: [...units.filter((u) => u.kind !== kind), { kind, n: n + 1 }] };
}

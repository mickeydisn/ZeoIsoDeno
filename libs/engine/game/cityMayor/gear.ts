/** The mayor equips the carriers of a storage when the reserves pay it easily (../carriers/carrierGear.ts). */
import { carrierOffer, carrierWish, equipCarriers } from "../carriers/carrierGear.ts";
import type { Ctx } from "../ctx.ts";

/** Seconds between two looks. */
const LOOK = 60;

export function stepMayorGear(c: Ctx, dt: number): void {
  if (Math.floor(c.s.time / LOOK) === Math.floor((c.s.time - dt) / LOOK)) return;
  const p = carrierWish(c.s, c.rules);
  if (p) equipCarriers(c, p, carrierOffer(c.s, c.rules, p)!);
}

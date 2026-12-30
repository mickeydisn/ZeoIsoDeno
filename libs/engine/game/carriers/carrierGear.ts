/**
 * The equipment of the carriers of a storage: levels 0 to 3 kept on the quarter (`Placed.equip`), never above the
 * level of the storage, each adding its share to what its carriers take (`settings.carriers`).
 */
import { Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { count } from "../goods/inventory.ts";
import { builtOf } from "../kinds.ts";
import { levelOf } from "../sites/levels.ts";
import { amountIn } from "../goods/piles.ts";
import { orderRise } from "../sites/rise.ts";
import { buildOf } from "../rules/lookup.ts";
import type { GameState, Placed, Rules, Stack, Why } from "../types.ts";

export interface CarrierOffer {
  level: number;
  next: { level: number; name: string; load: number; cost: Stack[] };
  /** Why it cannot be ordered now, or null. */
  why: Why | null;
}

/** The next equipment of the storage `p`; undefined when it has no carriers, no more equipment, or the rules none. */
export function carrierOffer(s: GameState, rules: Rules, p: Placed): CarrierOffer | undefined {
  const level = p.equip ?? 0, g = rules.settings.carriers?.[level];
  if (!g || !p.built || !buildOf(rules, p.build)?.grows) return undefined;
  if (!builtOf(s, rules, "relay").some((q) => q.part?.of === p.id)) return undefined;
  const why: Why | null = p.rise ? { code: "rise_busy" } : levelOf(p) < level + 1 ? { code: "carriers_level", vars: { n: level + 1 } } : null;
  return { level, next: { level: level + 1, ...g }, why };
}

/** Orders the next equipment of the storage: the bag pays what it can, the rest is brought (rise.ts). */
export function equipCarriers(c: Ctx, p: Placed, offer: CarrierOffer): void {
  if (offer.why) throw new Refusal(offer.why.code, offer.why.vars);
  orderRise(c, p, { kind: "equip", level: offer.next.level }, offer.next.cost);
}

/** The storage a mayor would equip now: one whose equipment the bag and the reserves pay twice over. */
export function carrierWish(s: GameState, rules: Rules): Placed | undefined {
  if (!rules.settings.carriers) return undefined;
  const depots = builtOf(s, rules, "depot");
  const have = (id: string) => count(s.inventory, id) + amountIn(depots, id);
  return s.placed.find((p) => {
    const offer = carrierOffer(s, rules, p);
    return offer && !offer.why && offer.next.cost.every((x) => have(x.id) >= x.n * 2);
  });
}

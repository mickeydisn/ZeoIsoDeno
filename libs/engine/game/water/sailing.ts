/**
 * The player aboard: a boat is taken from a shore (built once, then kept), sailed, and left on any
 * shore. A later boat is faster and its hold makes the bag bigger while aboard.
 */
import { nameOf } from "../rules/lookup.ts";
import { lacking, spend } from "../goods/stock.ts";
import { resize } from "../goods/inventory.ts";
import type { Ctx } from "../ctx.ts";
import type { GameState, Rules, Stack, Why } from "../types.ts";

export interface Craft {
  id: "radeau" | "pirogue" | "barque_peche" | "voilier";
  name: string;
  /** The age from which it can be built. */
  age: number;
  /** Speed on water, as a share of the walking speed. */
  pace: number;
  /** Bag slots its hold adds. */
  hold: number;
  /** Paid once, the first time. */
  cost: Stack[];
}

export const CRAFTS: Craft[] = [
  { id: "radeau", name: "Radeau", age: 1, pace: 0.6, hold: 0, cost: [{ id: "wood", n: 10 }] },
  { id: "pirogue", name: "Pirogue", age: 2, pace: 0.85, hold: 2, cost: [{ id: "wood", n: 16 }] },
  { id: "barque_peche", name: "Barque", age: 3, pace: 1.15, hold: 4, cost: [{ id: "wood", n: 24 }, { id: "rope", n: 4 }] },
  { id: "voilier", name: "Voilier", age: 5, pace: 1.5, hold: 8, cost: [{ id: "wood", n: 60 }, { id: "rope", n: 12 }] },
];

/** How close the water (to board) or the shore (to land) must be, in tiles. */
export const SHORE_REACH = 2;

export interface Sailing {
  /** The boat the player is in, or null on foot. */
  aboard: Craft["id"] | null;
  /** The boats already built. */
  owned: Craft["id"][];
}

export const craftOf = (id: string | null | undefined): Craft | undefined => CRAFTS.find((c) => c.id === id);

/** The boats of a save: unknown ones are forgotten. */
export function cleanSail(r: { aboard?: unknown; owned?: unknown }): Sailing {
  const owned = CRAFTS.filter((c) => Array.isArray(r.owned) && r.owned.includes(c.id)).map((c) => c.id);
  return { aboard: owned.find((id) => id === r.aboard) ?? null, owned };
}

/** The tiles round the player. */
const around = (s: GameState) => {
  const x = Math.round(s.player?.x ?? 0), y = Math.round(s.player?.y ?? 0), n = 2 * SHORE_REACH + 1;
  return Array.from({ length: n * n }, (_, i) => ({ x: x - SHORE_REACH + i % n, y: y - SHORE_REACH + Math.floor(i / n) }));
};

/** A shipyard builds the boats at half price. */
const priced = (s: GameState, cost: Stack[]) => s.placed.some((p) => p.built && p.build === "shipyard") ? cost.map((st) => ({ id: st.id, n: Math.ceil(st.n / 2) })) : cost;

/** The best boat the player owns or can pay for now, with what to pay. */
function pick(c: Ctx): { craft: Craft; cost: Stack[] } | { craft: Craft; missing: { id: string; need: number; have: number } } {
  const { s, rules } = c, known = (st: Stack) => rules.items.some((i) => i.id === st.id);
  const allowed = CRAFTS.filter((k) => k.age <= s.age).reverse();
  for (const craft of allowed) {
    if (s.sail?.owned.includes(craft.id)) return { craft, cost: [] };
    const cost = priced(s, craft.cost.filter(known));
    if (!lacking(c, cost)) return { craft, cost };
  }
  // nothing to pay with: say what the simplest one wants
  const craft = allowed[allowed.length - 1] ?? CRAFTS[0];
  return { craft, missing: lacking(c, priced(s, craft.cost.filter(known)))! };
}

export function embark(c: Ctx): Why | null {
  const { s, rules } = c;
  if (s.sail?.aboard) return { code: "unknown" };
  const water = c.view?.navigable ?? c.view?.water;
  if (!s.player || !water || !water(around(s)).length) return { code: "need_water", vars: { build: "Le bateau" } };
  const got = pick(c);
  if ("missing" in got) return { code: "not_enough", vars: { item: nameOf(rules, got.missing.id), need: got.missing.need, have: got.missing.have } };
  spend(c, got.cost);
  const owned = s.sail?.owned ?? [];
  s.sail = { aboard: got.craft.id, owned: owned.includes(got.craft.id) ? owned : [...owned, got.craft.id] };
  s.inventory = resize(s.inventory, s.inventory.size + got.craft.hold);
  return null;
}

/** The bag on foot: what the research gave. */
const bagOnFoot = (s: GameState, rules: Rules) =>
  Math.max(rules.settings.bagSize, ...rules.unlocks.filter((u) => s.unlocks.includes(u.id)).map((u) => u.effects?.bag ?? 0));

export function land(c: Ctx): Why | null {
  const { s, rules } = c, craft = craftOf(s.sail?.aboard);
  if (!craft) return { code: "unknown" };
  const water = c.view?.navigable ?? c.view?.water;
  const tiles = around(s);
  // a shore: some tile round the player is not water
  if (water && water(tiles).length === tiles.length) return { code: "unknown" };
  s.sail = { ...s.sail!, aboard: null };
  // what no longer fits stays in its slots until it is used
  s.inventory = resize(s.inventory, Math.max(bagOnFoot(s, rules), s.inventory.size - craft.hold));
  return null;
}

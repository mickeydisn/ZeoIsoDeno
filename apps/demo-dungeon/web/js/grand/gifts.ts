/**
 * What helps the hero in « La Grande Arène » (ARENAS.md 4): hearts, weapons and boosts that lie at the blocks, as in the
 * courts of a dungeon, and what the games that are no fight give for each thing done there. Pure.
 */
import { type Arm, type Boost, BOOSTS } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { FOLK } from "../beasts/catalog.ts";
import { ARMS, CARE } from "../beasts/hero.ts";
import { BOOST_NAMES, boostName } from "../beasts/names.ts";
import { PARTY } from "../feast/parade.ts";
import type { Contest } from "./contest.ts";
import { type Block, effect, type Grand, type Spot } from "./ground.ts";
import { about, type At, spread } from "./plan.ts";

/** One lies there from the start: a weapon is kept until another is taken, the rest lasts as in a dungeon. */
export interface Present extends At { boost: Boost }
/** What was just won, for the page: a sign, a colour, a word. */
export interface Gain { boost: Boost | "whole" | "water" | "time"; says: string }

/** Guests for one more piece of life; how much that is, how much it mends, the most life there can be. */
const MORE_LIFE = 15, MENDS = 40, MOST_LIFE = 175;
/** Seconds the shield of a fire put out lasts, and the run of an order where nothing is fought. */
const SHIELDS = 40, RUNS = 40;
/** Tiles between two gifts, and from the hero to a weapon that is made for it. */
const APART = 3;
export const COLORS: Record<Gain["boost"], string> = { ...BOOSTS, whole: BOOSTS.life, water: "#8fd8ff", time: "#ffc94a" };

/** The weapons of an arena, those of its dungeon first: they lie there; the others are made by the orders. */
export function armsOf(g: Grand, seed: number): Arm[] {
  const own = FOLK[g.dungeon.id].arms, rng = subRng(seed, "grand arms");
  return [...own, ...ARMS.filter((a) => !own.includes(a)).map((a) => ({ a, r: rng() })).sort((x, y) => x.r - y.r).map((o) => o.a)];
}

export function presentsOf(g: Grand, seed: number, rng: () => number): Present[] {
  const { limits } = g, { start } = g.made, out: Present[] = [], far = (b: Block) => Math.hypot(b.door.x - start.x, b.door.y - start.y);
  const is = (b: Block, ...ids: Parameters<typeof effect>[1][]) => ids.some((id) => effect(b, id)), calm = g.blocks.filter((b) => !is(b, "spawn", "boss"));
  const lay = (block: Block, boost: Boost) => {
    const at = about(g, block.door, 3).find((p) => out.every((o) => Math.hypot(o.x - p.x, o.y - p.y) > APART));
    if (at) out.push({ block, boost, ...at });
  };
  const some = (all: Block[], most: number) => spread(all.map((block) => ({ block, n: 1 })), most, rng).map((o) => o.block);
  const rests = calm.filter((b) => is(b, "heals"));
  for (const b of some(rests.length ? rests : calm, limits.hearts)) lay(b, "life");
  for (const b of some(calm.filter((b) => ["speed", "strength"].includes(effect(b, "helps")?.what ?? "")), limits.charms)) lay(b, effect(b, "helps")!.what === "speed" ? "speed" : "damage");
  if (g.decks.dungeon) {
    // the first weapon is near the gate, the others at the stores and the workshops
    const arms = armsOf(g, seed), first = calm.toSorted((a, b) => far(a) - far(b))[0], shops = calm.filter((b) => b !== first && is(b, "keeps", "makes", "guard"));
    if (first) [first, ...some(shops.length ? shops : calm.filter((b) => b !== first), limits.arms - 1)].forEach((b, i) => lay(b, arms[i % 2]));
  }
  return out;
}

/** They come out of the ground at the first seconds. */
export function lays(c: Contest): void {
  c.arena.gifts = c.presents.map(({ boost, x, y, block }) => ({ boost, x, y, z: c.ground(x, y), away: 0.2, lot: block.lot, ...(ARMS.includes(boost as Arm) ? { lasts: Infinity } : {}) }));
}
export function gains(c: Contest, boost: Gain["boost"], says: string): void {
  c.gains.push({ boost, says }), c.events.push("gift");
}

/** What a game that is no fight gives, as it is said on the page. */
export const GIVES: Record<"fires" | "orders" | "guests", { sign: string; says: string; boost: Gain["boost"] }> = {
  fires: { sign: "shield", says: "un bouclier par feu éteint", boost: "armor" },
  orders: { sign: "sword", says: "une nouvelle arme par commande", boost: "damage" },
  guests: { sign: "heart", says: `plus de vie tous les ${PARTY} invités`, boost: "life" },
};
/** A thing of these games is done: the hero is helped for it. */
export function rewards(c: Contest, what: "fire" | "order" | "guest", at: Spot): void {
  const own = c.arena.hero;
  if (what === "fire") own.give("armor", SHIELDS), gains(c, "armor", `${BOOST_NAMES.armor} !`);
  else if (what === "order") {
    if (!c.awake.dungeon) return own.give("speed", RUNS), gains(c, "speed", "Vitesse !");
    // (made for who brought it: beside it, to be taken or left)
    const boost = c.arms[(2 + c.made++) % c.arms.length], spots = about(c.grand, at, 4), off = (p: Spot, q: Spot) => Math.hypot(p.x - q.x, p.y - q.y);
    const to = spots.find((p) => off(p, c.hero) > 2 && c.arena.gifts.every((g) => off(p, g) > 2)) ?? spots[0] ?? at;
    c.arena.gifts.push({ boost, x: to.x, y: to.y, z: c.ground(to.x, to.y), away: 0.1, lasts: Infinity, once: true });
    gains(c, boost, `Arme prête : ${boostName(boost, c.grand.dungeon.id)}`);
  } else {
    for (; c.parties < Math.floor(c.parade.guests / PARTY); c.parties++) {
      own.whole = Math.min(MOST_LIFE, own.whole + MORE_LIFE), own.heal(MENDS), gains(c, "whole", "Vie en plus !");
    }
  }
}
/** The cart of sweets of a feast: a heart, a shield, speed, by turns. */
export function bought(c: Contest, at: Spot): void {
  const what = (["life", "armor", "speed"] as const)[c.bought++ % 3], own = c.arena.hero;
  own.give(what, what === "life" ? 0 : what === "armor" ? SHIELDS : RUNS);
  gains(c, what, what === "life" ? `+${CARE} vie` : `${boostName(what, c.grand.dungeon.id)} !`), c.did("feast", "extra", at, 50);
}
/** What the hero just took from the ground. */
export function takes(c: Contest): void {
  const { got } = c.arena;
  if (got) gains(c, got, got === "life" ? `+${CARE} vie` : `${boostName(got, c.grand.dungeon.id)} !`);
}

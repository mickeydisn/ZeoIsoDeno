/**
 * What helps the hero in « La Grande Arène » (ARENAS.md 4): hearts, weapons and boosts that lie at the blocks, as in the
 * courts of a dungeon, and what the games that are no fight give for each thing done there. Pure.
 */
import { type Arm, type Boost, BOOSTS } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import { FOLK } from "../beasts/catalog.ts";
import { ARMS, CARE } from "../beasts/hero.ts";
import { BOOST_NAMES, boostName } from "../beasts/names.ts";
import { PARTY } from "../feast/parade.ts";
import type { Seen } from "../items/view.ts";
import type { Contest } from "./contest.ts";
import { type Block, effect, type Grand, type Spot } from "./ground.ts";
import { about, type At, spread } from "./plan.ts";

/** One lies there from the start: a weapon is kept until another is taken, the rest lasts as in a dungeon. */
export interface Present extends At { boost: Boost }
/** What was just won, for the page: a sign, a colour, a word; `item`: a thing of the games, shown as everywhere. */
export interface Gain { boost: Boost | "whole" | "water" | "time" | "thing"; says: string; item?: Seen }

/** Guests for one more piece of life; how much that is, how much it mends, the most life there can be. */
const MORE_LIFE = 15, MENDS = 40, MOST_LIFE = 175;
/** Seconds the shield of a fire put out lasts, and the run of an order where nothing is fought. */
const SHIELDS = 40, RUNS = 40;
/** Tiles between two gifts, and from the hero to a weapon that is made for it. */
const APART = 3;
export const COLORS: Record<Gain["boost"], string> = { ...BOOSTS, whole: BOOSTS.life, water: "#8fd8ff", time: "#ffc94a", thing: "#7dff9a" };

/** The name of a boost there: the ward of the dungeon of the arena has its own; with no dungeon, « Bouclier ». */
export const nameOf = (c: Contest, boost: Boost): string => boost === "armor" && !c.awake.dungeon ? BOOST_NAMES.armor : boostName(boost, c.grand.dungeon.id);
/** The thing of the games a boost is, to be shown as everywhere; none: it is the arena's alone. */
function thingOf(c: Contest, boost: Boost): Seen | undefined {
  if (boost === "life" || boost === "damage") return;
  const name = nameOf(c, boost), line = BOOST_NAMES[boost], found = c.grand.things.find((t) => t.item.name === (boost === "armor" || boost === "speed" ? name : line))?.item;
  return found && { kind: found.kind, name, says: found.says };
}

/** The block of the building that carries it; none: it does not stand. */
const carrier = (g: Grand, name: string) => g.things.find((t) => t.item.name === name)?.block;
/**
 * The weapons of an arena: those whose building stands, of all its dungeon decks; two of them at least, the dungeon's own if
 * too few stand. They lie there, and the orders make the same ones.
 */
export function armsOf(g: Grand): Arm[] {
  const own = FOLK[g.dungeon.id].arms, built = ARMS.filter((a) => carrier(g, BOOST_NAMES[a])).sort((a, b) => Number(own.includes(b)) - Number(own.includes(a)));
  return built.length > 1 ? built : [...new Set([...built, ...own])];
}

export function presentsOf(g: Grand, rng: () => number): Present[] {
  const { limits } = g, { start } = g.made, out: Present[] = [], far = (b: Block) => Math.hypot(b.door.x - start.x, b.door.y - start.y);
  const is = (b: Block, ...ids: Parameters<typeof effect>[1][]) => ids.some((id) => effect(b, id)), calm = g.blocks.filter((b) => !is(b, "spawn", "boss"));
  const lay = (block: Block, boost: Boost) => {
    const at = about(g, block.door, 3).find((p) => out.every((o) => Math.hypot(o.x - p.x, o.y - p.y) > APART));
    if (at) out.push({ block, boost, ...at });
  };
  const some = (all: Block[], most: number) => spread(all.map((block) => ({ block, n: 1 })), most, rng).map((o) => o.block);
  const rests = calm.filter((b) => is(b, "heals"));
  for (const b of some(rests.length ? rests : calm, limits.hearts)) lay(b, "life");
  // its ward, at the building that carries it: one of the charms, before those of strength
  const ward = g.decks.dungeon ? carrier(g, FOLK[g.dungeon.id].ward.name) : undefined;
  if (ward) lay(ward, "armor");
  for (const b of some(calm.filter((b) => effect(b, "helps")?.what === "strength"), limits.charms - (ward ? 1 : 0))) lay(b, "damage");
  if (g.decks.dungeon) {
    // each weapon at the building that carries it; one whose building does not stand (so that there is a first one) near the gate
    const first = calm.toSorted((a, b) => far(a) - far(b))[0];
    for (const arm of armsOf(g).slice(0, limits.arms)) {
      const at = carrier(g, BOOST_NAMES[arm]) ?? first;
      if (at) lay(at, arm);
    }
  }
  return out;
}

/** They come out of the ground at the first seconds. */
export function lays(c: Contest): void {
  c.arena.gifts = c.presents.map(({ boost, x, y, block }) => ({ boost, x, y, z: c.ground(x, y), away: 0.2, lot: block.lot, ...(ARMS.includes(boost as Arm) ? { lasts: Infinity } : {}) }));
}
export function gains(c: Contest, boost: Gain["boost"], says: string, item?: Seen): void {
  c.gains.push({ boost, says, ...(item && { item }) }), c.events.push("gift");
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
  if (what === "fire") own.give("armor", SHIELDS), gains(c, "armor", `${nameOf(c, "armor")} !`);
  else if (what === "order") {
    if (!c.awake.dungeon) return own.give("speed", RUNS), gains(c, "speed", `${BOOST_NAMES.speed} !`);
    // (made for who brought it: beside it, to be taken or left)
    const boost = c.arms[(2 + c.made++) % c.arms.length], spots = about(c.grand, at, 4), off = (p: Spot, q: Spot) => Math.hypot(p.x - q.x, p.y - q.y);
    const to = spots.find((p) => off(p, c.hero) > 2 && c.arena.gifts.every((g) => off(p, g) > 2)) ?? spots[0] ?? at;
    c.arena.gifts.push({ boost, x: to.x, y: to.y, z: c.ground(to.x, to.y), away: 0.1, lasts: Infinity, once: true });
    gains(c, boost, `Arme prête : ${nameOf(c, boost)}`);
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
  gains(c, what, what === "life" ? `+${CARE} vie` : `${nameOf(c, what)} !`), c.did("feast", "extra", at, 50);
}
/** What the hero just took from the ground. */
export function takes(c: Contest): void {
  const { got } = c.arena;
  if (got) gains(c, got, got === "life" ? `+${CARE} vie` : `${nameOf(c, got)} !`, thingOf(c, got));
}

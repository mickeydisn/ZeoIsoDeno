/**
 * The things of the fire, feast, mission and delivery decks in « La Grande Arène »: each lies at a building that carries it and
 * stands, and is picked up and used by the class of its own game (blaze, parade, watch, round). Nothing else of them lies. Pure.
 */
import { type GiftId as TreatId, GIFTS as TREATS } from "../feast/parade.ts";
import type { Gift } from "../fire/blazeRules.ts";
import { type GiftId, giftName, GIFTS } from "../fire/gifts.ts";
import { DECKS } from "../decks/decks.ts";
import type { ActionId } from "../decks/types.ts";
import type { Seen } from "../items/view.ts";
import { BOOTS, type FindId, FINDS, SAND } from "../shared/finds.ts";
import type { Contest } from "./contest.ts";
import { gains } from "./gifts.ts";
import type { Block, Grand, Spot } from "./ground.ts";
import { about } from "./plan.ts";

/** Tiles between two things, and from a present. */
const APART = 2.5;
/** Left out, as they would do nothing here: no one is shut in a house of the arena (bell), and the hero loses no life to guards (chance). */
export const LEFT_OUT = { fire: ["bell", "shield"], mission: ["chance"] } as const;
/** What the things of a game are called in its classes. A tool of a mission is its button, not a thing that lies. */
function idOf(game: ActionId, { kind, name }: Seen): string | undefined {
  const named = <T extends string>(all: Record<T, { name: string }>) => (Object.keys(all) as T[]).find((id) => all[id].name === name && !(LEFT_OUT as Record<string, readonly string[]>)[game]?.includes(id));
  if (kind !== "bonus" && kind !== "tool") return;
  if (game === "fire") return named<GiftId>(GIFTS);
  if (game === "feast") return named<TreatId>(TREATS);
  if (game === "haul" || game === "mission" && kind === "bonus") return named<FindId>(FINDS);
}

export interface Find extends Spot { game: "fire" | "feast" | "mission" | "haul"; id: string; block: Block; item: Seen }
/** One of each, at the first building that carries it; `taken`: the places of the presents. */
export function findsOf(g: Grand, taken: readonly Spot[]): Find[] {
  const out: Find[] = [];
  for (const { item, deck, block } of g.things) {
    const game = DECKS[deck].game, id = idOf(game, item);
    if (!id || game === "dungeon" || out.some((f) => f.game === game && f.id === id)) continue;
    const near = about(g, block.door, 4), free = near.find((p) => [...out, ...taken].every((o) => Math.hypot(o.x - p.x, o.y - p.y) > APART)) ?? near[0] ?? block.door;
    const name = game === "fire" ? giftName(id as GiftId, DECKS[deck].age) : item.name;
    out.push({ game, id, block, item: { kind: item.kind, name, says: item.says }, x: free.x, y: free.y });
  }
  return out;
}

/** What is in the classes of the games for each thing: `gone`, whether it has just been taken. */
export interface Lain { find: Find; gone: () => boolean }
export function strew(c: Contest): Lain[] {
  const z = (f: Find) => c.ground(f.x, f.y);
  return c.finds.map((find): Lain => {
    const { x, y, id } = find;
    if (find.game === "fire") {
      const own: Gift = { id: id as GiftId, x, y, z: z(find), away: 0.2 };
      c.blaze.gifts.push(own);
      let lay = true;
      return {
        find,
        // (taken, its game puts it elsewhere as another: it comes back here as itself; the tank is had once)
        gone: () => {
          if (own.away <= 0) return lay = true, false;
          if (!lay || own.away <= 1) return false;
          Object.assign(own, { id, x, y, z: z(find), ...(id === "tank" && { away: Infinity }) }), lay = false;
          return true;
        },
      };
    }
    if (find.game === "haul") {
      const own = { id: id as FindId, x, y, z: z(find), wait: 0 };
      c.haul.finds.push(own);
      let lay = true;
      return { find, gone: () => { const took = lay && own.wait > 0; lay = own.wait <= 0; return took; } };
    }
    const own = { id: id as never, x, y, z: z(find), got: false, since: 0 };
    (find.game === "feast" ? c.parade.gifts : c.watch.finds).push(own);
    let lay = true;
    return { find, gone: () => { const took = lay && own.got; lay &&= !own.got; return took; } };
  });
}

/** After the step of the games: what was just taken is told, and what it does that its own game does to its clock is done to the night. */
export function picked(c: Contest, dt: number): void {
  const { haul } = c;
  // (a round with no deliveries of its own does not pick up by itself: its own rule for it)
  if (c.awake.haul) haul["picks"](haul.hero!, dt);
  for (const { find, gone } of c.lain) {
    if (!gone()) continue;
    if (find.game === "feast" && find.id === "time") c.clock += c.parade.clock - c.fed, c.fed = c.parade.clock;
    if (find.game === "haul" && find.id === "hourglass") c.clock += SAND;
    gains(c, "thing", `${find.item.name} !`, find.item);
  }
}
/** How much faster the boots of another game, or the music of a feast, make the hero. */
export const haste = (c: Contest): number => Math.max(1, c.blaze.has("boots") ? FAST : 1, c.parade.held.music > 0 ? MUSIC : 1, c.watch.held.boots > 0 || c.haul.held.boots > 0 ? BOOTS : 1);
/** As in their own games: the boots of a fire, the music of a feast. */
const FAST = 1.35, MUSIC = 1.28;

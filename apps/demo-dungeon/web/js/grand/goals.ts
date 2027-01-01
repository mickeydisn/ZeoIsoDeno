/** The goals of the night, all there from the first second, done in any order: what is asked, how far one is, where. Pure. */
import type { ActionId } from "../decks/types.ts";
import type { Look, Sought, What } from "../shared/guide.ts";
import type { Contest } from "./contest.ts";
import { breakerOf } from "./button.ts";
import type { Spot } from "./ground.ts";
import { fireNext, up } from "./night.ts";
import { gameOf, nextOf, saysOf } from "./vault.ts";

export type GoalId = "nests" | "boss" | "loot" | "guests" | "orders" | "fires" | "vault";
export interface Goal {
  id: GoalId;
  game: ActionId;
  /** Whose colour, sign and arrows it has: those of its game; the vault has its own. */
  look: Look;
  /** What one has to do; the others help, and pay (gifts.ts). */
  main: boolean;
  /** In one word. */
  name: string;
  /** What is asked, in French. */
  says: string;
  need: number;
  got: number;
  /** How much of it is done, 0 to 1. */
  share: number;
  done: boolean;
  /** Where to go for it just now; null: nowhere. */
  target: (Spot & { z: number; what?: What }) | null;
}
/** `heart`: the life is low, one is near. */
export type Aim = Sought & { id: GoalId | "heart"; says: string };

const NAMES: Record<GoalId, string> = { nests: "Repaires", boss: "Boss", loot: "Trésors", guests: "Invités", orders: "Commandes", fires: "Feux", vault: "Coffre" };
const FIGHTS: readonly ActionId[] = ["dungeon", "mission"];
/** The share of life under which one is led to a heart. */
const LOW = 0.3;
/** How much farther than the nearest one the goal one is led to may be and still be kept. */
const STAY = { times: 1.5, tiles: 5 };

export function goalsOf(c: Contest): Goal[] {
  const out: Goal[] = [], { night, parade, watch, haul, blaze, hero } = c;
  const d = (a: Spot) => Math.hypot(a.x - hero.x, a.y - hero.y);
  /** `up`: how high over the ground its sign begins. */
  const nearest = (all: readonly (Spot & { top?: number })[], what?: What) => {
    const to = all.length ? all.reduce((a, b) => d(b) < d(a) ? b : a) : null;
    return to && { x: to.x, y: to.y, z: c.ground(to.x, to.y) + (to.top ?? 0), ...(what && { what }) };
  };
  const goal = (id: GoalId, game: ActionId, says: string, got: number, need: number, at: readonly (Spot & { top?: number })[], what?: What, done = got >= need) =>
    need > 0 && out.push({ id, game, look: id === "vault" ? "vault" : game, main: true, name: NAMES[id], says, need, got, share: Math.min(1, got / need), done, target: done ? null : nearest(at, what) });

  const nests = night.nests.filter((n) => !n.gone), open = nests.filter((n) => !n.cleansed);
  goal("nests", "dungeon", "Nettoie les repaires.", nests.length - open.length, nests.length, open.filter((n) => !n.held).map((n) => n.beasts.find(up) ?? n.at));
  const boss = c.arena.beasts.find((b) => b.role === "boss");
  if (boss) goal("boss", "dungeon", `Abats ${c.arena.folk.name.replace(/^L/, "l")}.`, boss.life > 0 ? 0 : 1, 1, boss.state === "away" ? [] : [boss], "boss");

  const loot = watch.loot.filter((l, i) => l.got >= 1 || !c.lostLoot.has(i));
  if (c.awake.mission) goal("loot", "mission", `Prends les ${watch.post.loot}.`, loot.filter((l) => l.got >= 1).length, loot.length, loot.filter((l) => l.got < 1));

  if (c.awake.feast) {
    const doors = [...parade.homes, ...parade.nooks].filter((h) => h.folk > 0), out = parade.folk.filter((f) => f.state !== "dances");
    const need = doors.reduce((n, h) => n + h.folk, 0) + [...night.later.values()].reduce((n, f) => n + f, 0) + out.length + parade.guests;
    const lost = out.filter((f) => f.state !== "line"), bring = parade.line.length >= 6 || parade.line.length > 0 && !doors.length && !lost.length;
    goal("guests", "feast", "Amène les invités à la place.", parade.guests, need, bring ? [parade.square] : [...doors, ...lost], bring ? "home" : undefined);
  }

  const orders = night.orders.filter((o) => o.stage !== "gone"), next = haul.goal();
  goal("orders", "haul", "Livre les commandes.", orders.filter((o) => o.stage === "done").length, orders.length, haul.broken && !haul.hazards.posts.length ? [haul.broken] : next ? [next.site] : [], haul.broken && !haul.hazards.posts.length ? "fix" : next?.act);

  const fires = night.fires, over = fires.every((f) => f.state === "out" || f.state === "burnt");
  // (a house under current: its breaker first)
  const hot = blaze.cells.filter((o) => o.state === "fire").map((o) => breakerOf(c, o) ?? o), empty = blaze.hero!.water <= 0.05 && blaze.wells.length, coming = !hot.length && fireNext(c);
  goal("fires", "fire", "Garde les maisons du feu.", fires.filter((f) => f.state === "out").length, fires.length, empty ? blaze.wells : coming ? [coming.block.door] : hot, empty ? "water" : undefined, over && !hot.length);
  // the vault: each lock, then its treasure; what is said is what can be done now
  const { vault } = c, to = nextOf(c);
  if (vault) goal("vault", gameOf(c), saysOf(vault), vault.locks.filter((l) => l.done).length + (vault.done ? 1 : 0), vault.locks.length + 1, to ? [to] : [], undefined, vault.done);
  // the fights and the thefts are what one is there for; were there only one of them, all is to be done
  if (!vault && out.filter((g) => FIGHTS.includes(g.game)).length > 1) for (const g of out) g.main = FIGHTS.includes(g.game);
  return out;
}

/** Where one is led: to a heart when life is low, else to the goal that was chosen, else the nearest one to be done, else the nearest that helps. */
export function aimOf(c: Contest, goals: readonly Goal[]): Aim | null {
  const d = (a: Spot) => Math.hypot(a.x - c.hero.x, a.y - c.hero.y), nearest = <T extends Spot>(all: T[]) => all.length ? all.reduce((a, b) => d(b) < d(a) ? b : a) : null;
  const heart = c.hero.life < LOW ? nearest(c.arena.gifts.filter((g) => g.boost === "life" && g.away <= 0)) : null;
  if (heart) return { id: "heart", look: "heart", says: "Va prendre un cœur.", x: heart.x, y: heart.y, z: heart.z };
  // (what has just arrived is shown for a moment)
  const { fresh } = c.pace;
  if (fresh && c.time < fresh.until && !c.chosen) return { id: fresh.id, look: fresh.look, says: fresh.says, x: fresh.x, y: fresh.y, z: fresh.z, ...(fresh.what && { what: fresh.what }) };
  const can = goals.flatMap(({ id, look, main, says, target }) => target ? [{ id, look, main, says: id === "vault" ? nextOf(c)!.says : says, ...target }] : []);
  // (it stays on what one was going for, unless another is clearly nearer: else it would jump from game to game at each step)
  const steady = (all: typeof can) => {
    const best = nearest(all), was = all.find((g) => g.id === c.aim?.id);
    return best && was && d(was) < STAY.times * d(best) + STAY.tiles ? was : best;
  };
  const to = steady(can.filter((g) => g.look === c.chosen)) ?? steady(can.filter((g) => g.main)) ?? steady(can);
  return to && { id: to.id, look: to.look, says: to.says, x: to.x, y: to.y, z: to.z, ...(to.what && { what: to.what }) };
}

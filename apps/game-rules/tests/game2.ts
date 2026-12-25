/**
 * The age 2 chain played by the robot after the first game (shared by the age 2 test and the long robot):
 * beds, a carpenter fed by hand for the first planks, fibre and flax posts, a relay, an engraver, a rope maker.
 */
import { count } from "@iso-engine/game/inventory.ts";
import type { Bot } from "./bot.ts";

/** The player takes `n` of `item` out of a workshop or a reserve (walks there first). */
export function takeFrom(bot: Bot, id: number, item: string, n: number) {
  const p = bot.s.placed.find((x) => x.id === id)!;
  bot.walkTo(p, 2);
  bot.send({ type: "take", id, item, n });
}

/** The player puts `n` of `item` in a workshop. */
export function feed(bot: Bot, id: number, item: string, n: number) {
  bot.ensure(item, n);
  const p = bot.s.placed.find((x) => x.id === id)!;
  bot.walkTo(p, 2);
  bot.send({ type: "deposit", id, item, n });
}

/** Builds after waiting until the bag really holds the whole cost (ropes are made by hand, one by one). */
export function buildWhenReady(bot: Bot, build: string, near: { x: number; y: number }): number {
  bot.ensureCost(build);
  const def = bot.rules.builds.find((b) => b.id === build)!;
  bot.waitUntil(() => def.cost.every((c) => count(bot.s.inventory, c.id) >= c.n), 90);
  return bot.build(build, near);
}

const stock = (bot: Bot, id: number, item: string) => bot.s.placed.find((p) => p.id === id)!.store.find((x) => x.id === item)?.n ?? 0;

/** The ids the chain builds. */
export interface Age2 {
  start: number;
  carpenter: number;
  rope: number;
  engraver: number;
  pile: number;
}

/** Plays the chain; returns when the last building stands (the camp then runs by itself). */
export function playAge2(bot: Bot): Age2 {
  const start = bot.time;
  // a meadow of fibre plants and a patch of blue flowers (flax) near the pile of the grove (the first game left the world as it was)
  const meadow: { x: number; y: number; sheet: string; label: string }[] = [];
  for (let i = 0; i < 14; i++) meadow.push({ x: 20 + (i % 5), y: 15 + Math.floor(i / 5), sheet: "VoxFlower", label: "vox_plant_bush" });
  for (let i = 0; i < 14; i++) meadow.push({ x: 28 + (i % 5), y: 15 + Math.floor(i / 5), sheet: "VoxFlower", label: "vox_flower_purpleA" });
  bot.plants.push(...meadow);
  const pile = bot.s.placed.find((p) => p.build === "woodpile")!.id;

  // the first hut is linked to the pile too (a path links the two buildings it touches, nothing more)
  bot.path(bot.s.placed.find((p) => p.build === "hut")!.id, pile);
  // beds first: a new citizen walks in every 90 s while a bed is free
  const hut2 = buildWhenReady(bot, "hut", { x: 11, y: 7 });
  bot.path(hut2, pile);
  const hut3 = buildWhenReady(bot, "hut", { x: 19, y: 7 });
  bot.path(hut3, pile);
  const hut4 = buildWhenReady(bot, "hut", { x: 23, y: 7 }); // one more job than before (the flax picker): one more bed
  bot.path(hut4, pile);
  // the straight line to the pile runs over the second hut and leaves a gap there: one tile round it
  bot.walkTo({ x: 20, y: 9 }, 1);
  bot.send({ type: "path", tiles: [{ x: 20, y: 9 }], on: true });
  // the carpenter: wood by hand for the first planks
  const carpenter = buildWhenReady(bot, "carpenter", { x: 11, y: 11 });
  bot.path(carpenter, pile);
  feed(bot, carpenter, "wood", 12);
  const fibrePost = buildWhenReady(bot, "fibrepicker", { x: 22, y: 13 });
  bot.path(fibrePost, pile);

  // wild trees do not grow back: the research of the seeds (6 tablets), then a nursery beside the wood post plants the seeds
  // that the cut trees leave in the reserve (the loop: wood post cuts, nursery plants, trees grow, the post cuts again)
  // ... and "Le lin", for the flax picker to come: 4 more
  bot.ensure("stone", 10); // a vial is 1 stone and 1 fibre: without them the craft is refused
  bot.ensure("fiber", 10);
  bot.craftAtSlab("tablet", 10);
  bot.waitUntil(() => count(bot.s.inventory, "tablet") >= 10, 90);
  for (const unlock of ["graines", "camp_lin"]) {
    bot.send({ type: "research", unlock });
    bot.waitUntil(() => bot.s.unlocks.includes(unlock), 120);
  }
  // beside the wood post, so what it plants is in the post's reach; the seeds picked up by hand go to the reserve
  buildWhenReady(bot, "nursery_tree", { x: 17, y: 4 });
  // (into a reserve with room left: the second research gave the carriers time to fill it)
  const room = 60 - bot.s.placed.find((p) => p.id === pile)!.store.reduce((n, x) => n + x.n, 0);
  const seeds = Math.min(room, count(bot.s.inventory, "seed_tree"));
  if (seeds > 0) {
    bot.walkTo(bot.s.placed.find((p) => p.id === pile)!, 2);
    bot.send({ type: "deposit", id: pile, item: "seed_tree", n: seeds });
  }

  // 30 planks by hand (6 per 12 wood, 30 s of work each time) : the flax picker (4), the relay (8) and the engraver (12)
  for (let i = 0; i < 5; i++) {
    bot.waitUntil(() => stock(bot, carpenter, "plank") >= 6, 120);
    takeFrom(bot, carpenter, "plank", 6);
    if (i < 4) feed(bot, carpenter, "wood", 12);
  }
  // the vial of sap is made of a plank and a flax: a flax picker feeds the engraver
  const flaxPost = buildWhenReady(bot, "flaxpicker", { x: 29, y: 13 });
  bot.path(flaxPost, pile);
  // the relay (8 planks, 2 ropes): the carriers feed the carpenter and the rope maker from now on
  const relay = buildWhenReady(bot, "relay", { x: 15, y: 12 });
  bot.path(relay, pile);
  const engraver = buildWhenReady(bot, "engraver", { x: 12, y: 14 });
  bot.path(engraver, pile);
  const rope = buildWhenReady(bot, "ropewalk", { x: 19, y: 11 });
  bot.path(rope, pile);
  return { start, carpenter, rope, engraver, pile };
}

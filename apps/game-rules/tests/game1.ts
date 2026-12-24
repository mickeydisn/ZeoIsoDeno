/**
 * The first ten minutes of the plan, played by the robot (shared by the game tests).
 */
import { count } from "@iso-engine/game/inventory.ts";
import type { Rules } from "@iso-engine/game/types.ts";
import { Bot } from "./bot.ts";

/** The plan's first ten minutes, as a player would do them. Returns the bot at the end. */
export function playFirstGame(rules: Rules, pause = 1): Bot {
  const bot = new Bot(rules, pause);
  bot.think(8); // looks around, finds the keys
  bot.salvage(); // first step: search the capsule
  bot.ensure("wood", 5);
  bot.ensure("stone", 3);
  bot.build("slab", { x: -3, y: 1 });
  bot.ensureRopes(1);
  bot.ensure("wood", 2);
  bot.ensure("stone", 1);
  bot.craftAtSlab("axe");
  // the next two steps of the first quests: a flint pick for the stone, a flint knife for the grass
  bot.ensureRopes(1);
  bot.ensure("wood", 3);
  bot.ensure("stone", 3);
  bot.ensure("fiber", 2);
  bot.craftAtSlab("pickaxe");
  bot.craftAtSlab("knife");
  const fire = bot.build("campfire", { x: 2, y: 2 });
  const hut = bot.build("hut", { x: 3, y: -2 });
  // the post and the pile: gather while the citizen walks in
  const post = bot.build("gatherer", { x: 15, y: 6 });
  const pile = bot.build("woodpile", { x: 15, y: 9 });
  bot.path(hut, post);
  bot.path(post, pile);
  // the tablets, then the research while we carry on
  bot.ensure("stone", 5);
  bot.ensure("fiber", 5);
  bot.craftAtSlab("tablet", 5);
  bot.waitUntil(() => count(bot.s.inventory, "tablet") >= 5, 60);
  bot.send({ type: "research", unlock: "hotte" });
  // the Totem: wood, stone, ropes, 5 more tablets
  bot.ensureCost("totem", { tablet: -5 });
  bot.ensure("stone", 5);
  bot.ensure("fiber", 5);
  bot.craftAtSlab("tablet", 5);
  bot.waitUntil(() => count(bot.s.inventory, "tablet") >= 5, 60);
  bot.build("totem", { x: 0, y: 4 });
  void fire;
  return bot;
}


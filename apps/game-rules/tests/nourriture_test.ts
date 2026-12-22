/** The food lot on the real rules: wild trees are gone once cut, the seeds come with their research, a nursery plants, a planted tree grows back. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { playFirstGame } from "./game1.ts";
import { playAge2 } from "./game2.ts";
import { CONFIG_DIR, readRules } from "../configFiles.ts";

Deno.test("nourriture : arbre sauvage coupé pour de bon, graines après recherche, pépinière, arbre planté qui repousse", async () => {
  const { rules, problems } = checkRules(JSON.parse((await readRules(CONFIG_DIR)).prehistoire));
  assertEquals(problems, []);
  const bot = playFirstGame(rules);
  const wild = bot.plants.filter((p) => p.sheet === "VoxTree" && p.label.startsWith("vox_tree_oak")).map((p) => `${p.x},${p.y}`);
  const cut = wild.filter((k) => bot.s.harvested[k] !== undefined);
  assert(cut.length > 0, "a wild tree was cut in the first game");
  assert(cut.every((k) => bot.s.harvested[k] === null), "a wild tree cut does not grow back");
  assert(!bot.s.unlocks.includes("graines") && !bot.s.inventory.slots.some((x) => x?.id === "seed_tree"), "no seeds before the research");
  playAge2(bot);
  assert(bot.s.unlocks.includes("graines"));
  const planted = () => Object.keys(bot.s.planted ?? {});
  assert(planted().length > 0, "the nursery plants");
  const again = () => planted().filter((k) => typeof bot.s.harvested[k] === "number");
  bot.waitUntil(() => again().length > 0, 2400);
  assert(again().length > 0, "a planted tree that was cut will grow back");
});

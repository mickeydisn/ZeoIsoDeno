/**
 * A whole game, played by a script of realistic actions (walking, gestures, building by hand,
 * paths drawn tile by tile, pauses to read the screen) on the REAL rules file. The first ten
 * minutes of the plan must reach age 2 in 8 to 12 minutes of game time.
 *
 *   deno test -A apps/game-rules/tests/partie_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { flows } from "@iso-engine/game/flows.ts";
import { Bot } from "./bot.ts";
import { CONFIG_DIR, readRules } from "../configFiles.ts";

async function realRules() {
  const text = (await readRules(CONFIG_DIR)).prehistoire;
  const { rules, problems } = checkRules(JSON.parse(text));
  assertEquals(problems, []);
  return rules;
}

/** The plan's first ten minutes, as a player would do them. Returns the bot at the end. */
export function playFirstGame(rules: Awaited<ReturnType<typeof realRules>>, pause = 1): Bot {
  const bot = new Bot(rules, pause);
  bot.think(8); // looks around, finds the keys
  bot.ensure("wood", 5);
  bot.ensure("stone", 3);
  bot.build("slab", { x: -3, y: 1 });
  bot.ensureRopes(1);
  bot.ensure("wood", 2);
  bot.ensure("stone", 1);
  bot.craftAtSlab("axe");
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

Deno.test("partie: a whole first game reaches age 2 in 8 to 12 minutes of game time", async () => {
  const rules = await realRules();
  const bot = playFirstGame(rules);
  const minutes = bot.time / 60;
  console.log(`age ${bot.s.age} at ${minutes.toFixed(1)} min`);
  console.log(Object.entries(bot.marks).map(([k, v]) => `${k} ${(v / 60).toFixed(1)}`).join(" | "));
  const wood = flows(bot.s, rules).items.find((i) => i.item === "wood")!;
  console.log("wood/min", wood.producedPerMin, "refusals", bot.refusals.length, bot.refusals.slice(0, 8));
  assertEquals(bot.s.age, 2);
  assert(minutes >= 8 && minutes <= 12, `age 2 after ${minutes.toFixed(1)} minutes`);
  // a first visible result in the first minute, the first automatic work before 10 minutes
  assert(bot.marks.m_wood < 60, `first wood at ${bot.marks.m_wood}`);
  assert(bot.marks.m_path < 600, `first worker at ${bot.marks.m_path}`);
  // no action refused on the way (the script only asks for what the rules allow)
  assertEquals(bot.refusals, []);
  // the camp was really running: the posts brought wood, and the research was done
  assert((bot.s.stats.produced.wood ?? 0) > 20);
  assert(bot.s.unlocks.includes("hotte"));
  assertEquals(bot.s.inventory.size, 16);
  // the three objective lines are still readable at the end of the game
  assert(bot.s.done.includes("p_totem"));
});

Deno.test("partie : après l'âge 2, un poste de chaque ressource tourne seul, et le poste de pierres s'épuise avec sa cause", async () => {
  const rules = await realRules();
  const bot = playFirstGame(rules);
  const hut2 = bot.build("hut", { x: -22, y: -2 });
  const stonePost = bot.build("stonepicker", { x: -27, y: -6 });
  const fibrePost = bot.build("fibrepicker", { x: -20, y: -6 });
  const pile = bot.build("woodpile", { x: -22, y: -5 });
  bot.path(hut2, stonePost);
  bot.path(stonePost, pile);
  bot.path(hut2, fibrePost);
  bot.path(fibrePost, pile);
  // the long objective needs a citizen for each post: they walk in one every two minutes
  // the player spends what the camp brings (a reserve holds only 60): the reserves are emptied now and then
  const spend = () => bot.s.placed.forEach((p) => { if (p.build === "woodpile") p.store = []; });
  for (let t = 0; t < 900 && !bot.s.done.includes("l_rate"); t += 15) {
    bot.wait(15);
    spend();
  }
  console.log(`l_rate fait à ${(bot.marks.l_rate / 60).toFixed(1)} min, citoyens ${bot.s.citizens.length}`);
  const f = flows(bot.s, rules);
  if (!bot.s.done.includes("l_rate")) {
    console.log(JSON.stringify(bot.s.citizens.map((z) => [z.name, z.home, z.job, z.phase, z.why?.code])));
    console.log(JSON.stringify(f.buildings.map((b) => [b.id, b.build, b.status, b.why?.code, b.producedPerMin])));
  }
  console.log(f.items.filter((i) => ["wood", "stone", "fiber"].includes(i.item)).map((i) => `${i.item} ${i.producedPerMin}/min`).join(" | "));
  assert(bot.s.done.includes("l_rate"), "l'objectif long est fait");
  // the rocks do not grow back: after a while the stone post stops and says why
  for (let t = 0; t < 900 && flows(bot.s, rules).buildings.find((b) => b.id === stonePost)!.why?.code !== "plants_gone"; t += 15) {
    bot.wait(15);
    spend();
  }
  const post = flows(bot.s, rules).buildings.find((b) => b.id === stonePost)!;
  console.log(`poste de pierres : ${post.status}, ${post.why?.code} à ${(bot.time / 60).toFixed(1)} min`);
  assertEquals(post.why?.code, "plants_gone");
  // the fibre post goes on (its plants grow back)
  assert(flows(bot.s, rules).buildings.find((b) => b.id === fibrePost)!.status === "ok");
});

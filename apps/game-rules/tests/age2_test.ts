/**
 * Age 2 played by the robot: after the first game (age 2 at about 8 minutes), it plays ten more
 * minutes on the real rules and builds a chain fibres -> rope -> painted bark that works alone:
 * a carpenter fed by hand for the first planks, a relay, a rope maker, an engraver.
 *
 *   deno test -A apps/game-rules/tests/age2_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { flows } from "@iso-engine/game/flows.ts";
import { Bot } from "./bot.ts";
import { playFirstGame } from "./game1.ts";
import { CONFIG_DIR, readRules } from "../configFiles.ts";

async function realRules() {
  const { rules, problems } = checkRules(JSON.parse((await readRules(CONFIG_DIR)).prehistoire));
  assertEquals(problems, []);
  return rules;
}

/** The player takes `n` of `item` out of a workshop or a reserve (walks there first). */
function takeFrom(bot: Bot, id: number, item: string, n: number) {
  const p = bot.s.placed.find((x) => x.id === id)!;
  bot.walkTo(p, 2);
  bot.send({ type: "take", id, item, n });
}

/** The player puts `n` of `item` in a workshop. */
function feed(bot: Bot, id: number, item: string, n: number) {
  bot.ensure(item, n);
  const p = bot.s.placed.find((x) => x.id === id)!;
  bot.walkTo(p, 2);
  bot.send({ type: "deposit", id, item, n });
}

/** Builds after waiting until the bag really holds the whole cost (ropes are made by hand, one by one). */
function buildWhenReady(bot: Bot, build: string, near: { x: number; y: number }): number {
  bot.ensureCost(build);
  const def = bot.rules.builds.find((b) => b.id === build)!;
  bot.waitUntil(() => def.cost.every((c) => count(bot.s.inventory, c.id) >= c.n), 90);
  return bot.build(build, near);
}

const stock = (bot: Bot, id: number, item: string) => bot.s.placed.find((p) => p.id === id)!.store.find((x) => x.id === item)?.n ?? 0;

Deno.test("âge 2 : le robot joue dix minutes de plus et bâtit une chaîne fibres, corde, écorce qui tourne seule", async () => {
  const rules = await realRules();
  const bot = playFirstGame(rules);
  assertEquals(bot.s.age, 2);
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
  // the carpenter: wood by hand for the first planks
  const carpenter = buildWhenReady(bot, "carpenter", { x: 11, y: 11 });
  bot.path(carpenter, pile);
  feed(bot, carpenter, "wood", 12);
  const fibrePost = buildWhenReady(bot, "fibrepicker", { x: 22, y: 13 });
  bot.path(fibrePost, pile);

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
  // fifteen minutes in all, then judge
  bot.waitUntil(() => bot.time >= start + 900, 1000);
  const f = flows(bot.s, rules);
  const by = (id: number) => f.buildings.find((b) => b.id === id)!;
  const line = (name: string, id: number) => `${name} ${by(id).producedPerMin}/min ${by(id).status} ${by(id).why?.code ?? ""}`;
  console.log(`âge 2 joué de ${(start / 60).toFixed(1)} à ${(bot.time / 60).toFixed(1)} min, habitants ${bot.s.citizens.length}`);
  console.log([line("charpentier", carpenter), line("cordier", rope), line("graveur", engraver)].join(" | "));
  console.log("écorces faites :", bot.s.stats.produced.bark ?? 0, "cordes faites par le cordier :", f.items.find((i) => i.item === "rope")?.producedPerMin, "/min");
  // the chain works alone: the engraver has made bark, and it is still making it now
  assert((bot.s.stats.produced.bark ?? 0) >= 3, `écorces : ${bot.s.stats.produced.bark}`);
  assert(by(engraver).producedPerMin > 0, line("graveur", engraver));
  assert(by(rope).producedPerMin > 0, line("cordier", rope));
  // a path drawn over tiles that already exist says "nothing to change"; nothing else is refused
  assertEquals(bot.refusals.filter((r) => !r.endsWith("path_nothing")), []);
});

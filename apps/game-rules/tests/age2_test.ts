/**
 * Age 2 played by the robot: after the first game (age 2 at about 8 minutes), it plays ten more
 * minutes on the real rules and builds a chain fibres -> rope -> painted bark that works alone:
 * a carpenter fed by hand for the first planks, a relay, a rope maker, an engraver.
 *
 *   deno test -A apps/game-rules/tests/age2_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { flows } from "@iso-engine/game/flows.ts";
import { Bot } from "./bot.ts";
import { playFirstGame } from "./game1.ts";
import { playAge2 } from "./game2.ts";
import { CONFIG_DIR, readRules } from "../configFiles.ts";

async function realRules() {
  const { rules, problems } = checkRules(JSON.parse((await readRules(CONFIG_DIR)).prehistoire));
  assertEquals(problems, []);
  return rules;
}

Deno.test("âge 2 : le robot joue dix minutes de plus et bâtit une chaîne fibres, corde, écorce qui tourne seule", async () => {
  const rules = await realRules();
  const bot = playFirstGame(rules);
  assertEquals(bot.s.age, 2);
  const { start, carpenter, rope, engraver } = playAge2(bot);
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

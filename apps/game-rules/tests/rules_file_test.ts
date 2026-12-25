/**
 * The real rules file iso-config/game-rules/: no problem, stable text, accepted
 * by the config store, served by the route.
 *
 *   deno test -A apps/game-rules/tests/rules_file_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { Application, Router } from "https://deno.land/x/oak/mod.ts";
import { CONFIG_HANDLERS } from "../../../libs/server/registry.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { checkPhases, formatPhase, needsOf, phaseOrder } from "@iso-engine/game/phases.ts";
import { readGameText, readRules } from "../../../libs/server/rules/gameRules.ts";
import { addGameRulesRoutes } from "../configFiles.ts";

Deno.test("game rules file: 0 problem on the real ages, and their text is the stable one", async () => {
  const texts = await readRules();
  const files = Object.fromEntries(Object.entries(texts).map(([n, t]) => [n, JSON.parse(t)]));
  // one file per age, each built on the one before, and valid with only the ages it needs
  const { order } = phaseOrder(files);
  assertEquals(order, ["age1_prehistoire", "age2_hameau", "age3_bourg", "age4_cite", "age5_caravanes", "age6_machines", "age7_chemin_de_fer", "age8_signal", "age9_contemporain", "age10_ailleurs"]);
  order.forEach((n, i) => assertEquals(needsOf(files[n]), i ? [order[i - 1]] : []));
  assertEquals(checkPhases(files).problems, []);
  for (const n of order) assertEquals(formatPhase(files[n]), texts[n].replace(/\r\n/g, "\n"), n);
  const { rules, problems } = checkRules(JSON.parse(await readGameText()));
  assertEquals(problems, []);
  // the three first resources, the recipes of the plan, the three lines of objectives
  assertEquals(rules.items.filter((i) => !i.tool).map((i) => i.id).sort(), [
    "wood", "stone", "fiber", "rope", "tablet", // age 1
    "plank", "cutstone", "bark", "iron_ore", "copper_ore", "coal", "iron_ingot", "copper_ingot", // age 2
    "sawdust", "ash", // by-products of the carpenter and the kiln
    "clay", "brick", "flax", "cloth", "resin", "tar", // âge 2 : argile, lin et résine donnent briques, toile et goudron
    "soot", // âge 2 : la fiole de suie (charbon + argile)
    "nail", "beam", "grain", "bread", "scroll", "torch", "basket", "peg", "thatch", "bucket", "pot", "hinge", "wheel", "lamp", // piquet, chaume, seau, pot, charnière, roue, lampe : âge 3 : clous, poutre, blé, pain, fiole de métal
    "root", "meat", "hide", "cooked_meat", "smoked_meat", "milk", "seed_tree", "fish", "cooked_fish", "smoked_fish", // food: gathering, hunting, cooking, the goats and the seeds
    "paper", "book", "sand", "salt", "glass", "steel", // age 4: the stone city
    "pulley", "compass", "crate", "preserves", "cheese", "fruit", "chart", // age 5: the caravans
    "gear", "pipe", "boiler_part", "piston", "machine_part", "rail", "blueprint", // age 6: the machines
    "sleeper", "wagon", "locomotive", "can", "canned_food", "ink", "dispatch", // age 7: the railway
    "wire", "magnet", "dynamo", "crystal", "bulb", "battery", "radio", "tape", // age 8: the signal
    "crude_oil", "fuel", "plastic", "alloy", "circuit", "hull", "engine", "ration", "chip", "rocket_fuel", // age 9
    "selenite", "moon_lens", "moon_cell", "coral", "lime", "sea_glass", // the other planets
    "solar_broken", "solar_fixed", "flightcomputer_broken", "flightcomputer_fixed", "navcore_broken", "navcore_fixed",
    "charcoal", "leather", "gravel", "bronze_ingot", "concrete", // materials that open choices
    "wool", "egg", // the beasts of the pens
    // the parts of the capsule, broken then repaired (ages 1 to 4)
    "beacon_broken", "beacon_fixed", "porthole_broken", "porthole_fixed", "tank_broken", "tank_fixed", "nozzle_broken", "nozzle_fixed",
  ].sort());
  assert(rules.items.filter((i) => !i.tool).every((i) => i.color), "every item has its colour");
  assertEquals(rules.objectives.filter((o) => o.next === undefined && !o.planet) // each planet has its own three; the side line "grow" has a chain per building
    .map((o) => o.line).filter((l) => l !== "grow").sort(), ["long", "minute", "phase"]);
  assertEquals(rules.settings.bagSize, 12);
  assertEquals(rules.unlocks[0].effects, { carry: 8, bag: 16 });
});

Deno.test("game rules file: the config store accepts it and refuses a broken one", async () => {
  const text = (await readRules()).age3_bourg;
  const handler = CONFIG_HANDLERS["game-rules"];
  const ok = handler.prepare("age3_bourg", JSON.parse(text));
  assert("text" in ok);
  assertEquals((ok as { text: string }).text, text.replace(/\r\n/g, "\n"));
  const refused = handler.prepare("age3_bourg", { ...JSON.parse(text), recipes: {} });
  assert("error" in refused && refused.error.includes("recipes"));
});

Deno.test("game rules file: GET /game-rules/api/state serves the whole game and each age", async () => {
  const router = new Router();
  addGameRulesRoutes(router);
  const app = new Application();
  app.use(router.routes());
  const res = await app.handle(new Request("http://localhost/game-rules/api/state"));
  assert(res);
  assertEquals(res.status, 200);
  const body = await res.json();
  assertEquals(Object.keys(body), ["game", "rules", "buildings", "looks"]); // `game` : le champ lu par le jeu
  assertEquals(checkRules(JSON.parse(body.game)).problems, []);
});

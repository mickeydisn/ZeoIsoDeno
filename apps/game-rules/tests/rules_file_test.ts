/**
 * The real rules file iso-config/game-rules/prehistoire.json: no problem, stable text, accepted
 * by the config store, served by the route.
 *
 *   deno test -A apps/game-rules/tests/rules_file_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { Application, Router } from "https://deno.land/x/oak/mod.ts";
import { CONFIG_HANDLERS } from "../../../libs/server/config/domains.ts";
import { checkRules, formatRules } from "@iso-engine/game/rules.ts";
import { addGameRulesRoutes, CONFIG_DIR, readRules } from "../configFiles.ts";

Deno.test("game rules file: 0 problem on the real prehistoire.json, and its text is the stable one", async () => {
  const files = await readRules(CONFIG_DIR);
  assert("prehistoire" in files, Object.keys(files).join(","));
  const { rules, problems } = checkRules(JSON.parse(files.prehistoire));
  assertEquals(problems, []);
  assertEquals(formatRules(rules), files.prehistoire.replace(/\r\n/g, "\n"));
  // the three first resources, the recipes of the plan, the three lines of objectives
  assertEquals(rules.items.filter((i) => !i.tool).map((i) => i.id), [
    "wood", "stone", "fiber", "rope", "tablet", // age 1
    "plank", "cutstone", "bark", "iron_ore", "copper_ore", "coal", "iron_ingot", "copper_ingot", // age 2
    "sawdust", "ash", // by-products of the carpenter and the kiln
    "clay", "brick", "flax", "cloth", "resin", "tar", // âge 2 : argile, lin et résine donnent briques, toile et goudron
    "soot", // âge 2 : la fiole de suie (charbon + argile)
    "nail", "beam", "grain", "bread", "scroll", "torch", "basket", "peg", "thatch", "bucket", "pot", "hinge", "wheel", "lamp", // piquet, chaume, seau, pot, charnière, roue, lampe : âge 3 : clous, poutre, blé, pain, fiole de métal
    "root", "meat", "hide", "cooked_meat", "smoked_meat", "milk", "seed_tree", // food: gathering, hunting, cooking, the goats and the seeds
    "paper", "book", "sand", "salt", "glass", "steel", // age 4: the stone city
  ]);
  assert(rules.items.filter((i) => !i.tool).every((i) => i.color), "every item has its colour");
  assertEquals(rules.objectives.filter((o) => o.next === undefined).map((o) => o.line).sort(), ["long", "minute", "phase"]);
  assertEquals(rules.settings.bagSize, 12);
  assertEquals(rules.unlocks[0].effects, { carry: 8, bag: 16 });
});

Deno.test("game rules file: the config store accepts it and refuses a broken one", async () => {
  const text = (await readRules(CONFIG_DIR)).prehistoire;
  const handler = CONFIG_HANDLERS["game-rules"];
  const ok = handler.prepare("prehistoire", JSON.parse(text));
  assert("text" in ok);
  assertEquals((ok as { text: string }).text, text.replace(/\r\n/g, "\n"));
  const broken = JSON.parse(text);
  broken.recipes[0].in = [{ id: "ghost", n: 1 }];
  const refused = handler.prepare("prehistoire", broken);
  assert("error" in refused && refused.error.includes("ghost"));
});

Deno.test("game rules file: GET /game-rules/api/state serves { rules: { name: text } }", async () => {
  const router = new Router();
  addGameRulesRoutes(router);
  const app = new Application();
  app.use(router.routes());
  const res = await app.handle(new Request("http://localhost/game-rules/api/state"));
  assert(res);
  assertEquals(res.status, 200);
  const body = await res.json();
  assertEquals(Object.keys(body), ["rules", "buildings", "looks"]); // `rules` : le champ lu par le jeu
  assertEquals(checkRules(JSON.parse(body.rules.prehistoire)).problems, []);
});

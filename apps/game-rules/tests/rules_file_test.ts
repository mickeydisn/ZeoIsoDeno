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
import { addGameRulesRoutes } from "../../../libs/server/rules/gameRulesRoutes.ts";

Deno.test("game rules file: 0 problem on the real ages, and their text is the stable one", async () => {
  const texts = await readRules();
  const files = Object.fromEntries(Object.entries(texts).map(([n, t]) => [n, JSON.parse(t)]));
  // one file per age, each built on the one before, and valid with only the ages it needs; mayor.json is no age
  const all = phaseOrder(files).order, order = all.filter((n) => /^age/.test(n));
  // the ages are numbered from 1, in order, without a gap (their names may change with the content)
  assert(order.length >= 2, "several ages");
  assertEquals(order.map((n) => Number(/^age(\d+)_/.exec(n)?.[1])), order.map((_, i) => i + 1));
  order.forEach((n, i) => assertEquals(needsOf(files[n]), i ? [order[i - 1]] : []));
  assertEquals(checkPhases(files).problems, []);
  for (const n of all) assertEquals(formatPhase(files[n]), texts[n].replace(/\r\n/g, "\n"), n);
  const { rules, problems } = checkRules(JSON.parse(await readGameText()));
  assertEquals(problems, []);
  // the items: each id once, and every item a recipe, a build or a harvest names is one of them
  const ids = rules.items.map((i) => i.id), known = new Set(ids);
  assertEquals(ids.length, known.size, "unique item ids");
  const named = [
    ...rules.recipes.flatMap((r) => [...r.in, ...[r.out].flat()]),
    ...rules.builds.flatMap((b) => [...b.cost, ...(b.stages ?? []).flatMap((s) => s.cost)]),
    ...rules.harvest.flatMap((h) => [...(h.gives ? [h.gives] : []), ...(h.also ? [h.also] : [])]),
  ].map((s) => s.id);
  assert(named.length > 0, "the rules name items");
  assertEquals(named.filter((id) => !known.has(id)), []);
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

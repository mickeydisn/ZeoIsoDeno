/** The researches cut in two: what each half opens, and what an older save keeps. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { checkRules } from "../rules.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame } from "../state.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const unlock = (id: string) => rules.unlocks.find((u) => u.id === id)!;
const old = (more: Record<string, unknown>) => parse(JSON.stringify({ ...JSON.parse(serialize(newGame(rules))), version: 6, ...more })).state!;

Deno.test("each half opens its own buildings", () => {
  const pairs = [["terre_cuite", "four_briques"], ["mines", "bas_fourneau"], ["goudron", "fosse_goudron"]];
  assertEquals(pairs.map((p) => p.map((id) => unlock(id).effects.builds)), [[["claypit"], ["kiln"]], [["ironmine"], ["smelter_iron"]], [["resintap"], ["tarpit"]]]);
});

Deno.test("an older save that knows one knows both", () => {
  const s = old({ unlocks: ["terre_cuite", "mines", "goudron"] });
  assertEquals(s.unlocks, ["terre_cuite", "mines", "goudron", "four_briques", "bas_fourneau", "fosse_goudron", "mortier"]);
  // a game of today is left alone
  assertEquals(parse(serialize({ ...newGame(rules), unlocks: ["terre_cuite"] })).state!.unlocks, ["terre_cuite"]);
});

Deno.test("under way, queued or put aside: the second half follows, with the pieces given beyond the first", () => {
  const s = old({ unlocks: [], research: { unlock: "terre_cuite", fed: { bark: 12, tablet: 5 }, acc: 0 }, studies: ["pont", "mines"], kept: { goudron: { bark: 14, soot: 9 } } });
  assertEquals([s.research!.fed, s.studies], [{ bark: 5, tablet: 5 }, ["four_briques", "mortier", "pont", "mines", "bas_fourneau"]]);
  assertEquals(s.kept, { four_briques: { bark: 5 }, mortier: { bark: 2 }, goudron: { bark: 10, soot: 0 }, fosse_goudron: { bark: 4, soot: 9 } });
  assert(unlock("four_briques").needs!.includes("terre_cuite"));
});

Deno.test("copper and bread are cut too; bread's new half is its first one", () => {
  const at7 = (more: Record<string, unknown>) => old({ version: 7, ...more });
  assertEquals(at7({ unlocks: ["cuivre", "pain"] }).unlocks, ["cuivre", "pain", "four_cuivre", "cueillette_ble"]);
  const s = at7({ unlocks: [], research: { unlock: "pain", fed: { scroll: 8, bark: 2 }, acc: 0 }, studies: ["cuivre"] });
  assertEquals([s.research!.unlock, s.research!.fed, s.studies], ["cueillette_ble", { scroll: 0, bark: 2 }, ["pain", "cuivre", "four_cuivre"]]);
  assertEquals(s.kept, { pain: { scroll: 8 } });
  assert(unlock("pain").needs!.includes("cueillette_ble"));
});

Deno.test("a save that names wagons gets locomotive, with the amounts of both added", () => {
  const s = parse(JSON.stringify({ ...JSON.parse(serialize(newGame(rules))), unlocks: ["wagons"], studies: ["wagons", "pont"], research: { unlock: "wagons", fed: { bark: 1 }, acc: 0 }, kept: { wagons: { bark: 2 }, locomotive: { bark: 3, soot: 1 } } })).state!;
  assertEquals([s.unlocks, s.studies, s.research!.unlock, s.kept], [["locomotive"], ["locomotive", "pont"], "locomotive", { locomotive: { bark: 5, soot: 1 } }]);
});

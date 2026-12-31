/** "Include the game rules" and the alerts: the current rules miss nothing, and a sheet taken away is told. */
import { assert, assertEquals } from "@std/assert";
import { missingAssets, ruleAssets } from "@iso-engine/registry/ruleAssets.ts";
import { readGameReads } from "../../../libs/server/asset/gameUse.ts";
import { readBuildings } from "../../../libs/server/building/buildings.ts";
import { listSheets } from "../configFiles.ts";

Deno.test("what the rules can show is looked for in the sheets; without its sheet it is told, with who asks", async () => {
  const reads = await readGameReads(), sheets = await listSheets();
  const { required } = ruleAssets(reads.rules as never, new Map(Object.entries((await readBuildings()).configs)), (s) => s);
  assert(required.size > 500);
  const before = new Set(missingAssets(required, reads.sheets, sheets).map((m) => m.key));
  const without = missingAssets(required, reads.sheets.filter((g) => g.group !== "Single_antenne"), sheets).filter((m) => !before.has(m.key));
  assertEquals(without.map((m) => m.key), ["bld_antenne", "stage_antenne_1", "stage_antenne_2", "stage_antenne_3", "stage_antenne_4"]);
  assert(without[0].from[0].startsWith("builds"));
});

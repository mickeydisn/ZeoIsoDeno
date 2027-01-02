/** The game filter of the list: the groups Iso game 2 loads are sheets of the app. */
import { assert, assertEquals } from "@std/assert";
import { assetConfPath } from "../../../libs/server/asset/assetConfigFiles.ts";
import { readGameUse } from "../../../libs/server/asset/gameUse.ts";

Deno.test("each group Iso game 2 loads has its config in the list", async () => {
  const use = (await readGameUse()).sheets, here = new Set<string>();
  for (const [group, games] of Object.entries(use)) {
    const found = await Deno.stat(assetConfPath(group) ?? "").then(() => true, () => false);
    if (found) games.forEach((g) => here.add(g));
    else assert(false, `${group}: no config in the list`);
  }
  assert(here.has("game-iso2"));
});

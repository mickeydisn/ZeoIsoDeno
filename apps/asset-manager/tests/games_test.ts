/** The game filter of the list: the groups Iso game 2 loads are sheets of the app, and the frozen game has some too. */
import { assert, assertEquals } from "@std/assert";
import { assetConfPath } from "../../../libs/server/asset/assetConfigFiles.ts";
import { readGameUse } from "../../../libs/server/asset/gameUse.ts";

Deno.test("each group Iso game 2 loads has its config in the list, and both 2D games have groups there", async () => {
  const use = (await readGameUse()).sheets, here = new Set<string>();
  for (const [group, games] of Object.entries(use)) {
    const found = await Deno.stat(assetConfPath(group) ?? "").then(() => true, () => false);
    if (found) games.forEach((g) => here.add(g));
    else assertEquals(games, ["game-iso"], `${group}: only Iso game keeps sheets of its own`);
  }
  assert(here.has("game-iso") && here.has("game-iso2"));
});

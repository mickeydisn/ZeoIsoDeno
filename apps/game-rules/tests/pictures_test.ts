/**
 * Every item of the REAL rules has its own painted picture: no more plain sack in the bag.
 *
 *   deno test -A apps/game-rules/tests/pictures_test.ts
 */
import { assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { hasPicture } from "../../../libs/web/itemIcons.ts";

Deno.test("pictures: every item of the rules has one", async () => {
  const { rules } = checkRules(JSON.parse(await readGameText()));
  assertEquals(rules.items.map((i) => i.id).filter((id) => !hasPicture(id)), []);
});

/** The sections of the list: every sheet has a kind, and "Other" stays small. */
import { assert, assertEquals } from "@std/assert";
import { assetKind } from "@iso-engine/registry/assetKind.ts";
import { readAssetConfFiles } from "../../../libs/server/asset/assetConfigFiles.ts";

Deno.test("every sheet with a config has a kind; few are Other", async () => {
  const other = (await readAssetConfFiles()).map((f) => f.config).filter((c) => assetKind(c.src, c).kind === "other").map((c) => c.group);
  console.log("Other:", other.join(" "));
  assert(other.length <= 5, other.join(" "));
  assertEquals(assetKind("life/life_man_cook_f.png", { group: "life_man_cook_f", mgroup: "life" }), { kind: "animated", sub: "People" });
  assertEquals(assetKind("items/new.png"), { kind: "items", sub: "Items" });
});

/** A town goes where the land suits its kind, else the nearest good place is shown. */
import { assert, assertEquals } from "@std/assert";
import { type KindLand, kindRefused, suits } from "../lands/townKind.ts";

/** Forest west of x = 0, bare mountain east of x = 100, flat plain between. */
const land: KindLand = {
  plantAt: (x) => x < 0 || x > 100 ? { tree: true } : null,
  biomeName: (x) => x > 100 ? "Montagne" : "Plaine",
  naturalAt: () => 0,
};
const yes = () => true;

Deno.test("a forest town needs trees, and no bare mountain even with a few", () => {
  assert(suits(land, { x: -60, y: 0 }, "forest"));
  assert(!suits(land, { x: 60, y: 0 }, "forest"));
  assert(!suits(land, { x: 160, y: 0 }, "forest"));
  assert(suits(land, { x: 160, y: 0 }, "mountain"));
  assert(suits(land, { x: 60, y: 0 }, "meadow"), "a kind without a rule goes anywhere");
});

Deno.test("refused with a reason and the nearest good place; allowed when the land has none", () => {
  const no = kindRefused(land, { x: 60, y: 0 }, "forest", yes, yes)!;
  assert(no.why.includes("forêt"));
  assert(suits(land, no.at, "forest") && no.at.x < 60);
  assertEquals(kindRefused(land, { x: -60, y: 0 }, "forest", yes, yes), null);
  assertEquals(kindRefused(land, { x: 60, y: 0 }, "coast", yes, yes), null);
  assertEquals(kindRefused(land, { x: 60, y: 0 }, "forest", () => false, yes), null);
});

/** The high deck on the page: shown in the hand, and a boat sorted behind it. */
import { assert, assertEquals } from "@std/assert";
import type { GameState } from "../../../libs/engine/game/types.ts";
import { liftDecks, underDeck } from "../web/js/play/network/decks.ts";
import { pathThings } from "../web/js/play/network/paths.ts";
import { withRoute } from "../web/js/play/hand/paths.ts";

Deno.test("the hand shows the high deck it will raise", () => {
  const paths = { "0,0": "rail", "1,0": "rail", "2,0": "rail" } as GameState["paths"], s = { paths, bridges: { "1,0": true }, placed: [] } as unknown as GameState;
  const shown = withRoute(s, { good: [], bad: [], wet: [], kind: "rail", erase: false, links: [], on: () => true, decks: [{ x: 1, y: 0, level: 3 }] });
  assert(pathThings(shown, { level: () => 0 }).some((t) => t.label === "bridge_viaduct_rail_up3"));
});

Deno.test("water, boat, deck, train: a boat is sorted behind the deck until its stern is out", () => {
  const decks = { "0,0": 3, "1,0": 3, "2,0": 3 };
  const s = { paths: { "0,0": "rail", "1,0": "rail", "2,0": "rail", "3,0": "rail" }, bridges: { "0,0": true, "1,0": true, "2,0": true }, decks, placed: [] } as unknown as GameState;
  const things = liftDecks(pathThings(s, { level: () => 0 }), decks);
  assertEquals(things.map((t) => t.kind), ["sprite", "sprite", "sprite", "ground"]);
  // depth of the boat at (1, y), sailing to the viewer, against the deck tile (1, 0); a car stands on it at its own depth
  const deck = 1 + (things[1] as { behind: number }).behind, boat = (y: number) => 1 + y + underDeck(decks, 1, y);
  for (const y of [3, 2, 1, 0, -1, -1.5]) assert(boat(y) > deck, `under at ${y}`);
  assert(boat(-3) < deck, "out in front of it");
  assert(deck > 1 + 1.5, "the car, half its length on each side, is over the deck");
});

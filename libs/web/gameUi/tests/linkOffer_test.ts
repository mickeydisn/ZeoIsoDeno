/** A new link first proposes what the town asks for, never what it makes itself. */
import { assertEquals } from "@std/assert";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { linkOffer } from "../map/linkState.ts";

const rules = {
  settings: { townTransport: true },
  biomes: [{ id: "forest", gives: [{ id: "wood", n: 8 }] }],
  townLevels: [{ id: 1, wants: [] }, { id: 2, wants: [{ id: "wood", n: 5 }, { id: "plank", n: 30 }, { id: "bread", n: 20 }] }],
} as unknown as Rules;
const game = (store: string[]) => ({ placed: [{ built: true, store: store.map((id) => ({ id, n: 9 })) }], towns: [{ id: 1, biome: "forest", level: 1, stock: [], grows: [] }] }) as unknown as GameState;

Deno.test("the camp sends what the town wants and it has", () => {
  assertEquals(linkOffer(game(["wood", "bread"]), rules, 0, 1), "bread");
  assertEquals(linkOffer(game(["wood"]), rules, 0, 1), "plank", "nothing wanted in stock: the first thing wanted");
});

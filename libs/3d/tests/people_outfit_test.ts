/** What people wear: clothes by age, a colour and a tool by trade, the same person for the same citizen. */
import { assert, assertEquals, assertNotEquals } from "@std/assert";
import { clothes, type Look, lookKey, outfit, PATCH, TOOLS } from "../character/people/outfit.ts";
import { lookOfCitizen } from "../../../apps/game-3d/web/folk.ts";

const look = (more: Partial<Look> = {}): Look => ({ sex: "male", trade: "none", age: 1, v: 0, ...more });
const pieces = (l: Look) => outfit(l).worn.map(([piece]) => piece);

Deno.test("the clothes change with the age: hides, linen, wool, workshop, overalls, light suit", () => {
  assertEquals([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(clothes), [1, 1, 2, 2, 3, 3, 4, 4, 5, 6]);
  assert(pieces(look()).includes("fur"));
  assert(!pieces(look({ age: 3 })).includes("fur"));
  assertEquals(outfit(look({ age: 7 })).hat?.[0], "flat");
  assertEquals(outfit(look({ age: 9 })).hat?.[0], "helmet");
});

Deno.test("each trade is told by its colour and its tool or load", () => {
  for (const [trade, patch] of Object.entries(PATCH)) {
    if (trade === "none") continue;
    const wear = outfit(look({ trade: trade as Look["trade"] }));
    assert(wear.hat?.[1] === patch || wear.back?.[1] === patch || wear.worn.some(([, , tint]) => tint === patch), trade);
    assertEquals(wear.tool, TOOLS[trade as Look["trade"]]);
  }
});

Deno.test("women wear a long dress and no beard, men and women differ", () => {
  for (let age = 1; age <= 10; age++) {
    const wear = outfit(look({ sex: "female", age }));
    assert(wear.worn.some(([piece]) => piece === "dress"), `age ${age}`);
    assertEquals(wear.beard, undefined);
  }
  assertNotEquals(lookKey(look()), lookKey(look({ sex: "female" })));
});

Deno.test("the same citizen is always the same person; far away there are fewer faces", () => {
  assertEquals(lookOfCitizen("miner", 3, 41, 1), lookOfCitizen("miner", 3, 41, 1));
  const faces = new Set(Array.from({ length: 40 }, (_, id) => lookKey(lookOfCitizen("none", 1, id, 2))));
  assert(faces.size <= 4, `${faces.size}`);
});

import { assert, assertEquals } from "@std/assert";
import { animalsNear, herdAt, herdsNear, WILD_KINDS } from "../day/nourriture.ts";

Deno.test("herds: the land gives the same herds, of a known kind", () => {
  const a = herdsNear(12, 50, 50, 30), b = herdsNear(12, 50, 50, 30);
  assertEquals(a, b);
  assert(a.length > 3);
  for (const h of a) {
    assert(WILD_KINDS.includes(h.kind));
    assert(h.beasts.length >= 3 && h.beasts.length <= 6);
  }
});

Deno.test("herds: the beasts hunted are the beasts of the herds", () => {
  const all = herdsNear(12, 50, 50, 8).flatMap((h) => h.beasts);
  for (const b of animalsNear(12, 50, 50, 8)) assert(all.some((o) => o.x === b.x && o.y === b.y));
  assertEquals(herdAt(12, 3, 3), herdAt(12, 3, 3));
});

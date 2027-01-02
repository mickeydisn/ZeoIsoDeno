import { assertEquals } from "jsr:@std/assert@1";
import { arenaOf, balance, type Card, CARDS, cardsOf, complete, FACES, type Linked, type Role, type Sector, SIXTH_AT, slots } from "../web/js/linked/core.ts";
import { frontier, ringOf } from "../web/js/bigmap/grid.ts";
import { change, count } from "../web/js/bigmap/words.ts";
import type { DeckId } from "../web/js/decks/types.ts";
import { flowsOf, mapCards } from "../web/js/others/sector.ts";
import { best } from "../../../agent-tools/dungeon/linkedBalance.ts";

const sector = (id: string, role: Role, cards: Card[], stars: Sector["stars"] = 1): Sector => ({ id, at: [1, 0], role, cards, seed: 1, stars });
const map = (...sectors: Sector[]): Linked => ({ v: 1, sectors, science: 0 });

Deno.test("linked: a Rempart not yet held does not count", () => {
  assertEquals(balance(map(sector("a", "rempart", ["barrows"], 0))).goods.pierre, 1);
});
Deno.test("linked: who lacks something runs at half, never less", () => {
  const alone = map(sector("a", "foyers", ["feast1"])), b = balance(alone);
  assertEquals([...b.half], ["a"]);
  assertEquals(b.science, FACES.foyers.feast1.science / 2);
  assertEquals(b.short.repas! < 0, true);
});
Deno.test("linked: a sector without the deck its game needs does not count", () => {
  assertEquals([complete("rempart", ["fire1"]), complete("foyers", ["barrows"]), complete("fonderie", ["fire1"])], [false, false, false]);
  assertEquals([complete("rempart", ["barrows", "fire1"]), complete("foyers", ["fire1"]), complete("foyers", ["feast1"]), complete("fonderie", ["haul1"])], [true, true, true, true]);
  assertEquals(balance(map(sector("a", "rempart", ["fire1"]))).goods.fibres, 1);
});

Deno.test("linked: the science reached opens the sixth sector and stays", () => {
  assertEquals(slots(map()), 5);
  assertEquals(slots({ ...map(), science: SIXTH_AT }), 6);
});
Deno.test("linked: giving up a sector says who goes to half", () => {
  // (a map that holds, as the computer finds it: its numbers come from the rules)
  const held = best(1, cardsOf(1), 6).map.map((m, i) => sector(`${i}`, m.role, m.cards)), s = map(...held);
  assertEquals([...balance(s).half], []);
  const down = held.map((x) => change(s, x.id, null).down.length);
  assertEquals(down.some((n) => n > 0), true);
});
Deno.test("linked: the hexagons to conquer touch the Heart or a sector", () => {
  assertEquals(frontier([]).length, 6);
  assertEquals(frontier([[1, 0]]).length, 8);
  assertEquals([ringOf([2, -1]), count(2.5), count(-0.5)], [2, "2½", "−½"]);
});
Deno.test("linked: every sector has its arena, the same each time", () => {
  for (const a of CARDS) {
    for (const b of CARDS) {
      const s = sector("a", "rempart", a === b ? [a] : [a, b]), arena = arenaOf(s);
      // (without a dungeon among its cards, that of their age comes with them)
      assertEquals([...new Set(arena.decks)].sort(), [...new Set(["barrows", ...s.cards])].sort());
      assertEquals(arenaOf(s), arena);
    }
  }
});

Deno.test("an arena says what it imports and exports, from the decks its game lives on only", () => {
  const { flux, science } = FACES.foyers.fire1, flows = flowsOf("foyers", { decks: ["barrows", "fire1"] })!;
  assertEquals(Object.fromEntries([...flows.takes.map(([g, n]) => [g, -n]), ...flows.gives]), flux);
  assertEquals(flows.science, science);
  assertEquals(flowsOf("foundry", { decks: ["barrows"] }), undefined);
});
Deno.test("an arena laid on the map counts for two cards at most, of the ages reached", () => {
  const arena = { decks: ["haul4", "haul1", "haul2", "fire1"] as DeckId[] };
  assertEquals(mapCards("fonderie", arena), ["haul4", "haul1"]);
  assertEquals(mapCards("fonderie", arena, 1), ["haul1"]);
  assertEquals(mapCards("rempart", arena), []);
});

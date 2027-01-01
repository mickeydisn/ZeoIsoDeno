/** The trophies of the arenas: the sites won in each of the games, and the factories already scored. */
import { assertEquals } from "@std/assert";
import { FACES } from "../web/js/meta/faces.ts";
import { ARENA_GAMES, totalOf, wonOf, wonSites } from "../web/js/meta/won.ts";

const score = (arena: string, site: string, orders: number, of: number) => ({ arena, site, orders, of });

Deno.test("the sites won are counted by arena and by game; the worlds of a surprise are one arena", () => {
  const won = wonOf({ "arena a": ["dunes", "snow"], "arena b": ["dunes"], "city a": ["snow"], "horde c": [] });
  assertEquals(wonSites("arena", { id: "a~w2" }, won), ["dunes", "snow"]);
  assertEquals(wonSites("city", { id: "b" }, won), []);
  assertEquals(totalOf("arena", won), { arenas: 2, sites: 3 });
  assertEquals(totalOf("city", won), { arenas: 1, sites: 1 });
  assertEquals(totalOf("horde", won), { arenas: 0, sites: 0 });
});

Deno.test("a factory kept with all its orders served counts, once with what is written; one with orders left does not", () => {
  const won = wonOf({ "foundry a": ["dunes"] }, { x: score("a", "dunes", 4, 4), y: score("a", "snow", 3, 3), z: score("b", "dunes", 2, 4), w: score("c", "dunes", 0, 0) });
  assertEquals(wonSites("foundry", { id: "a" }, won), ["dunes", "snow"]);
  assertEquals(totalOf("foundry", won), { arenas: 1, sites: 2 });
});

Deno.test("each game that plays in an arena has its face", () => {
  assertEquals(ARENA_GAMES.map((g) => FACES[g].name), ["La Grande Arène", "Les Mauvais Coups", "La Fonderie", "Le Rempart", "Les Foyers", "Sept âges, une nuit"]);
});

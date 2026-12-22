import { assert, assertEquals } from "jsr:@std/assert@1";
import { mapData } from "../map/mapData.ts";
import { bookPages } from "../book/bookWindow.ts";
import { game, rules } from "../../../engine/game/tests/helpers.ts";

/** A part and a village of our own: the data of the later ages is written elsewhere. */
const world = () => ({
  ...rules,
  parts: [{ id: "p1", name: "Antenne", age: 1, item: "wood", fixed: "stone", text: "Une antenne.", distance: [1, 2] as [number, number] }],
  neighbours: [{ id: "v1", name: "Val", age: 9, biome: "x", text: "Des voisins.", wants: [], gives: [], trust: 1, distance: [1, 2] as [number, number] }],
});

Deno.test("map: the marks of the age reached, framed with the camp", () => {
  const d = mapData(game(), world());
  assertEquals(d.marks.map((m) => m.id), ["p1"]);
  const m = d.marks[0];
  assert(Math.abs(m.x - d.home.x) <= d.half && Math.abs(m.y - d.home.y) <= d.half);
});

Deno.test("book: what is not found is a silhouette", () => {
  const s = game();
  const page = () => bookPages(s, world()).find((p) => p.title === "Pièces de la capsule")!.cards[0];
  assertEquals(page().name, "???");
  s.found = { p1: 0 };
  assertEquals(page().name, "Antenne");
});

Deno.test("book: a craft level is reached when as many lands are linked", () => {
  const land = (id: string, item: string, home?: true) => ({ id, name: id, gives: [{ id: item, n: 1 }], ...(home ? { home } : {}) });
  const r = { ...world(), biomes: [land("meadow", "wood", true), land("hills", "stone")], recipes: [{ ...rules.recipes[0], in: [{ id: "stone", n: 1 }] }] };
  const s = game();
  const card = () => bookPages(s, r).find((p) => p.title === "Niveaux de fabrication")!.cards[0];
  assertEquals([card().name, card().known], ["Niveau 2", false]);
  s.towns = [{ id: 1, name: "Col", biome: "hills", x: 9, y: 9, level: 1, stock: [] }] as never;
  assertEquals(card().known, false);
  s.links = [{ id: 1, a: 0, b: 1 }] as never;
  assertEquals(card().known, true);
});

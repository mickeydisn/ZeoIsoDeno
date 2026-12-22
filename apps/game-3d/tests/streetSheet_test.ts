import { assertEquals } from "@std/assert";
import { streetTiles } from "../web/streetSheet.ts";

const stone = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, "stone" as const]));

Deno.test("streets: stone paths two tiles wide become a street from age 6, a single line stays a path", () => {
  const paths = stone(["0,0", "1,0", "0,1", "1,1", "5,5", "6,5", "7,5"]);
  assertEquals([...streetTiles({ paths, age: 6, bridges: {}, placed: [] })].sort(), ["0,0", "0,1", "1,0", "1,1"]);
  assertEquals(streetTiles({ paths, age: 5, bridges: {}, placed: [] }).size, 0);
});

/** The inventories of sounds, beings and nature on the real rules and sounds. */
import { assert, assertEquals } from "@std/assert";
import { beings } from "../web/beings/analysis.ts";
import type { Thing } from "../web/inventory/thing.ts";
import { nature } from "../web/nature/analysis.ts";
import { readFiles } from "../web/pages/guide.ts";
import { sounds } from "../web/sounds/analysis.ts";

const read = (dir: string) => {
  const url = new URL(`../../../iso-config/${dir}/`, import.meta.url);
  return Object.fromEntries([...Deno.readDirSync(url)].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.slice(0, -5), JSON.parse(Deno.readTextFileSync(new URL(e.name, url)))]));
};
const { rules, ages } = readFiles(read("game-rules"));
const check = (name: string, list: Thing[]) => {
  assertEquals(new Set(list.map((t) => t.id)).size, list.length);
  console.log(`${name} ${list.length}, not in the game: ${list.filter((t) => t.unused).map((t) => t.name).join(", ")}`);
};

Deno.test("sounds: every file once", () => {
  const files = read("game-sounds"), list = sounds(rules, files);
  assertEquals(list.length, Object.keys(files).length);
  check("sounds", list);
});
Deno.test("beings: each once", () => check("beings", beings(rules)));
Deno.test("nature: each once, a tree gives wood", () => {
  const list = nature(rules, ages.items, () => []);
  assert(list.find((t) => t.id === "nat:arbre_oak")!.items.includes("wood"));
  check("nature", list);
});

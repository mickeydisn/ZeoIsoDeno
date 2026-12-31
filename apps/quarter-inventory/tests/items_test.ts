/** The inventory of the items, on the real rules: every item once, with its makers and users. */
import { assert, assertEquals } from "@std/assert";
import { readFiles } from "../web/pages/guide.ts";
import { itemsOf, noMaker } from "../web/items/analysis.ts";

const DIR = new URL("../../../iso-config/game-rules/", import.meta.url);
const files = Object.fromEntries([...Deno.readDirSync(DIR)].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.slice(0, -5), JSON.parse(Deno.readTextFileSync(new URL(e.name, DIR)))]));

Deno.test("items: each once, with what makes it, what takes it and who asks for it", () => {
  const { rules, ages } = readFiles(files), list = itemsOf(rules, ages.items), by = new Map(list.map((e) => [e.id, e]));
  assertEquals(list.length, rules.items.length);
  const r = rules.recipes[0];
  assert(by.get(r.out.id)!.made.some((l) => l.ref === r.id && l.items.length === r.in.length));
  assert(by.get(r.in[0].id)!.used.some((l) => l.ref === r.id && l.items[0].id === r.out.id));
  const v = rules.neighbours![0];
  assert(by.get(v.exchanges[0].want.id)!.asked.some((l) => l.ref === v.id));
  console.log(`items ${list.length}, no maker ${list.filter(noMaker).map((e) => e.id)}, no use ${list.filter((e) => !e.used.length && !e.asked.length && !e.tool).map((e) => e.id)}`);
});

/** An underground belt in the rules: drawn across a rail and a house, carried, saved, paid and taken off. */
import { assert, assertEquals } from "@std/assert";
import { beltState } from "../machines/belts.ts";
import { checkRules } from "../rules.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce } from "../state.ts";
import type { GameState, Placed } from "../types.ts";

const raw = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/rules.json", import.meta.url)));
const build = (id: string, more: Record<string, unknown>) => ({ id, name: id, building: id, look: id, role: "other", age: 1, seconds: 1, cost: [], ...more });
const rules = checkRules({
  ...raw,
  settings: { ...raw.settings, pathKinds: { earth: { speed: 1 }, rail: { speed: 3 }, strap: { speed: 1, item: "iron_ingot", n: 1 }, belt: { speed: 1, item: "iron_ingot", n: 1 } } },
  items: [...raw.items, { id: "iron_ingot", name: "fer", stack: 100 }],
  builds: [...raw.builds, build("house", {}), build("store", { role: "depot", capacity: 1000 })],
}).rules;

const put = (s: GameState, id: string, x: number, y: number, store: Placed["store"] = []): Placed => {
  const p: Placed = { id: s.nextId++, build: id, x, y, r: 0, cells: [{ x, y }], progress: 1, built: true, store, input: [], worker: null, supply: null };
  s.placed.push(p);
  return p;
};
const line = (n: number) => Array.from({ length: n }, (_, x) => ({ x, y: 0 }));
const iron = (s: GameState) => s.inventory.slots.reduce((a, x) => a + (x?.id === "iron_ingot" ? x.n : 0), 0);

function laid(): GameState {
  let s = newGame(rules, { seed: 1, start: { x: 0, y: 9 }, arrival: { x: -100, y: 0 } });
  s.inventory = { size: 10, slots: [{ id: "iron_ingot", n: 50 }] };
  s.paths = { "2,0": "rail" };
  put(s, "store", -1, 0, [{ id: "wood", n: 40 }]);
  put(s, "house", 3, 0);
  put(s, "store", 8, 0);
  s = reduce(s, { type: "path", tiles: line(8), on: true, kind: "strap" }, rules).state;
  return s;
}

Deno.test("underground belt: drawn across a rail and a house, the two go under, every tile is paid", () => {
  const s = laid();
  assertEquals(s.belts!.length, 1);
  assertEquals(s.belts![0].tiles.length, 8);
  assertEquals(s.belts![0].under, ["2,0", "3,0"]);
  assertEquals([s.paths["2,0"], s.paths["3,0"]], ["rail", undefined]);
  assertEquals(iron(s), 42);
  assert(!beltState(s, rules, s.belts![0]).why);
});

Deno.test("underground belt: the pieces come out on the other side, and an old save and a new one open", () => {
  let s = laid();
  for (let i = 0; i < 200; i++) s = reduce(s, { type: "tick", dt: 0.25 }, rules).state;
  assert(s.placed[2].store.some((x) => x.id === "wood" && x.n > 0), "the far store got wood");
  const again = parse(serialize(s)).state!;
  assertEquals(again.belts![0].under, ["2,0", "3,0"]);
  assertEquals(again.belts![0].tiles, s.belts![0].tiles);
  const old = JSON.parse(serialize(s));
  for (const b of old.belts) delete b.under;
  assert(parse(JSON.stringify(old)).state, "a save with no hidden tile still opens");
});

Deno.test("underground belt: a mouth taken off takes the hidden tiles, half the iron comes back", () => {
  const s = reduce(laid(), { type: "path", tiles: [{ x: 4, y: 0 }], on: false }, rules).state;
  assertEquals(s.belts!.map((b) => [b.tiles.length, b.under]), [[2, undefined], [3, undefined]]);
  assertEquals(iron(s), 42 + 1); // half of the mouth and of the two hidden tiles
  assertEquals(s.paths["2,0"], "rail");
});

Deno.test("underground belt: 500 tiles of line run, the time of a step is said", () => {
  let s = laid();
  const tiles = Array.from({ length: 500 }, (_, i) => `${i % 50},${20 + Math.floor(i / 50) * 3}`);
  s.paths = { ...s.paths, ...Object.fromEntries(tiles.map((k) => [k, "strap" as const])) };
  s.belts = [...s.belts!, ...Array.from({ length: 10 }, (_, n) => ({ tiles: tiles.slice(n * 50, n * 50 + 50), acc: 0, line: Array.from({ length: 150 }, (_, i): [string, number] => ["wood", 49 - i * 0.3]) }))];
  for (let i = 0; i < 40; i++) s = reduce(s, { type: "tick", dt: 0.05 }, rules).state;
  const t = performance.now();
  for (let i = 0; i < 200; i++) s = reduce(s, { type: "tick", dt: 0.05 }, rules).state;
  const each = (performance.now() - t) / 200;
  console.log(`500 tiles, 1500 pieces: ${each.toFixed(3)} ms a step (whole tick)`);
  assertEquals(s.belts!.length, 11); // the time is only said: a test never depends on real time
});

import { assert, assertEquals } from "@std/assert";
import { parse, serialize } from "../saves/save.ts";
import { newGame, STATE_VERSION } from "../state.ts";
import { act, camp, give, game, pass, rules } from "./helpers.ts";

/** A rich state: a camp at work, a craft queue, a research in progress, a plant cut. */
function rich() {
  let s = pass(camp().state, 120).state;
  s = give(s, { fiber: 18, tablet: 2 });
  s = act(s, { type: "craft", recipe: "rope", n: 5 }).state;
  s = act(s, { type: "research", unlock: "hotte" }).state;
  s = pass(act(s, { type: "harvest", x: 1, y: 1, sheet: "VoxTree", label: "vox_tree_oak" }).state, 5).state;
  return s;
}

Deno.test("save: parse(serialize(s)) is the same state", () => {
  const s = rich();
  assert(s.citizens.length === 1 && s.queue.length > 0 && s.research && Object.keys(s.paths).length > 0);
  const back = parse(serialize(s));
  assertEquals(back.problems, []);
  assertEquals(back.state, s);
  // and the game goes on identically from the loaded one
  const a = pass(s, 30).state, b = pass(back.state!, 30).state;
  assertEquals(a, b);
});

Deno.test("save: a new game round-trips too", () => {
  const s = game();
  assertEquals(parse(serialize(s)).state, s);
});

Deno.test("save: a damaged text gives no state and a reason, never an exception", () => {
  for (const bad of ["", "{", "not json", "[]", "null", "42", '"x"', '{"version":"1"}', '{"version":0}']) {
    const r = parse(bad);
    assertEquals(r.state, null, bad);
    assert(r.problems.length > 0, bad);
  }
  // a save from a game that is newer than this one
  const newer = parse('{"version":99}');
  assertEquals(newer.state, null);
  assert(newer.problems[0].includes("newer"));
});

Deno.test("save: a half-damaged save is repaired, and every repair is listed", () => {
  const s = rich();
  const raw = JSON.parse(serialize(s));
  raw.inventory.slots.push({ id: 5, n: "x" }); // a bad stack
  raw.citizens[0].home = 9999; // a home that does not exist
  raw.paths["a,b"] = true; // a bad key
  raw.paths["7,7"] = "yes"; // a bad value
  raw.placed.push({ build: "hut" }); // a building with nothing
  raw.harvested["2,2"] = "later";
  raw.stats.recent.push("nonsense");
  delete raw.time;
  raw.age = "two";
  const r = parse(JSON.stringify(raw));
  assert(r.state !== null);
  const text = r.problems.join("\n");
  for (const part of ["inventory.slots", "citizens", "paths", "placed", "harvested", "time", "age"]) assert(text.includes(part), `${part} not named in:\n${text}`);
  const g = r.state!;
  assertEquals(g.citizens.length, 0); // a citizen with no home is gone, the others stay
  assertEquals(Object.keys(g.paths).length, Object.keys(s.paths).length);
  assertEquals(g.placed.length, s.placed.length);
  assertEquals(g.time, 0);
  assertEquals(g.age, 1);
  // the repaired game plays on
  const next = pass(g, 20).state;
  assert(next.time >= 20);
});

Deno.test("save: a post whose worker is gone is free again, a worker whose post is gone has no job", () => {
  const s = pass(camp().state, 90).state;
  const raw = JSON.parse(serialize(s));
  raw.citizens = [];
  const r = parse(JSON.stringify(raw)).state!;
  assert(r.placed.every((p) => p.worker === null));
  const raw2 = JSON.parse(serialize(s));
  raw2.placed = raw2.placed.filter((p: { build: string }) => p.build !== "gatherer");
  const r2 = parse(JSON.stringify(raw2)).state!;
  assertEquals(r2.citizens[0].job, null);
  assert(rules.items.length > 0);
});

Deno.test("save: an old save of the nine ages comes to the seven ages, once", () => {
  const old = (age: number, version = 9) => JSON.stringify({ ...JSON.parse(serialize(newGame(rules))), version, age, ageAt: { 2: 10, 5: 50, 6: 60, 7: 70, 8: 80 }, placed: [{ id: 700, build: "totem", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age, progress: 1, built: true, store: [], input: [], worker: null, supply: null }] });
  assertEquals([1, 2, 4, 5, 6, 7, 8, 9].map((a) => parse(old(a)).state!.age), [1, 2, 4, 5, 5, 6, 6, 7]);
  const got = parse(old(8)).state!;
  assertEquals([got.version, got.placed[0].age, got.ageAt], [STATE_VERSION, 6, { 2: 10, 5: 50, 6: 70 }]);
  // saved and read again: nothing moves
  assertEquals(parse(serialize(got)).state!.age, 6);
  assertEquals(parse(old(6, 10)).state!.age, 6);
});

Deno.test("save: the pieces an older research opened stay open", () => {
  const old = (version: number) => JSON.stringify({ ...JSON.parse(serialize(newGame(rules))), version, unlocks: ["entrepot", "verrerie"] });
  assertEquals(parse(old(10)).state!.unlocks, ["entrepot", "verrerie", "piece_strong", "piece_barn", "piece_market", "piece_salt"]);
  assertEquals(parse(old(STATE_VERSION)).state!.unlocks, ["entrepot", "verrerie"]);
});

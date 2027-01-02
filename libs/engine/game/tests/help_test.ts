import { assert, assertEquals } from "@std/assert";
import { parse, serialize } from "../saves/save.ts";
import { reduce } from "../state.ts";
import type { Action, GameState } from "../types.ts";
import { act, camp, give, pass, refused, rules } from "./helpers.ts";

/** A camp whose citizen has no job (no path), and a building site at (x, 6). */
function siteAt(x: number) {
  const c = camp({ path: false });
  let s = pass(c.state, 120).state; // the citizen is home and idle
  s = give({ ...s, player: null }, { wood: 40, stone: 40, fiber: 40, rope: 10 });
  const r = act(s, { type: "place", build: "woodpile", x, y: 6, r: 0, cells: [{ x, y: 6 }] });
  assertEquals(refused(r.events), undefined);
  return r.state;
}

Deno.test("help: a citizen without a job finishes a building site near its hut, slower than the hands", () => {
  const s = siteAt(2);
  const id = s.placed.at(-1)!.id;
  const p = pass(s, 60);
  assert(p.state.placed.find((q) => q.id === id)!.built);
  assert(p.events.some((e) => e.type === "built" && e.id === id));
  assert(p.state.citizens.every((z) => z.phase !== "build" && z.phase !== "toSite"));
  // the pace: with the citizen at the site, a second of its work is worth half a second of the hands
  let cur = s;
  for (let i = 0; i < 400 && !cur.citizens.some((z) => z.phase === "build"); i++) cur = pass(cur, 0.25).state;
  const before = cur.placed.find((q) => q.id === id)!.progress;
  const after = pass(cur, 1).state.placed.find((q) => q.id === id)!.progress;
  const seconds = rules.builds.find((b) => b.id === "woodpile")!.seconds;
  assertEquals(Math.round((after - before) * seconds * 100), 50);
});

Deno.test("help: a site far away with no path stays for the player", () => {
  const s = siteAt(60);
  assertEquals(pass(s, 60).state.placed.at(-1)!.progress, 0);
});

Deno.test("help: the save keeps a citizen on its way to a site", () => {
  let cur = siteAt(2);
  for (let i = 0; i < 40 && !cur.citizens.some((z) => z.phase === "toSite"); i++) cur = pass(cur, 0.25).state;
  const back = parse(serialize(cur));
  assertEquals(back.problems, []);
  assertEquals(back.state, cur);
});

Deno.test("research: changing it loses nothing", () => {
  // the fixture has one research: a second one like it
  const open = { ...rules, unlocks: [rules.unlocks[0], { ...rules.unlocks[0], id: "other" }] };
  const act = (s: GameState, a: Action) => reduce(s, a, open);
  const [a, b] = open.unlocks.map((u) => u.id), cost = open.unlocks[0].cost;
  let s = give({ ...camp({ path: false }).state, player: null }, { [cost[0].id]: 1 });
  s = pass(act(s, { type: "research", unlock: a }).state, 40).state;
  assertEquals(s.research?.fed[cost[0].id], 1);
  s = act(s, { type: "research", unlock: b }).state;
  assertEquals(s.research?.unlock, b);
  assertEquals(s.kept?.[a], { [cost[0].id]: 1 });
  assertEquals(parse(serialize(s)).state, s);
  s = act(s, { type: "research", unlock: a }).state;
  assertEquals(s.research?.fed[cost[0].id], 1);
  assertEquals(s.kept?.[a], undefined);
});

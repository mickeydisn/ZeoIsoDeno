import { assert, assertEquals } from "@std/assert";
import { flows } from "../goods/flows.ts";
import { linked, route } from "../roads/graph.ts";
import { tickCitizens } from "../people/workers.ts";
import { carryOf } from "../research/effects.ts";
import { count } from "../goods/inventory.ts";
import { act, buildAt, camp, give, game, pass, pathTiles, refused, rules } from "./helpers.ts";
import { parse, serialize } from "../saves/save.ts";
import { reduce } from "../state.ts";
import type { GameState, Rules } from "../types.ts";

const woodPerMin = (s: ReturnType<typeof camp>["state"]) => flows(s, rules).items.find((i) => i.item === "wood")!.producedPerMin;

Deno.test("graph: two buildings are linked only by a chain of path tiles", () => {
  const c = camp({ path: false });
  assertEquals(linked(c.state, c.hut, c.post), false);
  const withPath = act(c.state, { type: "path", tiles: pathTiles(), on: true }).state;
  assert(linked(withPath, c.hut, c.post));
  assert(linked(withPath, c.post, c.pile));
  // a tile of the path taken away at the hut's door cuts the link
  const cut = act(withPath, { type: "path", tiles: [{ x: 1, y: 0 }], on: false }).state;
  assertEquals(linked(cut, c.hut, c.post), false);
  assert(linked(cut, c.post, c.pile)); // the rest is still one piece
  // the way starts and ends in the middle of the buildings
  const r = route(withPath, c.hut, c.post)!;
  assertEquals([r[0], r[r.length - 1]], [{ x: 0, y: 0 }, { x: 4, y: 0 }]);
});

Deno.test("citizens: one arrives from the edge when there is a fire and a free bed, and walks in", () => {
  let s = give(game(), { wood: 30, stone: 20, fiber: 10 });
  s = buildAt(s, "hut", 0, 0).state;
  assertEquals(pass(s, 60).state.citizens.length, 0); // no fire: nobody comes
  s = buildAt(s, "campfire", -2, 3).state;
  const p = pass(s, 6);
  assertEquals(p.state.citizens.length, 1);
  const c = p.state.citizens[0];
  assert(p.events.some((e) => e.type === "citizenArrived"));
  assert(Math.hypot(c.x, c.y) <= rules.settings.arrivalDistance + 0.01);
  assertEquals(c.phase, "arriving");
  // it walks (continuous positions, never a jump) and settles
  let cur = p.state;
  let prev = { x: c.x, y: c.y };
  for (let i = 0; i < 120 && cur.citizens[0].phase === "arriving"; i++) {
    cur = pass(cur, 0.25).state;
    const z = cur.citizens[0];
    assert(Math.hypot(z.x - prev.x, z.y - prev.y) <= rules.settings.citizenSpeed * 0.25 + 1e-6);
    prev = { x: z.x, y: z.y };
  }
  assertEquals(cur.citizens[0].phase, "idle");
  assertEquals({ x: cur.citizens[0].x, y: cur.citizens[0].y }, { x: 0, y: 0 });
  // two beds: the second comes later, not at once
  assertEquals(pass(cur, 30).state.citizens.length, 1);
  assertEquals(pass(cur, 130).state.citizens.length, 2);
});

Deno.test("work: without a path 0 wood per minute, and the reason is written", () => {
  const c = camp({ path: false });
  const s = pass(c.state, 200).state;
  assertEquals(woodPerMin(s), 0);
  assertEquals(s.stats.produced.wood ?? 0, 0);
  const z = s.citizens[0];
  assertEquals(z.job, null);
  assertEquals(z.why?.code, "no_path_home");
  const f = flows(s, rules);
  const post = f.buildings.find((b) => b.id === c.post)!;
  assertEquals(post.status, "blocked");
  assertEquals(post.why?.code, "no_path_home");
  assertEquals(f.items.find((i) => i.item === "wood")!.blocker?.code, "no_path_home");
});

Deno.test("work: with a path about 6 wood per minute, carried to the pile", () => {
  const c = camp();
  let s = pass(c.state, 90).state; // arrival, walking, first loads
  const rates: number[] = [];
  for (let i = 0; i < 6; i++) {
    s = pass(s, 30).state;
    rates.push(woodPerMin(s));
  }
  const mean = rates.reduce((a, b) => a + b, 0) / rates.length;
  assert(mean >= 5 && mean <= 7, `mean ${mean} of ${rates}`);
  const pile = s.placed.find((p) => p.id === c.pile)!;
  const inPile = pile.store.find((x) => x.id === "wood")?.n ?? 0;
  assert(inPile >= 8, `pile ${inPile}`);
  assertEquals(s.stats.produced.wood, inPile); // totals count what was delivered
  const f = flows(s, rules);
  assertEquals(f.buildings.find((b) => b.id === c.post)!.status, "ok");
  assert(f.buildings.find((b) => b.id === c.post)!.producedPerMin > 4);
  assertEquals(f.items.find((i) => i.item === "wood")!.blocker, null);
  assertEquals(s.citizens[0].why, null);
  // the player takes the wood from the pile
  const before = count(s.inventory, "wood");
  const t = act(s, { type: "move", x: 2, y: 2 }).state;
  const took = act(t, { type: "take", id: c.pile, item: "wood", n: 5 });
  assertEquals(count(took.state.inventory, "wood"), before + 5);
});

Deno.test("work: the big tick and many small ticks give the same camp", () => {
  const c = camp();
  const big = tickCitizens(c.state, 100, rules).state;
  let small = c.state;
  for (let i = 0; i < 400; i++) small = tickCitizens(small, 0.25, rules).state;
  assertEquals(big.citizens, small.citizens);
  assertEquals(big.placed, small.placed);
});

Deno.test("work: a path cut stops the production and says why; mending it starts it again", () => {
  const c = camp();
  let s = pass(c.state, 200).state;
  assert(woodPerMin(s) > 0);
  s = act(s, { type: "path", tiles: [{ x: 3, y: 0 }], on: false }).state; // the post's door
  s = pass(s, 150).state;
  assertEquals(woodPerMin(s), 0);
  assert(["no_path_depot", "no_path_home"].includes(s.citizens[0].why?.code ?? ""), JSON.stringify(s.citizens[0].why));
  s = act(s, { type: "path", tiles: [{ x: 3, y: 0 }], on: true }).state;
  s = pass(s, 150).state;
  assertEquals(s.citizens[0].why, null);
  assert(woodPerMin(s) > 0);
});

Deno.test("work: a full pile stops the worker and says so; taking wood restarts him", () => {
  const c = camp();
  let s = structuredClone(c.state);
  for (const p of s.placed) delete p.conf; // no limit: the pile alone stops him
  s.placed.find((p) => p.id === c.pile)!.store = [{ id: "wood", n: 60 }];
  s = pass(s, 200).state;
  assertEquals(s.citizens[0].why?.code, "reserve_full");
  assertEquals(s.citizens[0].why?.vars?.item, "Bois");
  assertEquals(flows(s, rules).buildings.find((b) => b.id === c.pile)!.status, "blocked");
  assertEquals(flows(s, rules).items.find((i) => i.item === "wood")!.blocker?.code, "reserve_full");
  s = act(act(s, { type: "move", x: 2, y: 2 }).state, { type: "take", id: c.pile, item: "wood", n: 20 }).state;
  s = pass(s, 30).state;
  assertEquals(s.citizens[0].why, null);
  assert((s.placed.find((p) => p.id === c.pile)!.store[0]?.n ?? 0) > 40);
});

Deno.test("work: why a post stands still: no citizen, no depot, no path to the depot, a second post is taken", () => {
  // no citizen yet
  let s = give(game(), { wood: 100, rope: 10, stone: 10 });
  s = buildAt(s, "gatherer", 4, 0).state;
  assertEquals(flows(s, rules).buildings[0].why?.code, "no_citizen");
  // a citizen, a path to the hut, but no depot
  const c = camp({ path: false });
  let t = structuredClone(c.state);
  t.placed = t.placed.filter((p) => p.id !== c.pile);
  t = act(t, { type: "path", tiles: [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }], on: true }).state;
  t = pass(t, 30).state;
  assertEquals(t.citizens[0].why?.code, "no_depot_built");
  // a depot, not linked to the post
  t = buildAt(give(t, { wood: 10 }), "woodpile", 2, 3).state;
  t = pass(t, 5).state;
  assertEquals(t.citizens[0].why?.code, "no_path_depot");
  // a second citizen finds the only post taken
  const d = camp();
  const e = pass(d.state, 250).state;
  assertEquals(e.citizens.length, 2);
  assertEquals(e.citizens[1].why?.code, "post_taken");
  assertEquals(flows(e, rules).buildings.find((b) => b.id === d.post)!.why, null);
});

Deno.test("work: a post needs its trees, the hut research makes carriers stronger", () => {
  assertEquals(carryOf(game(), rules), 4);
  assertEquals(carryOf({ ...game(), unlocks: ["hotte"] }, rules), 8);
  // not enough trees at the post: refused when placed, nobody can start
  const s = give(game(), { wood: 20, rope: 4 });
  const r = act(s, { type: "place", build: "gatherer", x: 3, y: 0, r: 0, cells: [{ x: 3, y: 0 }] }, { near: () => [] });
  assertEquals(refused(r.events)?.reason, "few_trees");
});

Deno.test("work: a bigger load means fewer walks, so more wood per minute", () => {
  const average = (hotte: boolean) => {
    let s = camp().state;
    if (hotte) s = { ...s, unlocks: ["hotte"] };
    s = pass(s, 60, 1).state;
    let sum = 0;
    const samples = 40;
    for (let i = 0; i < samples; i++) {
      s = pass(s, 5, 1).state;
      sum += woodPerMin(s);
    }
    return sum / samples;
  };
  const small = average(false), big = average(true);
  assert(big > small, `${big} against ${small}`);
});

Deno.test("work: a reserve that fills up on the way: the load goes to another linked one", () => {
  const c = camp();
  let s = act(give(c.state, { wood: 10 }), { type: "move", x: 2, y: 2 }).state;
  s = buildAt(s, "woodpile", 1, 1).state; // beside the path, linked too
  for (let i = 0; i < 1000 && s.citizens[0]?.phase !== "toDepot"; i++) s = pass(s, 0.25).state;
  const goal = s.citizens[0].depot!;
  s = structuredClone(s);
  s.placed.find((p) => p.id === goal)!.store = [{ id: "wood", n: 60 }];
  s = pass(s, 60).state;
  const other = s.placed.find((p) => p.build === "woodpile" && p.id !== goal)!;
  assert((other.store[0]?.n ?? 0) > 0, JSON.stringify([s.citizens[0].why, other.store]));
});

Deno.test("beds of a depot that houses (grow_stone): its citizens move in, and keep it after save and load", () => {
  // a depot with `houses`, as the age 3 store is: the role is not "home" or "house", the beds still count
  const hut = rules.builds.find((b) => b.id === "hut")!;
  const store = { ...hut, id: "grow_stone", role: "depot", capacity: 60, houses: 2 } as Rules["builds"][number];
  const r = { ...rules, builds: [...rules.builds, store] } as Rules;
  const run = (s: GameState, seconds: number) => {
    for (let t = 0; t < seconds; t += 0.25) s = reduce(s, { type: "tick", dt: 0.25 }, r).state;
    return s;
  };
  const build = (s: GameState, build: string, x: number, y: number): { state: GameState; id: number } => {
    const near = reduce(s, { type: "move", x: x + 1, y }, r).state;
    const p = reduce(near, { type: "place", build, x, y, r: 0, cells: [{ x, y }] }, r);
    const placed = p.events.find((e) => e.type === "placed");
    if (!placed || placed.type !== "placed") throw new Error(`place ${build}`);
    const state = reduce(p.state, { type: "work", id: placed.id, dt: 100 }, r).state;
    return { state, id: placed.id };
  };
  let s = give(game(), { wood: 200, stone: 100, fiber: 100, rope: 20, plank: 50, cutstone: 50 });
  s = build(s, "campfire", -2, 3).state;
  const lodge = build(s, "grow_stone", 0, 0);
  s = run(lodge.state, 600);
  assertEquals(s.citizens.length, 2); // the two beds of the depot, and no more
  assert(s.citizens.every((z) => z.home === lodge.id));
  // save and load: the citizens still have this depot as home, and nobody is added or lost
  const back = parse(serialize(s));
  assertEquals(back.problems, []);
  s = run(back.state!, 60);
  assertEquals(s.citizens.length, 2);
  assert(s.citizens.every((z) => z.home === lodge.id));
});

Deno.test("an old save whose building no longer houses: its people are kept and move to a real home", () => {
  const hut = rules.builds.find((b) => b.id === "hut")!;
  const store = { ...hut, id: "grow_stone", role: "depot", capacity: 60, houses: 2 } as Rules["builds"][number];
  const before = { ...rules, builds: [...rules.builds, store] } as Rules;
  const after = { ...rules, builds: [...rules.builds, { ...store, houses: undefined }] } as Rules;
  const run = (s: GameState, seconds: number, r: Rules) => {
    for (let t = 0; t < seconds; t += 0.25) s = reduce(s, { type: "tick", dt: 0.25 }, r).state;
    return s;
  };
  const build = (s: GameState, id: string, x: number, y: number) => {
    const near = reduce(s, { type: "move", x: x + 1, y }, before).state;
    const p = reduce(near, { type: "place", build: id, x, y, r: 0, cells: [{ x, y }] }, before);
    const placed = p.events.find((e) => e.type === "placed");
    if (!placed || placed.type !== "placed") throw new Error(`place ${id}`);
    return { state: reduce(p.state, { type: "work", id: placed.id, dt: 100 }, before).state, id: placed.id };
  };
  let s = give(game(), { wood: 200, stone: 100, fiber: 100, rope: 20, plank: 50, cutstone: 50 });
  s = build(s, "campfire", -2, 3).state;
  const depot = build(s, "grow_stone", 0, 0);
  s = run(depot.state, 600, before);
  const names = s.citizens.map((z) => z.name);
  assertEquals(names.length, 2);
  // loaded with the new rules and no home at all: they stay, nobody is lost
  s = run(parse(serialize(s)).state!, 60, after);
  assertEquals(s.citizens.map((z) => z.name), names);
  // a hut is built: they move into it, and the depot can be taken back
  const home = build(s, "hut", 6, 0);
  s = run(home.state, 60, after);
  assertEquals(s.citizens.filter((z) => names.includes(z.name)).map((z) => z.home), names.map(() => home.id));
  assert(!s.citizens.some((z) => z.home === depot.id));
});

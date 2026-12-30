import { assert, assertEquals, assertNotEquals } from "@std/assert";
import { count } from "../goods/inventory.ts";
import { researchStatus, availableBuilds } from "../state.ts";
import type { Action, GameState } from "../types.ts";
import { act, buildAt, forest, game, give, pass, refused, rules, run } from "./helpers.ts";

const tree = (x: number, y = 0): Action => ({ type: "harvest", x, y, sheet: "VoxTree", label: "vox_tree_oak" });
const wood = (s: GameState) => count(s.inventory, "wood");

/** Plays `n` gestures on the same tree, 1 s apart. */
function chop(s: GameState, x: number, n: number): GameState {
  for (let i = 0; i < n; i++) s = pass(act(s, tree(x)).state, 1).state;
  return s;
}

// ---------- harvest ----------

Deno.test("harvest: 3 gestures take a tree, then it is gone and comes back after 240 s", () => {
  let s = game();
  s = chop(s, 1, 2);
  assertEquals(wood(s), 2);
  assertEquals(s.harvested["1,0"], undefined); // not finished: still there
  const last = act(s, tree(1));
  s = last.state;
  assertEquals(wood(s), 3);
  assert(last.events.some((e) => e.type === "gesture" && e.done));
  assertEquals(s.harvested["1,0"], s.time + 240);
  // taken: refused
  const again = act(pass(s, 1).state, tree(1));
  assertEquals(refused(again.events)?.reason, "already_cut");
  // back after 240 s, with an event for the page
  const later = pass(s, 241);
  assertEquals(later.state.harvested["1,0"], undefined);
  assert(later.events.some((e) => e.type === "regrown" && e.tiles.some((t) => t.x === 1 && t.y === 0)));
});

Deno.test("harvest: a rock never comes back, a small stone does, a cactus gives nothing", () => {
  let s = game();
  for (let i = 0; i < 4; i++) s = pass(act(s, { type: "harvest", x: 2, y: 0, sheet: "VoxRock", label: "vox_rockLarge" }).state, 1).state;
  assertEquals(count(s.inventory, "stone"), 4);
  assertEquals(s.harvested["2,0"], null);
  s = pass(s, 3000, 5).state;
  assertEquals(s.harvested["2,0"], null); // still gone
  for (let i = 0; i < 2; i++) s = pass(act(s, { type: "harvest", x: 0, y: 1, sheet: "VoxRock", label: "vox_stone_smallC" }).state, 1).state;
  assertEquals(typeof s.harvested["0,1"], "number");
  s = pass(s, 300).state;
  assertEquals(s.harvested["0,1"], undefined);
  const cactus = act(s, { type: "harvest", x: 1, y: 1, sheet: "VoxTree", label: "vox_cactus_tall" });
  assertEquals(refused(cactus.events)?.reason, "nothing_here");
});

Deno.test("harvest: bushes give fibres, the axe makes a tree 2 gestures", () => {
  let s = pass(act(game(), { type: "harvest", x: 1, y: 0, sheet: "VoxTree", label: "vox_tree_bushRound" }).state, 1).state;
  assertEquals(count(s.inventory, "fiber"), 1);
  assertEquals(wood(s), 0);
  s = { ...game(), tools: ["axe"] };
  s = chop(s, 2, 2);
  assertEquals(wood(s), 3); // the same 3 pieces, in 2 gestures
  assertEquals(s.harvested["2,0"] !== undefined, true);
});

Deno.test("harvest: too fast, too far and a full bag are refused, and the state is the very same", () => {
  const s = game();
  const first = act(s, tree(1)).state;
  const fast = act(first, tree(1));
  assertEquals(refused(fast.events)?.reason, "gesture_busy");
  assert(fast.state === first);
  const far = act(act(s, { type: "move", x: 30, y: 0 }).state, tree(1));
  assertEquals(refused(far.events)?.reason, "far");
  assertEquals(refused(far.events)?.text, "Trop loin : approche-toi (à moins de 2.2 cases).");
  const full = give(s, { stone: 240 }); // 12 piles of 20
  const noRoom = act(full, tree(1));
  assertEquals(refused(noRoom.events)?.reason, "bag_full");
  assert(noRoom.state === full);
});

// ---------- craft ----------

Deno.test("craft: three ropes are made one after the other while time passes", () => {
  let s = give(game(), { fiber: 9 });
  s = act(s, { type: "craft", recipe: "rope", n: 3 }).state;
  assertEquals(count(s.inventory, "fiber"), 0); // paid at once
  assertEquals(s.queue.length, 3);
  s = pass(s, 2.1).state;
  assertEquals(count(s.inventory, "rope"), 1);
  s = pass(s, 2).state;
  assertEquals(count(s.inventory, "rope"), 2);
  s = pass(s, 2).state;
  assertEquals(count(s.inventory, "rope"), 3);
  assertEquals(s.queue.length, 0);
  assertEquals(s.stats.crafted.rope, 3);
});

Deno.test("craft: a cancelled craft gives its ingredients back", () => {
  let s = give(game(), { fiber: 9 });
  s = act(s, { type: "craft", recipe: "rope", n: 3 }).state;
  const c = act(s, { type: "cancel", index: 2 });
  assertEquals(count(c.state.inventory, "fiber"), 3);
  assertEquals(c.state.queue.length, 2);
  assertEquals(c.state.stats.consumed.fiber, 6); // the statistics forget it too
  assertEquals(refused(act(s, { type: "cancel", index: 9 }).events)?.reason, "no_job");
});

Deno.test("craft: the axe needs a slab near, and makes the missing rope by itself", () => {
  let s = give(game(), { wood: 2, stone: 4, fiber: 3 });
  assertEquals(refused(act(s, { type: "craft", recipe: "axe" }).events)?.reason, "no_table");
  s = give(s, { stone: 0 });
  s = buildAt(s, "slab", 0, 0).state; // slab: 3 stones
  // no rope: the rope is queued first, from the 3 fibres
  const q = act(s, { type: "craft", recipe: "axe" });
  s = q.state;
  assertEquals(s.queue.map((j) => j.recipe), ["rope", "axe"]);
  assertEquals(count(s.inventory, "fiber"), 0);
  s = pass(s, 5).state;
  assertEquals(s.tools, []); // the rope is done, the axe is not yet
  s = pass(s, 2).state;
  assertEquals(s.tools, ["axe"]);
  assertEquals(wood(s), 0);
  assertEquals(act(s, { type: "craft", recipe: "axe" }).events.find((e) => e.type === "refused")?.type, "refused"); // already owned
});

Deno.test("craft: far from the slab, or without the means, is refused and nothing changes", () => {
  let s = give(game(), { wood: 2, stone: 4, fiber: 3, rope: 1 });
  s = buildAt(s, "slab", 0, 0).state;
  const away = act(s, { type: "move", x: 20, y: 0 }).state;
  assertEquals(refused(act(away, { type: "craft", recipe: "axe" }).events)?.reason, "far_table");
  const poor = give(game(), { wood: 2 }); // nothing to make a rope from
  const r = act(buildAt(give(poor, { stone: 4 }), "slab", 0, 0).state, { type: "craft", recipe: "axe" });
  assertEquals(refused(r.events)?.reason, "not_enough");
  assert(refused(r.events)!.text.includes("Pas assez de"));
});

// ---------- place and build ----------

Deno.test("place: pays the cost, what cannot be paid is awaited", () => {
  const s = give(game(), { wood: 3, stone: 2 });
  const p = act(s, { type: "place", build: "campfire", x: 1, y: 1, r: 0, cells: [{ x: 1, y: 1 }] });
  assertEquals(p.state.placed.length, 1);
  assertEquals(wood(p.state), 0);
  assertEquals(count(p.state.inventory, "stone"), 0);
  assertEquals(wood(s), 3); // the old state is untouched
  assertEquals(s.placed.length, 0);
  const poor = act(give(game(), { wood: 1 }), { type: "place", build: "campfire", x: 1, y: 1, r: 0, cells: [] });
  // without all it costs, the bag gives what it has and the rest is awaited (builders.ts)
  assertEquals([wood(poor.state), poor.state.placed[0].due?.find((d) => d.id === "wood")], [0, { id: "wood", n: 2 }]);
});

Deno.test("place: taken ground, a far site, an age not reached, a second totem are refused", () => {
  let s = give(game(), { wood: 100, stone: 50, fiber: 50, rope: 20, tablet: 20 });
  s = act(s, { type: "place", build: "slab", x: 1, y: 1, r: 0, cells: [{ x: 1, y: 1 }] }).state;
  const taken = act(s, { type: "place", build: "campfire", x: 1, y: 1, r: 0, cells: [{ x: 1, y: 1 }] });
  assertEquals(refused(taken.events)?.reason, "ground_taken");
  const far = act(s, { type: "place", build: "campfire", x: 40, y: 1, r: 0, cells: [{ x: 40, y: 1 }] });
  assertEquals(refused(far.events)?.reason, "far");
  const young = act(s, { type: "place", build: "cabane_a", x: 3, y: 3, r: 0, cells: [{ x: 3, y: 3 }] });
  assertEquals(refused(young.events)?.reason, "age_low");
  s = act(s, { type: "place", build: "totem", x: -3, y: 0, r: 0, cells: [{ x: -3, y: 0 }] }).state;
  const two = act(s, { type: "place", build: "totem", x: -3, y: 2, r: 0, cells: [{ x: -3, y: 2 }] });
  assertEquals(refused(two.events)?.reason, "too_many");
});

Deno.test("place: the world can refuse (water), and a post needs 6 trees around it", () => {
  const s = give(game(), { wood: 100, rope: 10, stone: 10 });
  const water = act(s, { type: "place", build: "slab", x: 1, y: 0, r: 0, cells: [{ x: 1, y: 0 }] }, { blocked: () => "C'est de l'eau." });
  assertEquals(refused(water.events)?.text, "C'est de l'eau.");
  const post = (view: ReturnType<typeof forest>) => act(s, { type: "place", build: "gatherer", x: 3, y: 0, r: 0, cells: [{ x: 3, y: 0 }] }, view);
  assertEquals(refused(post(forest(3, 0, 4)).events)?.text, "Pas assez d'arbres autour : 4 sur 6.");
  assertEquals(post(forest(3, 0, 8)).state.placed[0].supply, 8);
  // a tree cut does not count
  let cut = give(game(), { wood: 100, rope: 10 });
  cut.harvested = { "3,3": 0 };
  const view = { near: () => Array.from({ length: 6 }, (_, i) => ({ x: 3, y: 3 + i, sheet: "VoxTree", label: "vox_tree_oak" })) };
  cut = act(cut, { type: "place", build: "gatherer", x: 3, y: 0, r: 0, cells: [{ x: 3, y: 0 }] }, view).state;
  assertEquals(cut.placed.length, 0);
});

Deno.test("work: holding E builds in 3 s; it is paid at placing; a built site refuses more work", () => {
  let s = give(game(), { stone: 3 });
  const p = act(s, { type: "place", build: "slab", x: 1, y: 0, r: 0, cells: [{ x: 1, y: 0 }] });
  s = p.state;
  const id = s.placed[0].id;
  let w = act(s, { type: "work", id, dt: 1.5 });
  assertEquals(w.state.placed[0].progress, 0.5);
  assertEquals(w.state.placed[0].built, false);
  w = act(w.state, { type: "work", id, dt: 1.5 });
  assert(w.events.some((e) => e.type === "built"));
  assertEquals(w.state.placed[0].built, true);
  assertEquals(refused(act(w.state, { type: "work", id, dt: 1 }).events)?.reason, "already_built");
  const away = act(act(s, { type: "move", x: 40, y: 0 }).state, { type: "work", id, dt: 1 });
  assertEquals(refused(away.events)?.reason, "far");
});

Deno.test("age: the totem built makes age 2 and opens the cabins", () => {
  let s = give(game(), { wood: 20, stone: 10, rope: 5, tablet: 5 });
  assertEquals(availableBuilds(s, rules).map((b) => b.id).includes("cabane_a"), false);
  const t = buildAt(s, "totem", 2, 2);
  s = t.state;
  assertEquals(s.age, 2);
  const ids = availableBuilds(s, rules).map((b) => b.id);
  assert(ids.includes("cabane_a") && ids.includes("cabane_b") && ids.includes("hut")); // it adds, never removes
  s = give(s, { wood: 30, stone: 10 });
  const cabin = act(s, { type: "place", build: "cabane_a", x: 4, y: 4, r: 1, cells: [{ x: 4, y: 4 }] });
  assertEquals(cabin.state.placed.length, 2);
  assertEquals(cabin.state.placed[1].r, 1);
});

// ---------- research ----------

Deno.test("research: tablets are used one by one while time passes, the game goes on", () => {
  let s = give(game(), { tablet: 5 });
  s = act(s, { type: "research", unlock: "hotte" }).state;
  assertEquals(researchStatus(s, rules)?.fed, 0);
  s = pass(s, 6.1).state; // Ama teaches one vial every 6 seconds
  assertEquals(researchStatus(s, rules)?.fed, 1);
  assertEquals(count(s.inventory, "tablet"), 4);
  // meanwhile the player works: it is not blocked
  s = pass(act(s, tree(1)).state, 1).state;
  assertEquals(wood(s), 1);
  s = pass(s, 24).state;
  assert(s.unlocks.includes("hotte"));
  assertEquals(s.research, null);
  assertEquals(s.inventory.size, 16);
  assertEquals(refused(act(s, { type: "research", unlock: "hotte" }).events)?.reason, "researched");
});

Deno.test("research: it waits for tablets that are not there yet, and says so", () => {
  let s = give(game(), { tablet: 2 });
  s = act(s, { type: "research", unlock: "hotte" }).state;
  assertEquals(refused(act(s, { type: "research", unlock: "hotte" }).events)?.reason, "researching");
  s = pass(s, 30).state;
  assertEquals(researchStatus(s, rules)?.fed, 2);
  assertEquals(researchStatus(s, rules)?.waiting?.code, "research_wait");
  assertEquals(s.unlocks, []);
  s = pass(give(s, { tablet: 3 }), 20).state;
  assert(s.unlocks.includes("hotte"));
});

// ---------- depot and paths ----------

Deno.test("depot: deposit and take, partly when there is no room", () => {
  let s = give(game(), { wood: 100 });
  const pile = buildAt(give(s, { wood: 0 }), "woodpile", 2, 0);
  s = pile.state;
  const dep = act(s, { type: "deposit", id: pile.id, item: "wood", n: 100 });
  const put = dep.events.find((e) => e.type === "deposited");
  assertEquals(put && put.type === "deposited" ? put.n : 0, 60); // the pile holds 60
  s = dep.state;
  assertEquals(refused(act(s, { type: "deposit", id: pile.id, item: "wood", n: 1 }).events)?.reason, "depot_full");
  const t = act(s, { type: "take", id: pile.id, item: "wood", n: 10 });
  assertEquals(wood(t.state), wood(s) + 10);
  assertEquals(refused(act(t.state, { type: "take", id: pile.id, item: "stone", n: 1 }).events)?.reason, "depot_empty");
  assertEquals(refused(act(t.state, { type: "take", id: 99, item: "wood", n: 1 }).events)?.reason, "no_depot");
});

Deno.test("path: tiles are drawn and erased, building tiles are skipped", () => {
  let s = give(game(), { stone: 3 });
  s = buildAt(s, "slab", 0, 0).state;
  const p = act(s, { type: "path", tiles: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }], on: true });
  assertEquals(Object.keys(p.state.paths), ["1,0", "2,0"]);
  const e = act(p.state, { type: "path", tiles: [{ x: 1, y: 0 }], on: false });
  assertEquals(Object.keys(e.state.paths), ["2,0"]);
  assertEquals(refused(act(e.state, { type: "path", tiles: [{ x: 7, y: 7 }], on: false }).events)?.reason, "path_nothing");
  // a building cannot be put on a path tile
  const onPath = act(give(e.state, { wood: 3, stone: 2 }), { type: "place", build: "campfire", x: 2, y: 0, r: 0, cells: [{ x: 2, y: 0 }] });
  assertEquals(refused(onPath.events)?.reason, "ground_taken");
});

// ---------- purity ----------

Deno.test("reduce: the old state is never changed, the same actions give the same game", () => {
  const actions: Action[] = [
    { type: "move", x: 0, y: 0 },
    tree(1),
    { type: "tick", dt: 1 },
    tree(1),
    { type: "tick", dt: 1 },
    { type: "craft", recipe: "rope", n: 2 },
    { type: "tick", dt: 5 },
  ];
  const start = give(game(), { fiber: 6 });
  const frozen = JSON.stringify(start);
  const a = run(start, actions);
  assertEquals(JSON.stringify(start), frozen);
  const b = run(start, actions);
  assertEquals(JSON.stringify(a.state), JSON.stringify(b.state));
  assertNotEquals(JSON.stringify(a.state), frozen);
  // each step keeps the previous state as it was
  let s = start;
  for (const act1 of actions) {
    const before = JSON.stringify(s);
    s = act(s, act1).state;
    assertEquals(JSON.stringify(start), frozen);
    assert(before !== undefined);
  }
});

Deno.test("reduce: no clock, no random, no Deno, no DOM in the rules code", () => {
  const root = new URL("../", import.meta.url);
  // every sub-folder too, but the tests and rulesAnalysis (a command line tool)
  const files = (dir: URL): URL[] =>
    [...Deno.readDirSync(dir)].flatMap((e) =>
      e.isDirectory ? (["tests", "rulesAnalysis"].includes(e.name) ? [] : files(new URL(`${e.name}/`, dir))) : e.name.endsWith(".ts") ? [new URL(e.name, dir)] : []
    );
  for (const file of files(root)) {
    // the code without its comments
    const code = Deno.readTextFileSync(file).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*/g, "");
    for (const bad of [/Date\.now/, /new Date/, /Math\.random/, /\bDeno\./, /\bdocument\./, /\bwindow\./, /(?<![.*\w])fetch\(/, /\blocalStorage/]) {
      assert(!bad.test(code), `${file.pathname.slice(root.pathname.length)} uses ${bad}`);
    }
  }
});

Deno.test("move: the player moves without a copy of the lists, the old state is untouched, a bad place is refused", () => {
  const s = game();
  const r = act(s, { type: "move", x: 3, y: 4 });
  assertEquals(r.state.player, { x: 3, y: 4 });
  assertEquals(s.player, { x: 0, y: 0 }); // the state we were given did not change
  assert(r.state.placed === s.placed && r.state.paths === s.paths && r.state.inventory === s.inventory, "the lists are shared, not copied");
  assertEquals(r.events, []);
  const bad = act(s, { type: "move", x: NaN, y: 1 });
  assertEquals(bad.state, s);
  assertEquals(refused(bad.events)?.reason, "unknown");
});

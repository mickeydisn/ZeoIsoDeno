/** The static analysis of the rules, one small rules file per check; the real files are only run through it. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { checkRules, DEFAULT_SETTINGS, REQUIRED_TEXTS } from "../rules.ts";
import { STEPS } from "../../../web/gameUi/messages/tutorial.ts";
import { analyzeFiles, readPhaseFiles } from "../../../server/rules/analysisFiles.ts";
import { analyzePhases, analyzeRules, type Analysis, type TutorialStepDef } from "../rulesAnalysis/mod.ts";

type Obj = Record<string, any>;
const s = (id: string, n = 1) => ({ id, n });
const item = (id: string) => ({ id, name: id, stack: 20 });
const build = (id: string, more: Obj = {}) => ({ id, name: id, building: id, look: id, role: "other", cost: [s("wood")], seconds: 1, ...more });
const goal = (id: string, when: Obj, next?: string) => ({ id, line: "minute", text: id, when, ...(next ? { next } : {}) });

/** A sound game: wood lies around, a plank is made of it, a totem of planks opens age 2. */
function base(): Obj {
  return {
    version: 1,
    age: 1,
    ages: [{ id: 1, name: "a" }, { id: 2, name: "b" }],
    settings: { ...structuredClone(DEFAULT_SETTINGS), pathKinds: {} },
    items: [item("wood"), item("plank")],
    recipes: [{ id: "plank", name: "p", at: "hand", in: [s("wood")], out: s("plank"), seconds: 1 }],
    harvest: [{ sheet: "Tree", gives: s("wood", 4), hits: 1, regrow: 60 }],
    builds: [build("totem", { role: "totem", ageUp: 2, cost: [s("plank", 2)] })],
    objectives: [goal("g1", { type: "crafted", recipe: "plank" }, "g2"), goal("g2", { type: "built", build: "totem" })],
    unlocks: [],
    texts: Object.fromEntries([...REQUIRED_TEXTS, "tuto_one", "tuto_one_do"].map((c) => [c, c])),
  };
}

const run = (change: (r: Obj) => void, tutorial?: TutorialStepDef[]): Analysis => {
  const r = base();
  change(r);
  return analyzeRules(r, { tutorial });
};
const found = (a: Analysis, code: string, ref?: string) => a.issues.some((i) => i.code === code && (!ref || i.refs.includes(ref)));
const has = (a: Analysis, code: string, ref?: string) => assert(found(a, code, ref), `${code} ${ref}: ${JSON.stringify(a.issues)}`);

Deno.test("analysis: a sound game has no issue, and says when each thing comes", () => {
  const a = run(() => {});
  assertEquals([a.ok, a.issues], [true, []]);
  assertEquals(a.reachability.totem.firstAge, "1");
  assertEquals([a.reachability["age:2"].reachable, a.reachability["recipe:plank"].reachable], [true, true]);
  assertEquals(analyzeRules(checkRules(base()).rules).issues, []);
});

Deno.test("analysis: isolated, never produced, never used", () => {
  const a = run((r) => {
    r.items.push(item("alone"), item("ghost"), item("waste"));
    r.builds.push(build("shed", { cost: [s("ghost")] }));
    r.harvest.push({ sheet: "Rock", gives: s("waste"), hits: 1, regrow: 60 });
  });
  has(a, "isolated_item", "alone");
  has(a, "never_producible", "ghost");
  has(a, "never_used", "waste");
  has(a, "unreachable_build", "shed");
  assert(!a.ok && !a.reachability.shed.reachable);
});

Deno.test("analysis: references to nothing and ids twice", () => {
  const a = run((r) => {
    r.items.push(item("wood"));
    r.builds.push(build("shed", { cost: [s("nothing")], near: { of: "nowhere", radius: 3 } }));
  });
  has(a, "duplicate_id");
  has(a, "dangling_reference", "nothing");
  has(a, "dangling_reference", "nowhere");
});

Deno.test("analysis: a circle of needs blocks everything behind it", () => {
  const a = run((r) => {
    r.items.push(item("iron"));
    r.builds.push(build("forge", { role: "table", cost: [s("iron")] }));
    r.recipes.push({ id: "iron", name: "i", at: "forge", in: [s("wood")], out: s("iron"), seconds: 1 });
  });
  has(a, "dependency_cycle", "forge");
  has(a, "unreachable_item", "iron");
});

Deno.test("analysis: an age whose door needs what the next one gives", () => {
  const a = run((r) => r.builds = [build("totem", { ageUp: 2, cost: [s("plank")] }), build("late", { age: 2, role: "table" })]);
  assertEquals(a.issues.filter((i) => i.severity === "error"), []);
  const b = run((r) => {
    r.builds[0].near = { of: "late", radius: 5 };
    r.builds.push(build("late", { age: 2 }));
  });
  has(b, "unreachable_age", "age:2");
});

Deno.test("analysis: what the wreck gives once is not a source that lasts", () => {
  const wreck = (n: number) => (r: Obj) => {
    r.items.push(item("nail"));
    r.builds.push(build("wreck", { age: 99, cost: [], salvage: [s("nail", 4)] }), build("chest", { cost: [s("nail", n)] }));
    r.start = { wreck: { build: "wreck", dx: 2, dy: 0 } };
  };
  assert(run(wreck(4)).reachability.chest.reachable);
  has(run(wreck(5)), "unreachable_build", "chest");
});

Deno.test("analysis: research, its needs, its age", () => {
  const unlock = (id: string, more: Obj = {}) => ({ id, name: id, cost: [s("plank")], seconds: 1, effects: { builds: [] }, ...more });
  const a = run((r) => {
    r.unlocks = [unlock("late", { age: 3 }), unlock("after", { needs: ["late"] })];
    r.builds.push(build("shed"));
    r.unlocks[1].effects.builds = ["shed"];
  });
  has(a, "unreachable_unlock", "late");
  has(a, "unreachable_build", "shed");
});

Deno.test("analysis: goals that cannot be done, are never shown, or hold others back", () => {
  const a = run((r) => {
    r.builds.push(build("statue", { max: 1 }));
    r.objectives = [goal("g1", { type: "built", build: "statue", n: 2 }, "g2"), goal("g2", { type: "age", n: 2 }, "g3"), goal("g3", { type: "crafted", recipe: "plank" })];
  });
  has(a, "goal_unachievable", "g1");
  const b = run((r) => r.objectives.push({ ...goal("x", { type: "population", n: 1 }, "y") }, goal("y", { type: "age", n: 1 }, "x")));
  has(b, "goal_orphan", "x");
  const c = run((r) => {
    r.builds.push(build("late", { age: 2 }));
    r.objectives = [goal("g1", { type: "built", build: "late" }, "g2"), goal("g2", { type: "crafted", recipe: "plank" })];
  });
  has(c, "goal_age_order", "g1");
});

Deno.test("analysis: an order for what no building brings", () => {
  const a = run((r) => {
    r.orders = [{ id: "o", text: "o", age: 1, item: "plank", perMin: 1, seconds: 10, plans: [] }];
    for (const c of ["order_unknown", "order_busy", "order_none", "order_choose", "plan_unknown"]) r.texts[c] = c;
  });
  has(a, "order_unachievable", "o");
});

Deno.test("analysis: the tutorial", () => {
  assertEquals(run(() => {}, [{ id: "one", quest: "g1", recipe: "plank" }]).issues, []);
  const a = run((r) => r.builds.push(build("late", { age: 2 })), [{ id: "one", quest: "g2", build: "late" }, { id: "two", quest: "g1", recipe: "nothing" }]);
  has(a, "tutorial_unachievable", "late");
  has(a, "tutorial_order", "two");
  has(a, "tutorial_dangling", "nothing");
  has(a, "missing_text", "tuto_two");
});

Deno.test("analysis: a phase may not use what a later one defines", () => {
  const first = base(), second = { version: 1, needs: ["a"], items: [item("gold")] };
  first.builds.push(build("shed", { cost: [s("gold")] }));
  assert(found(analyzePhases({ a: first, b: second }), "phase_check"));
});

Deno.test("analysis: it runs on the rules of the game", async () => {
  const a = await analyzeFiles(undefined, { tutorial: STEPS });
  assert(a.stats.items > 0 && a.stats.tutorialSteps > 0);
  assertEquals(a, await analyzeFiles(undefined, { tutorial: STEPS }));
});

/** The sound game with a rocket and one other world, where gold lies. */
function space(r: Obj) {
  r.items.push(item("fuel"), item("gold"), item("crown"));
  r.recipes.push({ id: "fuel", name: "f", at: "hand", in: [s("wood")], out: s("fuel"), seconds: 1 }, { id: "crown", name: "c", at: "hand", in: [s("gold")], out: s("crown"), seconds: 1 });
  r.builds.push(build("pad", { role: "launchpad" }), build("store", { role: "depot", capacity: 10 }), build("shrine", { cost: [s("crown")] }));
  r.launch = { seconds: 10, needs: [s("plank")] };
  r.planets = [{ id: "moon", name: "m", text: "m", map: "m", harvest: [{ sheet: "Rock", gives: s("gold", 4), hits: 1, regrow: 60 }] }];
  r.travel = { item: "fuel", fuel: 5, cargo: 10, flightFuel: 1, flightCargo: 1 };
}

Deno.test("analysis: another world is had only through the rocket", () => {
  const a = run(space);
  assertEquals([a.issues, a.reachability["planet:moon"].reachable, a.reachability.crown.reachable], [[], true, true]);
  for (const cut of [(r: Obj) => delete r.travel, (r: Obj) => delete r.launch, (r: Obj) => r.builds = r.builds.filter((b: Obj) => b.id !== "store"), (r: Obj) => r.recipes.splice(1, 1)]) {
    const b = run((r) => (space(r), cut(r)));
    has(b, "unreachable_planet", "moon");
    assert(!b.reachability.gold.reachable && !b.reachability.shrine.reachable);
  }
  has(run((r) => (space(r), r.planets[0].without = ["nowhere"])), "dangling_reference", "nowhere");
});

const roots = (a: Analysis) => a.issues.filter((i) => !i.causedBy);
/** Every id named as a cause is the subject of a root, and roots come first. */
function sound(a: Analysis) {
  const named = new Set(roots(a).flatMap((i) => i.refs));
  assertEquals(a.issues.flatMap((i) => i.causedBy ?? []).filter((id) => !named.has(id)), []);
  assertEquals(a.issues.slice(0, roots(a).length), roots(a));
  assertEquals(a.stats.consequences, a.issues.length - roots(a).length);
}

Deno.test("analysis: what follows from a broken thing names it", () => {
  const a = run((r) => (space(r), r.recipes.splice(0, 1)));
  sound(a);
  // two things are broken: nothing makes planks, and an objective asks for the recipe that is gone
  assertEquals(roots(a).map((i) => i.code).sort(), ["dangling_reference", "never_producible"]);
  assertEquals(a.issues.find((i) => i.code === "unreachable_build" && i.refs.includes("shrine"))!.causedBy, ["plank"]);
  assertEquals(a.stats.rootErrors, 2);
  const b = run((r) => {
    r.items.push(item("iron"));
    r.builds.push(build("forge", { role: "table", cost: [s("iron")] }), build("shed", { cost: [s("iron")] }));
    r.recipes.push({ id: "iron", name: "i", at: "forge", in: [s("wood")], out: s("iron"), seconds: 1 });
  });
  sound(b);
  assertEquals(roots(b).map((i) => i.code), ["dependency_cycle"]);
});

Deno.test("analysis: the reader and the checks name a broken thing once", () => {
  const first = base();
  first.items.push(item("ghost"));
  first.builds.push(build("shed", { cost: [s("ghost")] }), build("hole", { cost: [s("nothing")] }));
  const a = analyzePhases({ a: first });
  assertEquals(a.issues.filter((i) => i.message.includes("ghost") && !i.causedBy).map((i) => i.code), ["never_producible"]);
  assertEquals(a.issues.filter((i) => i.message.includes("nothing\"")).map((i) => i.code), ["dangling_reference"]);
});

Deno.test("analysis: the count of things out of reach follows the issues", () => {
  const a = run((r) => r.items.push(item("alone")));
  assertEquals([a.stats.unreachable, a.issues.map((i) => i.code)], [0, ["isolated_item"]]);
});

Deno.test("analysis: a removed recipe of the game has few roots", async () => {
  const files = await readPhaseFiles() as Record<string, Obj>;
  for (const p of Object.values(files)) if (p.recipes) p.recipes = p.recipes.filter((x: Obj) => x.id !== "tablet");
  const a = analyzePhases(files, { tutorial: STEPS });
  sound(a);
  assert(a.stats.rootErrors < 5 && a.stats.consequences > 100, JSON.stringify(roots(a)));
});

Deno.test("analysis: a broken chain says the goal order is not fully checked, and keeps what it can tell", () => {
  const a = run((r) => {
    r.builds.push(build("late", { age: 2 }), build("never", { age: 9 }));
    r.objectives = [
      goal("g1", { type: "built", build: "never" }, "g2"),
      goal("g2", { type: "crafted", recipe: "gone" }, "g3"),
      goal("g3", { type: "built", build: "late" }, "g4"),
      goal("g4", { type: "crafted", recipe: "plank" }),
    ];
  });
  has(a, "goal_age_order", "g3");
  has(a, "goal_order_incomplete");
  assert(!found(run(() => {}), "goal_order_incomplete"));
});

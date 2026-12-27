import { assert, assertEquals } from "@std/assert";
import { currentObjective, holds, progressOf, updateObjectives, visibleObjectives } from "../objectives.ts";
import { checkRules } from "../rules.ts";
import { minuteSteps, orderedObjectives, partsBeforeQuarter, quartersOf, soloSteps, walk } from "../rulesAnalysis/quarters.ts";
import { STEPS } from "../../../web/gameUi/tutorial.ts";
import { newGame } from "../state.ts";
import type { Ctx } from "../ctx.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";
import type { Action, GameState } from "../types.ts";
import { act, buildAt, camp, game, give, pass, rules, run } from "./helpers.ts";

const ids = (s: GameState) => visibleObjectives(s, rules).map((o) => o.id);
const tree = (x: number): Action => ({ type: "harvest", x, y: 0, sheet: "VoxTree", label: "vox_tree_oak" });

Deno.test("objectives: three lines are shown at the start, one objective each", () => {
  const v = visibleObjectives(game(), rules);
  assertEquals(v.map((o) => o.line), ["minute", "long", "phase"]);
  assertEquals(ids(game()), ["m_wood", "l_rate", "p_totem"]);
  assertEquals(v[0].need, 5);
  assert(v[0].text.length > 0);
});

Deno.test("objectives: the minute chain moves on its own events, one step at a time", () => {
  let s = game();
  // 5 wood: two trees (3 + 2 gestures)
  for (let i = 0; i < 5; i++) {
    s = pass(act(s, tree(i < 3 ? 1 : 2)).state, 1).state;
  }
  assertEquals(s.stats.produced.wood, 5);
  assertEquals(s.done, ["m_wood"]);
  assertEquals(ids(s)[0], "m_stone");
  // the objective done is announced once, with the next one
  let n = 0;
  for (let i = 0; i < 3; i++) {
    const r = act(s, { type: "harvest", x: i - 1, y: 1, sheet: "VoxRock", label: "vox_rockLarge" });
    s = pass(r.state, 1).state;
    n += r.events.filter((e) => e.type === "objectiveDone").length;
  }
  assertEquals(n, 1);
  assertEquals(s.done, ["m_wood", "m_stone"]);
  assertEquals(ids(s)[0], "m_slab");
});

Deno.test("objectives: a player who is ahead sees several steps done at once", () => {
  let s = game();
  s.stats.produced = { stone: 3 }; // already got the stones before the wood
  let all: string[] = [];
  for (let i = 0; i < 5; i++) {
    const r = act(s, tree(1 + (i > 2 ? 1 : 0)));
    all = all.concat(r.events.flatMap((e) => (e.type === "objectiveDone" ? [e.id] : [])));
    s = pass(r.state, 1).state;
  }
  assertEquals(all, ["m_wood", "m_stone"]);
  assertEquals(ids(s)[0], "m_slab");
});

Deno.test("objectives: building, crafting, population and the age are read from the state", () => {
  let s = give(game(), { stone: 20, wood: 20, fiber: 20 });
  s = buildAt(s, "slab", 0, 0).state;
  const slab = rules.objectives.find((o) => o.id === "m_slab")!;
  assert(holds(slab.when, s, rules));
  assertEquals(progressOf({ type: "built", build: "slab", n: 2 }, s, rules), { have: 1, need: 2 });
  assertEquals(progressOf({ type: "population", n: 1 }, s, rules), { have: 0, need: 1 });
  assertEquals(progressOf({ type: "age", n: 2 }, s, rules), { have: 1, need: 2 });
  assertEquals(progressOf({ type: "unlocked", unlock: "hotte" }, s, rules), { have: 0, need: 1 });
});

Deno.test("objectives: the whole minute chain is done in order, and the line ends", () => {
  // the camp has everything built; give it the history the chain asks for
  const c = camp();
  let s = buildAt(c.state, "slab", -3, 0).state;
  s.stats.produced = { wood: 5, stone: 3 };
  s.stats.crafted = { rope: 1, axe: 1, tablet: 5 };
  s = pass(s, 90).state; // the citizen arrives and takes the job
  assert(s.citizens.length === 1 && s.citizens[0].job !== null);
  s = give(s, { tablet: 5 });
  s = act(s, { type: "research", unlock: "hotte" }).state;
  s = pass(s, 40).state;
  assert(s.unlocks.includes("hotte"));
  const done = ["m_wood", "m_stone", "m_slab", "m_rope", "m_axe", "m_fire", "m_hut", "m_citizen", "m_pile", "m_post", "m_path", "m_tablet", "m_research"];
  for (const id of done) assert(s.done.includes(id), `${id} is not done: ${s.done}`);
  assertEquals(currentObjective(s, rules, "minute"), null);
  assertEquals(visibleObjectives(s, rules).map((o) => o.line), ["long", "phase"]); // the other two are enough to guide
});

Deno.test("objectives: the 30 minute line counts what the posts bring, not the hands", () => {
  let s = game();
  s.stats.recent = [{ t: 0, item: "wood", n: 30, kind: "in" }]; // by hand
  assertEquals(progressOf({ type: "rate", item: "wood", perMin: 20 }, s, rules).have, 0);
  s.stats.recent = [{ t: 0, item: "wood", n: 21, kind: "in", from: 4 }];
  assert(holds({ type: "rate", item: "wood", perMin: 20 }, s, rules));
});

Deno.test("objectives: the phase objective is done by the totem, the new age shows no new line", () => {
  let s = give(game(), { wood: 20, stone: 10, rope: 5, tablet: 5 });
  const r = run(s, [{ type: "move", x: 0, y: 0 }]);
  s = buildAt(r.state, "totem", 2, 2).state;
  assertEquals(s.age, 2);
  s = act(s, { type: "tick", dt: 0 }).state;
  assert(s.done.includes("p_totem"));
  assertEquals(ids(s).includes("p_totem"), false);
});

// ---------- the composed buildings, on the rules on disk ----------

const disk = checkRules(JSON.parse(await readGameText()));

Deno.test("objectives on disk: no building on its own once a quarter has it", () => {
  assertEquals(disk.problems, []);
  const taught = new Set(STEPS.flatMap((s) => s.quest ? [s.quest] : []));
  // but the first relay: the carpenter needs its porters long before the granaries, which are paid in planks, can stand
  assertEquals(soloSteps(disk.rules, taught).filter((s) => !s.taught).map((s) => `${s.id}: ${s.build}`), ["m_first_relay: relay"]);
  assertEquals(partsBeforeQuarter(disk.rules), []);
});

Deno.test("objectives on disk: every quarter is spoken of, its research one is put down at its age", () => {
  const steps = minuteSteps(disk.rules);
  for (const q of quartersOf(disk.rules)) {
    const first = steps.find((s) => s.o.when.type === "built" && s.o.when.build === q.id);
    assert(first, `${q.id} is never put down`);
    if (!q.archive) continue;
    assertEquals(first.age, q.age, q.id);
    // the research one is among the first: at most four steps of its age come before (the first age is taught by hand)
    if (q.age > 1) assert(steps.filter((s) => s.age === q.age).indexOf(first) <= 4, `${q.id} comes late`);
  }
});

Deno.test("objectives on disk: every one is in a chain, once, and a part asked exists", () => {
  const all = orderedObjectives(disk.rules);
  assertEquals(disk.rules.objectives.filter((o) => !o.planet && !all.includes(o)).map((o) => o.id), []);
  assertEquals(new Set(all.map((o) => o.id)).size, all.length);
  for (const { when: c, id } of disk.rules.objectives) {
    if (c.type === "grown" && c.kind) assert(disk.rules.builds.find((b) => b.id === c.build)?.grows?.kinds.some((k) => k.id === c.kind), id);
  }
  const conditions = minuteSteps(disk.rules).map((s) => JSON.stringify(s.o.when));
  assertEquals(conditions.filter((c, i) => conditions.indexOf(c) !== i), []);
});

Deno.test("objectives on disk: a step put in the chain behind the player is passed, never one of his age", () => {
  const steps = minuteSteps(disk.rules), s = newGame(disk.rules);
  const at = steps.findIndex((x) => x.age === 2);
  s.age = 2;
  // all done but the last step of age 1
  s.done = steps.slice(0, at + 1).map((x) => x.o.id).filter((id) => id !== steps[at - 1].o.id);
  updateObjectives({ s, rules: disk.rules, events: [] } as unknown as Ctx);
  assert(s.done.includes(steps[at - 1].o.id));
  assert(!s.done.includes(steps[at + 1].o.id));
});

Deno.test("objectives on disk: the circle of the elders does not put down the research quarters of later ages", () => {
  const s = newGame(disk.rules);
  s.placed.push({ id: 900, build: "grow_research1", built: true } as GameState["placed"][number]);
  for (const q of quartersOf(disk.rules).filter((q) => q.archive)) {
    assertEquals(holds({ type: "built", build: q.id, n: 1 }, s, disk.rules), q.age === 1, q.id);
  }
});

Deno.test("no two composed buildings show the same name", () => {
  const names = quartersOf(disk.rules).map((q) => q.name.replace(/^(Le |La |Les |L’)/, "").toLowerCase());
  assertEquals(names.filter((n, i) => names.indexOf(n) !== i), []);
});

Deno.test("objectives on disk: each step of the line can be done with what the steps before it gave", () => {
  assertEquals(walk(disk.rules), []);
});

/**
 * The whole game, age by age, on the REAL rules files: nothing is made for nothing, nothing is asked
 * before it can exist, each age can be finished with itself and the ages before.
 *
 *   deno test -A apps/game-rules/tests/ages_test.ts
 */
import type { GameState } from "@iso-engine/game/types.ts";
import { assert, assertEquals } from "@std/assert";
import { launchNeeds } from "@iso-engine/game/goals/ending.ts";
import { add } from "@iso-engine/game/goods/inventory.ts";
import { rawCost } from "@iso-engine/game/work/chain.ts";
import { mergePhases } from "@iso-engine/game/phases.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import type { BuildDef, Rules } from "@iso-engine/game/types.ts";
import { balance } from "../tools/balance.ts";
import { readRules } from "../../../libs/server/rules/gameRules.ts";

const FILES = Object.fromEntries(Object.entries(await readRules()).map(([n, t]) => [n, JSON.parse(t)]));
// by the number of their age (as text, "age10" would come before "age1_")
const NAMES = Object.keys(FILES).filter((n) => /^age/.test(n)).sort((a, b) => parseInt(a.slice(3)) - parseInt(b.slice(3)));

/** The rules of the ages 1..age only. */
function upTo(age: number): Rules {
  const { rules, problems } = checkRules(mergePhases(Object.fromEntries(NAMES.slice(0, age).map((n) => [n, FILES[n]]))).value);
  assertEquals(problems, []);
  return rules;
}
const ALL = upTo(7);
/** Ages 5 and 6 hold what two ages held before: twice the steps and two orders (one monument each, as the others). */
const halves = (age: number) => age === 5 || age === 6 ? 2 : 1;

/** Everything a player of `age` can have, from nothing: items, built buildings, researches, recipes made. */
function closure(r: Rules, age: number) {
  const items = new Set<string>(), builds = new Set<string>(), unlocks = new Set<string>(), recipes = new Set<string>();
  const gated = new Set(r.unlocks.flatMap((u) => u.effects.builds ?? []));
  const has = (list: { id: string }[]) => list.every((s) => items.has(s.id));
  const opened = (b: BuildDef) => b.age <= age && (!gated.has(b.id) || r.unlocks.some((u) => unlocks.has(u.id) && u.effects.builds?.includes(b.id)));
  const hidden = (item: string) => r.unlocks.some((u) => u.effects.ores?.includes(item) && !unlocks.has(u.id));
  const generator = (grid: string) => r.builds.some((g) => builds.has(g.id) && g.power?.gives && g.power.grid === grid);
  const powered = (b: BuildDef) =>
    !b.power?.needs || (generator(b.power.grid) && (b.power.grid !== "electric" || r.builds.some((p) => p.pole && builds.has(p.id))));
  let size = -1;
  while (size !== items.size + builds.size + unlocks.size + recipes.size) {
    size = items.size + builds.size + unlocks.size + recipes.size;
    for (const h of r.harvest) {
      if (!h.gives || hidden(h.gives.id)) continue;
      items.add(h.gives.id);
      if (h.bonus && unlocks.has(h.bonus.needs)) items.add(h.bonus.id);
    }
    for (const p of r.parts ?? []) if (p.age <= age) items.add(p.item);
    for (const u of r.unlocks) {
      if ((u.age ?? 1) <= age && (u.needs ?? []).every((n) => unlocks.has(n)) && has(u.cost)) unlocks.add(u.id);
    }
    for (const rec of r.recipes) {
      if ((rec.at !== "hand" && !builds.has(rec.at)) || !has(rec.in)) continue;
      recipes.add(rec.id);
      items.add(rec.out.id);
    }
    for (const b of r.builds) {
      if (!builds.has(b.id)) {
        if (opened(b) && has(b.cost) && powered(b)) builds.add(b.id);
        continue;
      }
      if (b.extractor && !hidden(b.extractor.item)) items.add(b.extractor.item);
      if (b.workshop && has(b.workshop.in)) for (const o of b.workshop.out) items.add(o.id);
    }
  }
  return { items, builds, unlocks, recipes };
}

Deno.test("ages: every file is valid with only the ages it needs", () => {
  assertEquals(NAMES.length, 8); // the seven ages, then the other planets (age8_ailleurs)
  for (let age = 1; age <= 7; age++) upTo(age);
});

Deno.test("ages: each age is finished with itself and the ages before", () => {
  for (let age = 1; age <= 7; age++) {
    const r = upTo(age), c = closure(r, age);
    const opened = r.builds.filter((b) => b.age === age && b.id !== "capsule");
    for (const b of opened) assert(c.builds.has(b.id), `age ${age}: build ${b.id} cannot be built`);
    for (const u of r.unlocks) if ((u.age ?? 1) === age) assert(c.unlocks.has(u.id), `age ${age}: research ${u.id} cannot be paid`);
    for (const rec of r.recipes) assert(c.recipes.has(rec.id), `age ${age}: recipe ${rec.id} cannot be made`);
    const monuments = r.builds.filter((b) => b.ageUp === age + 1);
    if (age < 7) assert(monuments.length === 1 && monuments.every((b) => c.builds.has(b.id)), `age ${age}: no way to age ${age + 1}`);
    for (const o of r.objectives) {
      const w = o.when;
      if (w.type === "built") assert(c.builds.has(w.build), `${o.id}: ${w.build} never built at age ${age}`);
      if (w.type === "produced" || w.type === "rate") assert(c.items.has(w.item), `${o.id}: ${w.item} never made at age ${age}`);
      if (w.type === "crafted") assert(c.recipes.has(w.recipe), `${o.id}: ${w.recipe}`);
      if (w.type === "unlocked") assert(c.unlocks.has(w.unlock), `${o.id}: ${w.unlock}`);
    }
    for (const o of r.orders ?? []) {
      assert(c.items.has(o.item), `${o.id}: ${o.item}`);
      for (const p of o.plans) assert(r.unlocks.some((u) => u.id === p), `${o.id}: unknown research ${p}`);
    }
  }
});

Deno.test("ages: ages 4 to 7 have the three lines of objectives and their orders", () => {
  for (let age = 4; age <= 7; age++) {
    const own = (FILES[NAMES[age - 1]].objectives as { id: string; line?: string }[]).filter((o) => o.line);
    const count = (line: string) => own.filter((o) => o.line === line).length;
    const k = halves(age);
    assert(count("minute") >= 12 * k && count("minute") <= 18 * k, `age ${age}: ${count("minute")} minute objectives`);
    assert(count("long") >= 2 * k && count("long") <= 4 * k, `age ${age}: long`);
    assertEquals(count("phase"), 1, `age ${age}: phase`);
    assertEquals((ALL.orders ?? []).filter((o) => o.age === age).length, k, `age ${age}: order`);
  }
  // every objective is reached from the first one of its line
  const next = new Set(ALL.objectives.map((o) => o.next));
  for (const line of ["minute", "long", "phase"]) {
    assertEquals(ALL.objectives.filter((o) => o.line === line && !next.has(o.id)).length, 1, `line ${line} is cut`);
  }
});

Deno.test("ages: no orphan item (everything made is used, everything used is made)", () => {
  const made = new Set<string>(), used = new Set<string>();
  for (const h of ALL.harvest) {
    if (h.gives) made.add(h.gives.id);
    if (h.bonus) made.add(h.bonus.id);
    if (h.tool) used.add(h.tool.item);
  }
  for (const b of ALL.builds) {
    b.cost.forEach((s) => used.add(s.id));
    if (b.extractor) made.add(b.extractor.item);
    b.workshop?.in.forEach((s) => used.add(s.id));
    b.workshop?.out.forEach((s) => made.add(s.id));
    if (b.workshop?.aux) used.add(b.workshop.aux.item);
    if (b.planter) used.add(b.planter.item);
    if (b.power?.fuel) used.add(b.power.fuel.item);
    b.salvage?.forEach((s) => made.add(s.id));
  }
  for (const rec of ALL.recipes) {
    rec.in.forEach((s) => used.add(s.id));
    made.add(rec.out.id);
  }
  for (const u of ALL.unlocks) {
    u.cost.forEach((s) => used.add(s.id));
    if (u.effects.fed) used.add(u.effects.fed.item);
  }
  for (const p of ALL.parts ?? []) made.add(p.item);
  for (const s of launchNeeds(ALL)) used.add(s.id);
  for (const k of Object.values(ALL.settings.pathKinds)) [k.item, ...(k.also ?? []).map((s) => s.id)].forEach((i) => i && used.add(i));
  for (const l of ALL.links ?? []) l.cost.forEach((s) => used.add(s.id));
  for (const l of ALL.townLevels ?? []) l.wants.forEach((s) => used.add(s.id));
  for (const n of ALL.neighbours ?? []) n.wants.forEach((s) => used.add(s.id));
  (ALL.settings.foods ?? []).forEach((i) => used.add(i));
  const items = ALL.items.filter((i) => !i.tool).map((i) => i.id);
  assertEquals(items.filter((i) => made.has(i) && !used.has(i)), [], "made and never used");
  assertEquals(items.filter((i) => !made.has(i)), [], "never made");
});

Deno.test("ages: a chain never needs itself (the first generator of a grid costs nothing made with that grid)", () => {
  for (const grid of ["steam", "electric"]) {
    const first = ALL.builds.filter((b) => b.power?.gives && b.power.grid === grid).sort((a, b) => a.age - b.age)[0];
    // without any user of this grid, the generator must still be buildable
    const without = { ...ALL, builds: ALL.builds.filter((b) => !(b.power?.needs && b.power.grid === grid)) };
    assert(closure(without, first.age).builds.has(first.id), `${first.id} needs its own grid`);
  }
});

Deno.test("ages: a monument asks no food that only the fields give", () => {
  const foods = new Set(ALL.settings.foods ?? []);
  for (const b of ALL.builds.filter((b) => b.ageUp)) {
    const raw = rawCost(ALL, b.cost.filter((s) => foods.has(s.id))).map((s) => s.id);
    assert(!raw.includes("grain"), `${b.id} asks a food made of grain`);
  }
});

Deno.test("ages: everything the World asks exists and has a source", () => {
  const c = closure(ALL, 7);
  const asked = [
    ...launchNeeds(ALL).map((s) => ({ id: s.id, by: "launch" })),
    ...(ALL.parts ?? []).flatMap((p) => [{ id: p.item, by: p.id }, { id: p.fixed, by: p.id }]),
    ...(ALL.links ?? []).flatMap((l) => l.cost.map((s) => ({ id: s.id, by: `link ${l.id}` }))),
    ...(ALL.neighbours ?? []).flatMap((n) => [...n.wants, ...n.gives].map((s) => ({ id: s.id, by: n.id }))),
    ...(ALL.townLevels ?? []).flatMap((l) => l.wants.map((s) => ({ id: s.id, by: `town ${l.id}` }))),
  ];
  for (const a of asked) assert(c.items.has(a.id), `${a.by}: "${a.id}" has no source`);
  for (const l of ALL.links ?? []) if (l.needs) assert(c.unlocks.has(l.needs), `link ${l.id}: ${l.needs}`);
  for (const k of Object.values(ALL.settings.pathKinds)) if (k.needs) assert(c.unlocks.has(k.needs), `path ${k.name}: ${k.needs}`);
  assert(ALL.builds.some((b) => b.role === "launchpad" && b.stages?.length === 5));
});

Deno.test("ages: every workshop holds at least one batch of what it takes and makes", () => {
  for (const b of ALL.builds) {
    if (!b.workshop) continue;
    const out = b.workshop.out.reduce((n, s) => n + s.n, 0);
    assert(out <= b.workshop.outCap, `${b.id}: makes ${out}, holds ${b.workshop.outCap}`);
    for (const s of b.workshop.in) assert(s.n <= b.workshop.inCap, `${b.id}: takes ${s.n} ${s.id}`);
  }
});

Deno.test("ages: each age from 4 to 7 asks for 25 to 60 minutes of work, twice that where two ages are one", () => {
  // a count of the work without the walking and the waiting: the robot's real game takes longer
  // (BALANCE.md), so the aim of 35 to 45 minutes to play is a lower count for ages 5 to 7
  for (const row of balance(ALL)) assert(row.minutes >= 25 * halves(row.age) && row.minutes <= 60 * halves(row.age), `age ${row.age}: ${row.minutes} minutes`);
});

/** Inhabitants without work nor home, at the camp. */
const settlers = (n: number): GameState["citizens"] =>
  Array.from({ length: n }, (_, i) => ({ id: 900 + i, name: `c${i}`, home: 0, job: null, depot: null, phase: "idle", x: 0, y: 0, carry: null, route: [], leg: 0 }) as unknown as GameState["citizens"][number]);

Deno.test("ages: a second town is founded in age 5", () => {
  const r0 = upTo(5), r = { ...r0, settings: { ...r0.settings, townTransport: true } };
  const s = newGame(r, { start: { x: 0, y: 0 } });
  s.age = 5;
  const found = (state: typeof s) => reduce(state, { type: "foundTown", x: 120, y: 0, biome: "coast", name: "Port-Neuf" }, r);
  assertEquals(found(s).state.towns?.length ?? 0, 0, "not before the research");
  s.unlocks.push("seconde_ville");
  // what a new town costs, in the bag
  s.inventory.size = 40;
  for (const id of ["plank", "cutstone", "rope"]) s.inventory = add(s.inventory, r.items, id, 40).inv;
  assertEquals(found(s).events.map((e) => (e as { reason?: string }).reason), ["few_settlers"], "people leave the camp to found it");
  s.citizens = settlers(10);
  const after = found(s);
  assertEquals(after.state.towns?.length, 1, JSON.stringify(after.events));
  assertEquals(after.state.citizens.length, 4, "six of them left");
});

/** After the rocket, on the REAL rules: leaving, the cargo, coming back, the two planets, a save of three worlds. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { originsOf } from "@iso-engine/game/goods/origin.ts";
import { rulesOn } from "@iso-engine/game/land/planets.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { parse, serialize } from "@iso-engine/game/saves/save.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import type { Action, GameState, Placed, Stack } from "@iso-engine/game/types.ts";

const { rules, problems } = checkRules(JSON.parse(await readGameText()));

const act = (s: GameState, a: Action) => reduce(s, a, rules);
const has = (s: GameState, item: string) => s.placed.flatMap((p) => p.store).filter((x) => x.id === item).reduce((n, x) => n + x.n, 0);
const events = (r: ReturnType<typeof act>) => r.events.map((e) => e.type === "refused" ? e.reason : e.type);

/** Home just after the rocket: a pad and a well filled reserve. */
function afterLaunch(): GameState {
  const s = newGame(rules, { seed: 3, start: { x: 0, y: 0 } });
  s.age = 9;
  s.unlocks = ["hotte"];
  s.ended = { time: 0, figures: { ages: {}, time: 0, made: 0, bestPerMin: 0, people: 0, buildings: 0, parts: 0, relics: 0, trades: 0, objectives: 0, handCrafts: 0 } };
  const put = (build: string, x: number, store: Stack[]) => {
    const p: Placed = { id: s.nextId++, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store, input: [], worker: null, supply: null };
    s.placed.push(p);
  };
  put("launchpad", 0, []);
  put("woodpile", 3, [{ id: "rocket_fuel", n: 60 }, { id: "wood", n: 100 }, { id: "iron_ingot", n: 40 }]);
  return s;
}

Deno.test("planets: the rules file is sound, and each world sees its own builds and goals", () => {
  assertEquals(problems, []);
  assert(!rulesOn(rules).builds.some((b) => b.planet));
  const moon = rulesOn(rules, "lune");
  assert(moon.builds.some((b) => b.id === "lens_oven") && !moon.builds.some((b) => b.id === "lime_kiln"));
  assert(moon.objectives.length > 0 && moon.objectives.every((o) => o.planet === "lune"));
  assertEquals(rulesOn(moon), rulesOn(rules));
});

Deno.test("planets: no rocket before the launch, not too much cargo, nothing that is not there", () => {
  const s = afterLaunch();
  assertEquals(events(act({ ...s, ended: undefined }, { type: "travel", planet: "lune" })), ["no_rocket_yet"]);
  assertEquals(events(act(s, { type: "travel", planet: "mars" })), ["no_planet"]);
  assertEquals(events(act(s, { type: "travel", planet: "lune", cargo: [{ id: "wood", n: rules.travel!.cargo + 1 }] })), ["cargo_full"]);
  assertEquals(events(act(s, { type: "travel", planet: "lune", cargo: [{ id: "steel", n: 1 }] })), ["cargo_missing"]);
});

Deno.test("planets: leaving takes the cargo and the knowledge; coming back finds the first world as it was", () => {
  const home = afterLaunch();
  const moon = act(home, { type: "travel", planet: "lune", cargo: [{ id: "wood", n: 50 }] }).state;
  assertEquals([moon.planet, has(moon, "wood"), moon.unlocks, moon.citizens.length], ["lune", 50, ["hotte"], 0]);
  assertEquals([has(moon.worlds!.home, "wood"), has(moon.worlds!.home, "rocket_fuel")], [50, 60 - rules.travel!.fuel]);
  const back = act(moon, { type: "travel", planet: "home" }).state;
  assertEquals([back.planet, Object.keys(back.worlds!)], [undefined, ["lune"]]);
  assertEquals(back.placed, moon.worlds!.home.placed);
  assertEquals([back.time, back.seed, back.paths, back.stats], [home.time, home.seed, home.paths, home.stats]);
});

Deno.test("planets: the hands work on arrival, even after hours of play at home (each world has its own clock)", () => {
  const home = { ...afterLaunch(), time: 20000, lastGesture: 19999.9 };
  const moon = act(home, { type: "travel", planet: "lune" }).state;
  const rock: Action = { type: "harvest", x: 1, y: 1, sheet: "VoxRock", label: "vox_ore_copper" };
  assert(!events(act(moon, rock)).includes("gesture_busy"), "the player could pick nothing for hours");
  const back = act({ ...moon, lastGesture: 50 }, { type: "travel", planet: "home" }).state;
  assert(!events(act(back, rock)).includes("gesture_busy"));
});

Deno.test("planets: a cargo flight feeds a world left behind; three worlds are saved and read back", () => {
  let s = act(afterLaunch(), { type: "travel", planet: "lune" }).state;
  s = act(s, { type: "travel", planet: "home" }).state;
  s = act(s, { type: "cargoFlight", planet: "lune", cargo: [{ id: "iron_ingot", n: 7 }] }).state;
  assertEquals([has(s.worlds!.lune, "iron_ingot"), has(s, "iron_ingot"), has(s, "rocket_fuel")], [7, 33, 60 - rules.travel!.fuel - rules.travel!.flightFuel]);
  s = act(s, { type: "travel", planet: "oceane" }).state;
  assertEquals(Object.keys(s.worlds!).sort(), ["home", "lune"]);
  const back = parse(serialize(s));
  assertEquals(back.problems, []);
  assertEquals(JSON.parse(serialize(back.state!)), JSON.parse(serialize(s)));
});

Deno.test("planets: no dead end, everything a planet asks for comes from there or by cargo from home", () => {
  const home = originsOf(rulesOn(rules));
  for (const planet of rules.planets!) {
    const here = rulesOn(rules, planet.id);
    const have = new Set([...home.keys(), ...planet.harvest!.map((h) => h.gives!.id)]);
    const made = [...here.recipes.map((r) => ({ in: r.in, out: [r.out] })), ...here.builds.flatMap((b) => b.workshop ? [b.workshop] : [])];
    for (let i = 0; i < 5; i++) for (const m of made) if (m.in.every((x) => have.has(x.id))) for (const o of m.out) have.add(o.id);
    const mine = here.builds.filter((b) => b.planet);
    for (const need of mine.flatMap((b) => [...b.cost, ...(b.workshop?.in ?? [])])) assert(have.has(need.id), `${planet.id}: ${need.id}`);
    assert(mine.some((b) => b.flag), planet.id);
  }
});

Deno.test("planets: the goals of the moon, up to the second flag", () => {
  let s = act(afterLaunch(), { type: "travel", planet: "lune" }).state;
  const build = (id: string, x: number) => {
    s.placed.push({ id: s.nextId++, build: id, x, y: 8, r: 0, cells: [{ x, y: 8 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null });
  };
  const tick = () => {
    const r = act(s, { type: "tick", dt: 1 });
    s = r.state;
    return events(r);
  };
  build("selenite_quarry", 2);
  tick();
  const goals = rules.objectives.filter((o) => o.planet === "lune");
  for (const { when } of goals) if (when.type === "produced") s.stats.produced[when.item] = when.n;
  tick();
  build("flag_lune", 5);
  assert(tick().includes("secondFlag"));
  assertEquals([s.flag, goals.every((o) => s.done.includes(o.id))], [true, true]);
});

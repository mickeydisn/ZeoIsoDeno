/** Difficulty, weather, night, needs, trades, ghosts and builders, prefabs, quarter plans, assistant, milestones, save. */
import { assert, assertEquals } from "@std/assert";
import { phaseOf, lightAt } from "../clock.ts";
import { suggest } from "../assistant.ts";
import { countNeeds, needsFactor, stepNeeds } from "../needs.ts";
import { checkRules } from "../rules.ts";
import { parse, serialize } from "../save.ts";
import { newGame, reduce } from "../state.ts";
import { citizenTrade, tradeOf } from "../trades.ts";
import { weatherAt, weatherFactor } from "../weather.ts";
import { nightFactor } from "../light.ts";
import type { Action, GameState, Rules } from "../types.ts";

const raw = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/rules.json", import.meta.url)));
const base = checkRules(raw).rules;
const DIFF = [
  { id: "easy", name: "Facile", text: "x", cost: 0.5, hunger: 0.5, winter: 0.5, leave: false },
  { id: "normal", name: "Normal", text: "x", cost: 1, hunger: 1, winter: 1, leave: false },
  { id: "expert", name: "Expert", text: "x", cost: 2, hunger: 1.5, winter: 1.5, leave: true },
] as const;

/** The fixture rules with the life systems switched on from age 1. */
const R: Rules = {
  ...base,
  difficulties: [...DIFF],
  weather: { rain: { field: 1.2, walk: 0.9, chance: 0.5 }, snow: { field: 0.5, walk: 0.8, chance: 0.3 } },
  prefabs: [{ id: "row", name: "Rangée", builds: [{ build: "hut", dx: 0, dy: 0 }, { build: "hut", dx: 2, dy: 0 }], paths: [{ x: 0, y: 1 }, { x: 1, y: 1 }] }],
  settings: { ...base.settings, nightFrom: 1, weatherFrom: 1, needsFrom: 1, foods: ["fiber"] },
};

function run(s: GameState, rules: Rules, ...actions: Action[]) {
  const refused: string[] = [], events = [];
  for (const a of actions) {
    const r = reduce(s, a, rules);
    s = r.state;
    events.push(...r.events);
    for (const e of r.events) if (e.type === "refused") refused.push(e.reason);
  }
  return { s, refused, events };
}
const game = (rules = R) => newGame(rules, { seed: 3, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
const bag = (s: GameState) => {
  s.inventory.slots = [{ id: "wood", n: 20 }, { id: "stone", n: 20 }, { id: "fiber", n: 20 }, { id: "rope", n: 10 }];
  return s;
};
const place = (build: string, x: number, y: number, plan = false): Action => ({ type: "place", build, x, y, r: 0, cells: [{ x, y }], plan });
const passTime = (s: GameState, rules: Rules, seconds: number) => {
  for (let t = 0; t < seconds; t += 5) s = reduce(s, { type: "tick", dt: 5 }, rules).state;
  return s;
};

Deno.test("difficulté : le coût change, normal est le jeu d'aujourd'hui", () => {
  const hut = R.builds.find((b) => b.id === "hut")!;
  const paid = (difficulty: "easy" | "normal" | "expert") => {
    const s = bag(newGame(R, { seed: 1, difficulty }));
    const after = run(s, R, place("hut", 0, 0)).s;
    return 20 - (after.inventory.slots.find((x) => x.id === "wood")?.n ?? 0);
  };
  const wood = hut.cost.find((c) => c.id === "wood")!.n;
  assertEquals(paid("normal"), wood);
  assertEquals(paid("easy"), Math.round(wood / 2));
  assertEquals(paid("expert"), wood * 2);
  const a = run(game(), R, { type: "difficulty", id: "expert" });
  assertEquals(a.s.difficulty, "expert");
  assertEquals(run(game(), R, { type: "difficulty", id: "no" }).refused, ["unknown"]);
  // what was paid is what comes back
  const back = run(run(bag(newGame(R, { difficulty: "expert" })), R, place("hut", 0, 0)).s, R, { type: "dismantle", id: 1 }).s;
  assertEquals(back.inventory.slots.find((x) => x.id === "wood")!.n, 20);
});

Deno.test("jour, nuit et météo", () => {
  const set = R.settings, hour = set.dayMinutes * 60 / 24;
  const at = (h: number) => (h - set.startHour) * hour;
  assertEquals([13, 2, 23].map((h) => phaseOf(at(h), set)), ["day", "night", "night"]);
  assertEquals([lightAt(at(13), set), lightAt(at(26), set)], [1, 0]);
  const kinds = new Set(Array.from({ length: 200 }, (_, i) => weatherAt(3, i * 6 * hour, R).kind));
  assert(kinds.has("clear") && kinds.has("rain"));
  assertEquals(weatherAt(3, 500, R), weatherAt(3, 500, R));
  assertEquals(weatherFactor(game(base), base, "walk"), 1); // a file without weather changes nothing
});

Deno.test("la nuit, un poste sans lumière travaille à moitié", () => {
  const rules: Rules = { ...R, builds: R.builds.map((b) => b.id === "campfire" ? { ...b, light: { radius: 6 } } : b) };
  let s = bag(game(rules));
  s = run(s, rules, place("gatherer", 3, 0)).s;
  s.time = (2 - rules.settings.startHour + 24) * rules.settings.dayMinutes * 60 / 24;
  const c = () => ({ s, rules, events: [] });
  assertEquals(nightFactor(c(), s.placed[0]), 0.5);
  s = run(s, rules, place("campfire", -1, 0)).s;
  s.placed[1].built = true;
  assertEquals(nightFactor(c(), s.placed[0]), 1);
});

Deno.test("besoins : la faim ralentit, sur expert les habitants partent", () => {
  const s = game();
  s.citizens = [1, 2].map((id) => ({ id: id + 10, name: "a", home: 99, job: null, depot: null, phase: "idle" as const, x: 0, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null }));
  s.placed = [{ id: 99, build: "hut", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null }];
  assertEquals(countNeeds(s, R).food, 0);
  const c = { s, rules: R, events: [] as never[] };
  stepNeeds(c);
  assertEquals(Math.round(needsFactor(s, R) * 10) / 10, 0.7);
  s.difficulty = "expert";
  s.time = 2;
  stepNeeds(c);
  s.time = 200;
  stepNeeds(c);
  assertEquals(c.s.citizens.length, 1);
  assertEquals(needsFactor(game(base), base), 1);
});

Deno.test("métiers", () => {
  const def = (id: string) => R.builds.find((b) => b.id === id);
  assertEquals([tradeOf(def("gatherer")), tradeOf(def("stonepicker")), tradeOf(def("hut")), tradeOf(undefined)], ["farmer", "miner", "none", "none"]);
  assertEquals(citizenTrade(game(), R, { job: null, phase: "haul" } as never), "builder");
});

Deno.test("fantôme : posé loin et sans payer, les habitants portent les pièces puis le bâtissent", () => {
  let s = bag(game());
  s = run(s, R, place("hut", 0, 0), { type: "work", id: 1, dt: 100 }, { type: "move", x: -2, y: 3 }, place("campfire", -2, 3), { type: "work", id: 2, dt: 100 }).s;
  s = run(s, R, { type: "move", x: 2, y: 2 }, place("woodpile", 2, 2), { type: "work", id: 3, dt: 100 }).s;
  const ghost = run(s, R, place("hut", 30, 0, true));
  assertEquals(ghost.refused, []);
  s = ghost.s;
  const site = s.placed.at(-1)!;
  assert(site.due!.length > 0);
  assertEquals(run(s, R, { type: "work", id: site.id, dt: 5 }).s.placed.at(-1)!.progress, 0);
  s.placed[2].store = R.builds.find((b) => b.id === "hut")!.cost.map((x) => ({ ...x }));
  s = passTime(s, R, 900);
  const done = s.placed.find((p) => p.id === site.id)!;
  assertEquals(done.due, undefined);
  assert(done.built);
});

Deno.test("préfabriqué et plan de quartier", () => {
  let s = run(game(), R, { type: "prefab", id: "row", x: 1, y: 1 }).s;
  assertEquals(s.placed.length, 2);
  assert(s.placed.every((p) => p.due));
  assertEquals(Object.keys(s.paths).length, 2);
  assertEquals(run(s, R, { type: "savePlan", name: "a", ids: [1] }).refused, ["need_plan"]);
  const rules: Rules = { ...R, unlocks: [...R.unlocks, { id: "plan", name: "Plan", text: "", cost: [], seconds: 1, effects: { stamp: true } }] };
  s.unlocks.push("plan");
  for (const p of s.placed) Object.assign(p, { built: true, due: undefined });
  s = run(s, rules, { type: "savePlan", name: "quartier", ids: [1, 2] }).s;
  s = run(s, rules, { type: "usePlan", name: "quartier", x: 6, y: 6 }).s;
  assertEquals(s.placed.length, 4);
  assertEquals(Object.keys(s.paths).length, 4);
  assertEquals(run(s, rules, { type: "deletePlan", name: "quartier" }).s.plans, []);
});

Deno.test("jalon de production : la recherche vient toute seule et ne se recherche pas", () => {
  const rules: Rules = { ...R, unlocks: [...R.unlocks, { id: "auto", name: "Jalon", text: "", cost: [], seconds: 1, effects: {}, auto: { type: "produced", item: "wood", n: 5 } }] };
  let s = game(rules);
  assertEquals(run(s, rules, { type: "research", unlock: "auto" }).refused, ["auto_only"]);
  s.stats.produced.wood = 6;
  s = run(s, rules, { type: "tick", dt: 1 }).s;
  assert(s.unlocks.includes("auto"));
});

Deno.test("l'assistant propose des huttes quand il n'y a plus de lit", () => {
  let s = bag(game());
  s = run(s, R, place("campfire", 0, 0), { type: "work", id: 1, dt: 100 }).s;
  const [first] = suggest(s, R);
  assertEquals(first.why, "suggest_beds");
  assertEquals(first.prefab, "row");
});

Deno.test("l'assistant dit qu'il fait noir la nuit seulement", () => {
  const rules: Rules = { ...R, builds: R.builds.map((b) => b.id === "campfire" ? { ...b, light: { radius: 6 } } : b) };
  let s = bag(game(rules));
  s = run(s, rules, place("gatherer", 3, 0)).s;
  s.placed[0].built = true;
  const at = (h: number) => (h - rules.settings.startHour + 24) * rules.settings.dayMinutes * 60 / 24;
  const dark = () => suggest(s, rules).some((x) => x.why === "suggest_light");
  s.time = at(2);
  assert(dark());
  s.time = at(7.2);
  assert(!dark(), "broad daylight at 7 h 10");
});

Deno.test("sauvegarde : les nouveaux champs reviennent, une ancienne partie se charge", () => {
  let s = run(game(), R, { type: "difficulty", id: "expert" }, { type: "prefab", id: "row", x: 1, y: 1 }).s;
  s.needs = { food: 0.5, sleep: 1, warmth: 1, at: 3 };
  s.plans = [{ name: "a", builds: [{ build: "hut", r: 0, dx: 0, dy: 0, cells: [{ x: 0, y: 0 }] }], paths: [{ x: 1, y: 0 }] }];
  const back = parse(serialize(s)).state!;
  assertEquals([back.difficulty, back.needs, back.plans, back.placed[0].due, back.placed[0].costFactor], [s.difficulty, s.needs, s.plans, s.placed[0].due, 2]);
  assertEquals(parse(serialize(game())).state!.difficulty, undefined);
});
